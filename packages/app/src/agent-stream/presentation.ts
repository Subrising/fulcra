import { groupUpdates, type UpdateState, type HiddenUpdate } from "./quiet";
import { isTurnBoundary } from "./turn-membership";
import type { ChatDisplay } from "@/hooks/use-settings";
import type { TimelineItemTransform } from "@/plugins/timeline/model";
import { projectPluginTimelineItems } from "@/plugins/timeline/projection";
import {
  prepareToolCallHistory,
  projectToolCallDetailLevel,
  type PreparedToolCallHistory,
  type ToolCallDetailLevel,
  type ToolCallDetailProjection,
} from "@/tool-calls/detail-level/projection";
import type { AgentMessage } from "@getpaseo/protocol/agent-message";
import { legacyAgentNotificationToolCall } from "@getpaseo/protocol/paseo-tool-presentation/index";
import {
  finalizeActiveThoughts,
  getIncomingAgentMessage,
  isAgentToolCallItem,
  type AgentToolCallItem,
  type StreamItem,
  type UserMessageItem,
} from "@/types/stream";
import { collapseTurns, type TurnCollapse } from "./turn-collapse/model";
import type { ReadingRowReplacements } from "./reading-anchor";

interface PresentationInput {
  updates?: UpdateState;
  hasPendingRequest?: boolean;
  tail: StreamItem[];
  head: StreamItem[];
  transform: TimelineItemTransform | undefined;
  display: ChatDisplay;
  autoExpandReasoning?: boolean;
  /** User messages whose collapsed turn the reader opened. */
  expandedTurnHostIds: ReadonlySet<string>;
  /** Call IDs from turns that ended with a tool call or group open and stay as they ran. */
  unfoldedCallIds?: ReadonlySet<string>;
  isTurnActive: boolean;
  activeTurnId?: string | null;
  hasPendingPermission?: boolean;
  /** True when older rows exist above the loaded timeline. */
  hasOlderHistory?: boolean;
}

export interface StreamPresentation extends ToolCallDetailProjection {
  turns: Omit<TurnCollapse, "tail">;
  readingRowReplacements: ReadingRowReplacements;
  hiddenUpdates: ReadonlyMap<string, HiddenUpdate>;
}

function groupedRowHosts(
  rows: readonly StreamItem[],
  groups: ToolCallDetailProjection["groupsByHostId"],
): ReadonlyMap<string, string> {
  const hosts = new Map<string, string>();
  for (const row of rows) {
    const group = groups.get(row.id);
    if (!group) continue;
    for (const call of group.run.calls) {
      if (call.id !== row.id) hosts.set(call.id, row.id);
    }
  }
  return hosts;
}

const NO_HOSTS: ReadonlySet<string> = new Set();

const NO_COLLAPSED_TURNS: StreamPresentation["turns"] = collapseTurns({
  tail: [],
  isLatestTurnOpen: false,
  expandedHostIds: NO_HOSTS,
  unfoldedCallIds: NO_HOSTS,
  getGroupedCalls: () => undefined,
  previousSummaryRowsByHostId: new Map(),
});

function isLatestTurnOpenInStream(
  tail: readonly StreamItem[],
  head: readonly StreamItem[],
  isTurnActive: boolean,
  activeTurnId: string | null | undefined,
): boolean {
  const last = tail.at(-1) ?? null;
  const first = head[0] ?? null;
  const activeTurnIsAnother = Boolean(activeTurnId && last?.turnId && activeTurnId !== last.turnId);
  if (first) {
    return !isTurnBoundary(last, first) && !activeTurnIsAnother;
  }
  return isTurnActive && (last?.turnId === undefined || activeTurnId === last.turnId);
}

function resolveThoughtActivity(input: PresentationInput) {
  const latest = input.head.at(-1) ?? input.tail.at(-1);
  const thoughtTurn = latest?.kind === "thought" ? latest.turnId : undefined;
  const identified = thoughtTurn !== undefined && input.activeTurnId !== undefined;
  const replaced = identified && thoughtTurn !== input.activeTurnId;
  const active = input.isTurnActive && !replaced;
  const streaming = active && !input.hasPendingPermission;
  // Cache restore puts the former live head in history. A directory-only
  // completion still has to reach plugins before they project those rows.
  const retained = input.tail.at(-1);
  const cachedThinking = retained?.kind === "thought" && retained.status === "loading";
  const historyIsLatest = input.head.length === 0;
  const keepLatest = streaming && cachedThinking && historyIsLatest;
  return { active, streaming, activeHistoryThought: keepLatest ? retained : undefined };
}

