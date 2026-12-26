import type { Logger } from "pino";
import type { AgentManager } from "../agent/agent-manager.js";
import type { AgentStorage } from "../agent/agent-storage.js";
import { ensureUnarchivedAgentLoaded } from "../agent/agent-loading.js";
import {
  LimitResumeService,
  LIMIT_RESUME_AT_LABEL,
  LIMIT_RESUME_OPT_OUT_LABEL,
  RESUME_PROMPT,
} from "./service.js";
import { startAccountRefusal } from "../agent/account-refusal.js";

export function startLimitResume(input: {
  agentManager: AgentManager;
  agentStorage: AgentStorage;
  logger: Logger;
  paseoHome: string;
  enabled?: boolean;
  onNetworkStop?: (
    id: string,
    key: string,
    kind: import("./network.js").StopSource,
    reason?: string,
  ) => void;
}) {
  const { agentManager: manager, agentStorage: storage, logger } = input;
  const enabled = () => input.enabled !== false && process.env.FULCRA_LIMIT_RESUME !== "off";
  const service = new LimitResumeService({
    paseoHome: input.paseoHome,
    usageOnly: true,
    onNetworkStop: input.onNetworkStop,
    isEnabled: enabled,
    captureBinding: (id) => manager.getLimitResumeBinding(id),
    getAgent: async (id, forResume) => {
      await new Promise<void>((resolve) => setImmediate(resolve));
      let live = manager.getAgent(id);
      if (!live && forResume) live = await ensureUnarchivedAgentLoaded(id, input);
      if (!live) {
        const record = await storage.get(id);
        if (!record) return null;
        return {
          stored: true,
          archived: Boolean(record.archivedAt),
          busy: false,
          labels: record.labels ?? {},
          binding: null,
          unscopedResumeAllowed: false,
        };
      }
      const binding = manager.getLimitResumeBinding(id);
      return {
        archived: !!(await storage.get(id))?.archivedAt,
        busy: manager.hasInFlightRun(id),
        labels: live.labels,
        binding,
        unscopedResumeAllowed: binding !== null,
      };
    },
    getLastAssistantMessage: (id) => manager.getLastAssistantMessage(id),
    setMarker: async (id, at) => {
      if ((await storage.get(id))?.archivedAt) return;
      await manager.updateAgentMetadata(id, { labels: { [LIMIT_RESUME_AT_LABEL]: at ?? "" } });
    },
    sendResume: async (id, prompt, wanted, consume, binding) => {
      const original = manager.getAgent(id);
      if (!original?.session || manager.hasInFlightRun(id) || prompt !== RESUME_PROMPT) return;
      let sent = false;
      const check = () => {
        const current = manager.getAgent(id);
        if (
          sent ||
          !wanted() ||
          !enabled() ||
          !current ||
          current.session !== original.session ||
          current.labels[LIMIT_RESUME_OPT_OUT_LABEL] === "off" ||
          manager.getLimitResumeBinding(id) !== binding
        )
          throw new Error("The session changed before usage recovery");
      };
      check();
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(() => {
          sent = true;
          reject(new Error("Usage recovery handoff expired"));
        }, 120000);
        const finish = () => {
          clearTimeout(timer);
          resolve();
        };
        void manager
          .runAgent(id, prompt, {
            beforeResumeHandoff: () => {
              check();
              consume();
              sent = true;
              finish();
            },
          })
          .then(finish, () => {
            logger.warn("Usage recovery turn failed");
            finish();
          });
      });
    },
    onError: () => logger.warn("Usage recovery step failed"),
    onSkip: (id, reason, key) => {
      logger.info({ reason }, "Usage recovery skipped");
      input.onNetworkStop?.(id, key, "refusal", reason);
    },
  });
  // A refused or revoked account leaves the pool even when usage recovery is off.
  const stopRefusal = startAccountRefusal({ agentManager: manager, home: input.paseoHome, logger });
  const stopService = service.stop.bind(service);
  service.stop = () => {
    stopRefusal();
    stopService();
  };
  if (process.env.FULCRA_LIMIT_RESUME === "off") return service;
  // Network stops still need a lead notice when automatic usage recovery is disabled.
  if (enabled()) service.start();
  else if (!input.onNetworkStop) return service;
  service.onStop(
    manager.subscribe(
      (event) => {
        if (event.type !== "agent_stream") return;
        const kind = event.event.type;
        if (
          kind !== "turn_started" &&
          kind !== "turn_completed" &&
          kind !== "turn_failed" &&
          kind !== "turn_canceled"
        )
          return;
        void service.onAgentEvent(event).catch(() => logger.warn("Usage recovery event failed"));
      },
      { replayState: false },
    ),
  );
  return service;
}
