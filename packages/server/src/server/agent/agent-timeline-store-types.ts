<<<<<<< HEAD
import type { ProjectedTimelineRow } from "./timeline-projection.js";
import type { AgentTimelineItem } from "./agent-sdk-types.js";
import type { TimelineIndexData, TimelineTurnRecord } from "./timeline-turn-index.js";
=======
import type { ProjectedTimelineRow, TimelineRetirement } from "./timeline-projection.js";
import type { AgentMetric, AgentProvider, AgentTimelineItem } from "./agent-sdk-types.js";
>>>>>>> refs/remotes/upstream/tags/v0.20.2

export interface AgentTimelineRow {
  seq: number;
  timestamp: string;
  item: AgentTimelineItem;
  /** The provider that wrote the row; an agent's history can span providers. */
  readonly provider?: AgentProvider;
  readonly turnId?: string;
  readonly providerMessageId?: string;
  /**
   * Daemon-internal provider-facing prompt text (e.g. including rendered attachments/handoff).
   * Used for reload reconciliation; never emitted over the wire.
   */
  readonly providerPromptText?: string;
  /** True when a submitted prompt was rejected before the provider accepted any turn; never emitted over the wire. */
  readonly rejected?: boolean;
  /** Metrics of the turn this row carries the footer for. */
  readonly turnMetrics?: AgentMetric[];
}

export interface AgentTimelineCursor {
  epoch: string;
  seq: number;
  /**
   * For a reader that cannot apply retirements: the retirement count its view reflects. The
   * cursor is stale once another retirement has happened.
   */
  retirementCount?: number;
}

export type AgentTimelineFetchDirection = "tail" | "before" | "after";

export interface AgentTimelineFetchOptions {
  wholeTurns?: boolean;
  direction?: AgentTimelineFetchDirection;
  cursor?: AgentTimelineCursor;
  /**
   * Number of projected items to return.
   * - undefined: store default
   * - 0: all rows in the selected window
   */
  limit?: number;
  /** Restricts the page to one turn's rows; cursors and limits then page within the turn. */
  turn?: Pick<TimelineTurnRecord, "seqStart" | "seqEnd" | "ranges">;
}

export interface AgentTimelineIndexSnapshot {
  epoch: string;
  /** Host-local placement the relative paths in `index` were derived against. */
  cwd: string | null;
  index: TimelineIndexData;
}

/** Where an agent ran. Kept with retained history so its index can be rebuilt after delete. */
export interface AgentTimelinePlacement {
  cwd?: string;
  provider?: string;
}

export interface AgentTimelineWindow {
  minSeq: number;
  maxSeq: number;
  nextSeq: number;
}

export interface AgentTimelineFetchResult {
  epoch: string;
  direction: AgentTimelineFetchDirection;
  reset: boolean;
  staleCursor: boolean;
  gap: boolean;
  window: AgentTimelineWindow;
  hasOlder: boolean;
  hasNewer: boolean;
  startSeq: number | null;
  endSeq: number | null;
  rows: ProjectedTimelineRow[];
<<<<<<< HEAD
}

export interface AgentTimelineStore {
  /** Keeps a live agent's journal metadata resident until its runtime closes. */
  pinAgent?(agentId: string): () => void;
  appendCommitted(
    agentId: string,
    item: AgentTimelineItem,
    options?: { timestamp?: string; turnId?: string },
  ): Promise<AgentTimelineRow>;
  fetchCommitted(
    agentId: string,
    options?: AgentTimelineFetchOptions,
  ): Promise<AgentTimelineFetchResult>;
  /** Read an existing journal without creating an empty one for provider-only legacy history. */
  fetchExistingCommitted?(
    agentId: string,
    options?: AgentTimelineFetchOptions,
  ): Promise<AgentTimelineFetchResult | null>;
  getLatestCommittedSeq(agentId: string): Promise<number>;
  getCommittedRows(agentId: string): Promise<AgentTimelineRow[]>;
  /** The committed user messages, read without the payloads of other rows. */
  getCommittedPromptRows?(agentId: string): Promise<AgentTimelineRow[]>;
  getLastItem(agentId: string): Promise<AgentTimelineItem | null>;
  getLastAssistantMessage(agentId: string): Promise<string | null>;
  deleteAgent(agentId: string): Promise<void>;
  bulkInsert(agentId: string, rows: readonly AgentTimelineRow[]): Promise<void>;
  updateCommittedRow(agentId: string, row: AgentTimelineRow): Promise<void>;
  /** Moves history aside when an agent is deleted, instead of removing it. */
  retainAgent?(agentId: string, placement?: AgentTimelinePlacement): Promise<void>;
  getRetainedPlacement?(agentId: string): Promise<AgentTimelinePlacement | null>;
  recoverInterruptedRetention?(): Promise<string[]>;
  /** Finishes a delete whose history was retained; until then reads resolve to the retained copy. */
  commitRetention?(agentId: string): Promise<{ committed: boolean }>;
  listPendingDeletes?(): Promise<string[]>;
  /** Removes live and retained history. */
  purgeAgent?(agentId: string): Promise<{ purged: boolean }>;
  setIndexCwd?(agentId: string, cwd: string): Promise<void>;
  getTimelineIndex?(
    agentId: string,
    options?: { retained?: boolean },
  ): Promise<AgentTimelineIndexSnapshot | null>;
  fetchRetained?(
    agentId: string,
    options?: AgentTimelineFetchOptions,
  ): Promise<AgentTimelineFetchResult | null>;
=======
  /** Retirements whose seq lies in the page's span. A client applies them before the rows. */
  retirements: TimelineRetirement[];
  /** Retirements of this history so far. */
  retirementCount: number;
  /** Seq of the latest active provider_switch marker, or 0 if never switched. */
  activeSegmentStartSeq: number;
>>>>>>> refs/remotes/upstream/tags/v0.20.2
}