/** Source messages reach plugins before display projection. */
export function createStreamPresentation() {
  const userMessageCache = new WeakMap<UserMessageItem, UserMessageItem>();
  const legacyNotificationCache = new WeakMap<AgentToolCallItem, AgentToolCallItem>();

  function presentUserMessage(item: UserMessageItem): UserMessageItem {
    const cached = userMessageCache.get(item);
    if (cached) return cached;

    // Recognize the complete voice envelope, including older messages without the
    // instruction suffix. Leave quoted examples and unrelated XML untouched.
    const spokenInput =
      /^\s*<spoken-input>([\s\S]*?)<\/spoken-input>(?:\s*<instruction>This message was spoken by the user\.[\s\S]*?<\/instruction>)?\s*$/.exec(
        item.text,
      );
    const projected = spokenInput
      ? { ...item, promptOrigin: "owner" as const, text: spokenInput[1].trim() }
      : item;
    userMessageCache.set(item, projected);
    return projected;
  }

  // COMPAT(agentNotificationMetadata): added in v0.18.1, remove after 2027-06-01.
  function presentLegacyNotification(item: AgentToolCallItem, message: AgentMessage): StreamItem {
    const cached = legacyNotificationCache.get(item);
    if (cached) return cached;
    const { agentMessage: _legacy, ...data } = item.payload.data;
    const presented: AgentToolCallItem = {
      ...item,
      payload: { source: "agent", data: { ...data, ...legacyAgentNotificationToolCall(message) } },
    };
    legacyNotificationCache.set(item, presented);
    return presented;
  }

  let historySource: StreamItem[] | undefined;
  let historyThought: StreamItem | undefined;
  let historyTransform: TimelineItemTransform | undefined;
  let historyRows: StreamItem[] = [];
  let previousQuiet:
    | {
        source: StreamItem[];
        head: StreamItem[];
        protected: boolean;
        state: UpdateState;
        active?: string | null;
        result: ReturnType<typeof groupUpdates>;
      }
    | undefined;
  const emptyState: UpdateState = { runs: new Set(), turns: new Set() };
  const noHead: StreamItem[] = [];
  function quietProjection(input: PresentationInput, head: StreamItem[]) {
    // Do not walk the retained history on every streamed token.
    const sourceHead = input.isTurnActive || !head.length ? noHead : head;
    const protectLatest = Boolean(
      input.isTurnActive || input.hasPendingRequest || input.hasPendingPermission,
    );
    const state = input.updates ?? emptyState;
    if (
      !previousQuiet ||
      previousQuiet.source !== historyRows ||
      previousQuiet.head !== sourceHead ||
      previousQuiet.state !== state ||
      previousQuiet.protected !== protectLatest ||
      previousQuiet.active !== input.activeTurnId
    ) {
      previousQuiet = {
        source: historyRows,
        head: sourceHead,
        protected: protectLatest,
        state,
        active: input.activeTurnId,
        result: groupUpdates(historyRows, sourceHead, state, protectLatest, input.activeTurnId),
      };
    }
    return previousQuiet.result;
  }
  let preparedTail: StreamItem[] | undefined;
  let preparedAutoExpandReasoning: boolean | undefined;
  let preparedLevel: ToolCallDetailLevel | undefined;
  let preparedHistory: PreparedToolCallHistory | null = null;
  let historyGroupHosts: ReadonlyMap<string, string> = new Map();
  let collapsedSource: StreamItem[] | undefined;
  let collapsedIsLatestTurnOpen = false;
  let collapsedHasOlderHistory = false;
  let collapsedExpandedHostIds: ReadonlySet<string> | undefined;
  let collapsedUnfoldedCallIds: ReadonlySet<string> | undefined;
  let collapsed: TurnCollapse | undefined;

  function presentRows(item: StreamItem): StreamItem[] {
    if (isAgentToolCallItem(item)) {
      const message = getIncomingAgentMessage(item);
      if (message) {
        return [
          {
            kind: "user_message",
            id: item.id,
            turnId: item.turnId,
            timelineCursor: item.timelineCursor,
            timestamp: item.timestamp,
            text: message.text,
            sender: message.sender,
          },
        ];
      }
      const legacy = item.payload.data.agentMessage;
      if (legacy) return [presentLegacyNotification(item, legacy)];
    }
    return [item.kind === "user_message" ? presentUserMessage(item) : item];
  }

  function collapse(
    projection: ToolCallDetailProjection,
    input: PresentationInput,
  ): Omit<StreamPresentation, "readingRowReplacements" | "hiddenUpdates"> {
    if (input.display !== "collapseTurns") {
      return { ...projection, turns: NO_COLLAPSED_TURNS };
    }
    const isLatestTurnOpen = isLatestTurnOpenInStream(
      projection.tail,
      projection.head,
      input.isTurnActive,
      input.activeTurnId,
    );
    const hasOlderHistory = Boolean(input.hasOlderHistory);
    if (
      !collapsed ||
      collapsedSource !== projection.tail ||
      collapsedIsLatestTurnOpen !== isLatestTurnOpen ||
      collapsedHasOlderHistory !== hasOlderHistory ||
      collapsedExpandedHostIds !== input.expandedTurnHostIds ||
      collapsedUnfoldedCallIds !== (input.unfoldedCallIds ?? NO_HOSTS)
    ) {
      collapsed = collapseTurns({
        tail: projection.tail,
        isLatestTurnOpen,
        hasOlderHistory,
        expandedHostIds: input.expandedTurnHostIds,
        unfoldedCallIds: input.unfoldedCallIds ?? NO_HOSTS,
        getGroupedCalls: (itemId) => projection.groupsByHostId.get(itemId)?.run.calls,
        previousSummaryRowsByHostId:
          collapsed?.summaryRowsByHostId ?? NO_COLLAPSED_TURNS.summaryRowsByHostId,
      });
      collapsedSource = projection.tail;
      collapsedIsLatestTurnOpen = isLatestTurnOpen;
      collapsedHasOlderHistory = hasOlderHistory;
      collapsedExpandedHostIds = input.expandedTurnHostIds;
      collapsedUnfoldedCallIds = input.unfoldedCallIds ?? NO_HOSTS;
    }
    const { tail, ...turns } = collapsed;
    if (turns.nestedItemIds.size === 0) return { ...projection, tail, turns };
    // Opening a turn reveals its raw calls; those rows must not become group hosts again.
    const withoutExpandedRows = (groups: StreamPresentation["groupsByHostId"]) => ({
      size: groups.size - [...turns.nestedItemIds].filter((id) => groups.has(id)).length,
      get: (id: string) => (turns.nestedItemIds.has(id) ? undefined : groups.get(id)),
      has: (id: string) => !turns.nestedItemIds.has(id) && groups.has(id),
    });
    return {
      ...projection,
      tail,
      turns,
      groupsByHostId: withoutExpandedRows(projection.groupsByHostId),
      historyGroupUpdatesByHostId: withoutExpandedRows(projection.historyGroupUpdatesByHostId),
    };
  }

  return (input: PresentationInput): StreamPresentation => {
    const level: ToolCallDetailLevel = input.display === "full" ? "detailed" : "overview";
    const head: StreamItem[] = [];
    const { active, streaming, activeHistoryThought } = resolveThoughtActivity(input);
    const historyChanged = historySource !== input.tail || historyTransform !== input.transform;
    if (historyChanged || historyThought !== activeHistoryThought) {
      const history = finalizeActiveThoughts(input.tail, activeHistoryThought);
      historyRows = projectPluginTimelineItems(history, input.transform).flatMap<StreamItem>(
        (item) => presentRows(item),
      );
      historySource = input.tail;
      historyTransform = input.transform;
      historyThought = activeHistoryThought;
    }
    let live = input.head;
    if (!streaming) live = finalizeActiveThoughts(live);
    for (const item of projectPluginTimelineItems(live, input.transform, "streaming")) {
      const blocks = presentRows(item);
      head.push(...blocks);
    }
    const quiet = quietProjection(input, head);
    if (
      preparedTail !== quiet.tail ||
      preparedLevel !== level ||
      preparedAutoExpandReasoning !== input.autoExpandReasoning
    ) {
      preparedHistory = prepareToolCallHistory(level, quiet.tail, input.autoExpandReasoning);
      historyGroupHosts = preparedHistory
        ? groupedRowHosts(preparedHistory.grouped.tail, preparedHistory.grouped.groupsByHostId)
        : new Map();
      preparedTail = quiet.tail;
      preparedLevel = level;
      preparedAutoExpandReasoning = input.autoExpandReasoning;
    }
    const projection = projectToolCallDetailLevel({
      level,
      tail: quiet.tail,
      head: input.isTurnActive ? head : quiet.head,
      preparedHistory,
      isTurnActive: active,
    });
    const result = collapse(projection, input);
    // Only the trailing retained group can absorb head rows. Reuse the retained
    // index across streaming updates rather than walking the full history again.
    const last = projection.tail.at(-1);
    const liveGroupHosts = groupedRowHosts(
      last ? [last, ...projection.head] : projection.head,
      projection.groupsByHostId,
    );
    const retainedGroupHosts = historyGroupHosts;
    return {
      ...result,
      hiddenUpdates: quiet.hidden,
      readingRowReplacements: {
        get(id) {
          const target = quiet.hidden.get(id);
          if (target) {
            const host = target.run && !target.run.open ? target.run.ids[0] : target.promptId;
            return host === id ? undefined : host;
          }
          if (result.turns.nestedItemIds.has(id)) return undefined;
          const groupHost = liveGroupHosts.get(id) ?? retainedGroupHosts.get(id) ?? id;
          return (
            result.turns.replacementRowIdByHiddenRowId.get(id) ??
            result.turns.replacementRowIdByHiddenRowId.get(groupHost) ??
            (groupHost === id ? undefined : groupHost)
          );
        },
      },
    };
  };
}
