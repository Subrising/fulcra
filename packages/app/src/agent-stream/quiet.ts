import { updateSender } from "@getpaseo/protocol/agent-message";
import type { StreamItem, UserMessageItem } from "@/types/stream";

export interface UpdateRun {
  ids: string[];
  open: boolean;
  end: Date;
}

export interface UpdateRow {
  sender: string;
  run?: UpdateRun;
  summary: string;
  full: boolean;
}

export interface UpdateState {
  runs: ReadonlySet<string>;
  turns: ReadonlySet<string>;
}

export interface HiddenUpdate {
  run: UpdateRun;
  promptId: string;
}

function needsReply(text: string) {
  return (
    /[?？]|\b(?:decision|blocked|for you|your (?:call|choice|approval|input)|please (?:choose|confirm|approve|decide)|needs? (?:your |\w+['’]s )?(?:approval|input)|failed|failure|permission required)\b/i.test(
      text,
    ) ||
    /\b(?:FOR|For|for)\s+[A-Z][A-Za-z-]+\b|(?:^|\s)[A-Z][a-z]+:(?=\s|$)|(?:^|\n|[.!]\s+)\s*[*#>\s-]*[A-Z][a-z]+[:,]/.test(
      text,
    )
  );
}

function senderOf(prompt: StreamItem) {
  if (prompt.kind !== "user_message" || prompt.images?.length || prompt.attachments?.length) return;
  return updateSender(prompt);
}

function safeRow(row: StreamItem) {
  switch (row.kind) {
    case "assistant_message":
      return !row.text.startsWith("[System Error]") && !needsReply(row.text);
    case "thought":
      return row.status === "ready";
    case "tool_call": {
      const { data } = row.payload;
      const name = "name" in data ? data.name : data.toolName;
      return (
        data.status === "completed" &&
        data.error == null &&
        !/question|permission|approval|ask_user|request_user_input|heartbeat/i.test(name) &&
        !("agentMessage" in data && data.agentMessage) &&
        !("detail" in data && /question|permission|approval/.test(data.detail.type))
      );
    }
    default:
      return false;
  }
}

interface UpdateTurn {
  prompt: UserMessageItem;
  rows: StreamItem[];
  sender: string;
  summary: string;
}

function summarize(rows: StreamItem[]) {
  const answer = rows.findLast((row) => row.kind === "assistant_message" && row.text.trim());
  if (answer?.kind !== "assistant_message") return "No reply";
  const text = answer.text.trim().replace(/\s+/g, " ");
  return text.match(/^.*?[.!](?=\s|$)/)?.[0] ?? text;
}

function mixedTurn(all: StreamItem[], i: number, end: number, rows: StreamItem[]) {
  const prompt = all[i]!;
  return Boolean(
    prompt.turnId &&
    (prompt.turnId === all[i - 1]?.turnId ||
      prompt.turnId === all[end]?.turnId ||
      rows.some((item) => item.turnId && item.turnId !== prompt.turnId)),
  );
}

// Read the source rows before tool grouping or turn collapse can hide a warning.
export function groupUpdates(
  tail: StreamItem[],
  head: StreamItem[],
  state: UpdateState,
  protectLatest = false,
  activeId?: string | null,
) {
  const hidden = new Map<string, HiddenUpdate>();
  const history: StreamItem[] = [];
  const live: StreamItem[] = [];
  const all = head.length ? [...tail, ...head] : tail;

  let batch: UpdateTurn[] = [];
  const flush = () => {
    if (!batch.length) return;
    const ids = batch.map((turn) => turn.prompt.id);
    const run = {
      ids,
      open: ids.some((id) => state.runs.has(id)),
      end: batch[batch.length - 1]!.prompt.timestamp,
    };
    for (const { prompt, rows, sender, summary } of batch) {
      const full = run.open && state.turns.has(prompt.id);
      const target = { run, promptId: prompt.id };
      if (!full) for (const item of rows) hidden.set(item.id, target);
      if (!run.open && prompt.id !== ids[0]) continue;
      const update = { sender, summary, full, run: prompt.id === ids[0] ? run : undefined };
      emit({ ...prompt, update }, prompt);
      if (full) for (const item of rows.slice(1)) emit(item, item);
    }
    batch = [];
  };
  const liveRows = new Set(head);
  function emit(row: StreamItem, source: StreamItem) {
    (liveRows.has(source) ? live : history).push(row);
  }
  for (let i = 0; i < all.length; ) {
    const prompt = all[i]!;
    let end = i + 1;
    while (end < all.length && all[end]!.kind !== "user_message") end++;
    const rows = all.slice(i, end);
    const sender = senderOf(prompt);
    if (
      prompt.kind === "user_message" &&
      sender &&
      !mixedTurn(all, i, end, rows) &&
      !(protectLatest && end === all.length) &&
      !(activeId && prompt.turnId === activeId) &&
      !needsReply(prompt.text) &&
      rows.slice(1).every(safeRow)
    ) {
      batch.push({ prompt, rows, sender, summary: summarize(rows) });
    } else {
      flush();
      for (const item of rows) emit(item, item);
    }
    i = end;
  }
  flush();
  return { tail: history, head: live, hidden };
}
