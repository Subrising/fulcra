import { randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { expect, onTestFinished, test, vi } from "vitest";
import { createTempDirSync, removeTempDirSync } from "../../test-utils/temp-dir.js";
import { createTestLogger } from "../../test-utils/test-logger.js";
import { WorkAcceptanceStore } from "../agent/work-acceptance.js";
import { LedgerRoutingService, parseDispatchRows, dispatchRowDigest } from "./service.js";
import { ledgerTransaction, ledgerLease } from "./ledger.js";
import { ProjectDispatchSchema } from "./project-dispatch.js";
import type { AgentManager } from "../agent/agent-manager.js";
import type { AgentStorage } from "../agent/agent-storage.js";

vi.mock("./ledger.js", async (original) => ({
  ...(await original<typeof import("./ledger.js")>()),
  ledgerTransaction: vi.fn(),
  ledgerLease: vi.fn(),
}));

function setup() {
  // The service compares real paths; macOS and Windows temp folders are links or short names.
  const root = createTempDirSync("dispatch-");
  const project = path.join(root, "sample");
  const file = path.join(project, "OPEN-ITEMS.md");
  mkdirSync(project);
  const line = "| JOB-1 | check output | BUILD | builders | READY | - | fixture |";
  writeFileSync(file, line);
  const leadId = randomUUID();
  const lead = { id: leadId, labels: { "fulcra.role": "planning" } };
  const records = new Map<string, { id: string; labels: Record<string, string> }>([[leadId, lead]]);
  const config = {
    ...ProjectDispatchSchema.parse({
      enabled: true,
      leadId,
      daemonHome: "/copy",
      ledgerRoot: "/copy",
      enableId: randomUUID(),
      hostId: "srv_test",
      maxParallel: 1,
      roles: [
        {
          role: "implementation",
          owner: "builders",
          provider: "codex",
          model: "fixture",
          mode: "auto",
          account: "fixture",
        },
      ],
    }),
    daemonHome: root,
    ledgerRoot: root,
  };
  const approval = {
    generation: randomUUID(),
    digest: dispatchRowDigest(parseDispatchRows(line)[0]!),
    addedBy: "owner",
    cwd: root,
  };
  config.approvals["JOB-1"] = approval;
  const workAcceptance = new WorkAcceptanceStore({ file: path.join(root, "assignments.json") });
  const starts: string[] = [];
  let held = false;
  const manager = {
    getAgent: (id: string) => records.get(id),
    hasInFlightRun: () => false,
    matchesDispatchAccount: () => !held,
    workAcceptance,
    async runAgent(
      _id: string,
      _prompt: string,
      options: { beforeResumeHandoff(): void; clientMessageId: string },
    ) {
      options.beforeResumeHandoff();
      starts.push(options.clientMessageId);
    },
  };
  const storage = {
    get: async (id: string) => records.get(id),
    listActive: async () => Array.from(records.values()),
    getCached: (id: string) => records.get(id),
  };
  const claim = vi
    .mocked(ledgerTransaction)
    .mockReset()
    .mockImplementation(async (input) => {
      if (input.action === "claim") {
        writeFileSync(
          file,
          line.replace(" READY ", " IN PROGRESS: dispatch " + input.operationId + " "),
        );
      }
      return { ok: true };
    });
  vi.mocked(ledgerLease).mockReturnValue({
    ready: Promise.resolve(true),
    alive: () => true,
    close: async () => {},
  });
  const routing = new LedgerRoutingService({
    logger: createTestLogger(),
    hostId: "srv_test",
    daemonHome: root,
    ledgerDir: root,
    statePath: path.join(root, "state.json"),
    config: () => ({ sample: config }),
    enabled: () => true,
    agentManager: manager as unknown as AgentManager,
    agentStorage: storage as unknown as AgentStorage,
    ensureWorkspace: async () => "workspace",
    notify: async () => {},
    createAgent: async (input) => {
      if (input.kind !== "mcp" || !input.dispatchAgentId || !input.subscribe)
        throw new Error("Missing reservation");
      const snapshot = {
        id: input.dispatchAgentId,
        labels: input.labels!,
        config: { provider: "codex", model: "fixture", modeId: "auto", cwd: root },
      };
      input.creationAdmission?.(snapshot.config);
      records.set(snapshot.id, snapshot);
      input.onCreated?.({ agentId: snapshot.id, createdWorktree: null });
      return { snapshot } as never;
    },
  });
  onTestFinished(async () => {
    await routing.stop();
    removeTempDirSync(root);
  });
  return {
    config,
    approval,
    claim,
    routing,
    starts,
    workAcceptance,
    line,
    file,
    hold: () => {
      held = true;
    },
  };
}
test.each(["OPEN", "DONE", "READY: parked", "IN PROGRESS"])(
  "never start a %s item",
  async (status) => {
    const f = setup();
    writeFileSync(f.file, f.line.replace("READY", status));
    await f.routing.changed();
    expect(f.claim).not.toHaveBeenCalled();
    expect(f.starts).toHaveLength(0);
  },
);
test.each(["host", "lead", "digest", "disabled"])(
  "refuse a changed %s before claim",
  async (field) => {
    const f = setup();
    if (field === "host") f.config.hostId = "srv_elsewhere";
    if (field === "lead") f.approval.addedBy = randomUUID();
    if (field === "digest")
      writeFileSync(f.file, f.line.replace("check output", "other objective"));
    if (field === "disabled") f.config.enabled = false;
    await f.routing.changed();
    expect(f.claim).not.toHaveBeenCalled();
  },
);
test("duplicate ledger rows are refused", () => {
  const f = setup();
  expect(() => parseDispatchRows(f.line + "\n" + f.line)).toThrow("duplicate");
});
test("refuse a lost account binding before provider input", async () => {
  const f = setup();
  f.hold();
  await f.routing.changed();
  expect(f.starts).toHaveLength(0);
  expect(f.claim.mock.calls.map(([c]) => c.action)).toEqual(["claim", "abandon"]);
});
test("one claim owns one worker, needs approval and cannot be replayed", async () => {
  const f = setup();
  await f.routing.changed();
  expect(f.starts).toHaveLength(1);
  const job = f.workAcceptance.get("JOB-1")!;
  expect(job.leadId).toBe(f.config.leadId);
  await expect(f.workAcceptance.assertCanClose(job.workerId)).rejects.toThrow(/passing check/);
  writeFileSync(f.file, f.line);
  await f.routing.changed();
  expect(f.starts).toHaveLength(1);
});
