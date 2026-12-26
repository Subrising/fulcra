import { updateSender } from "@getpaseo/protocol/agent-message";
import type { StreamItem, UserMessageItem } from "@/types/stream";

export interface UpdateRun {
  ids: string[];
  open: boolean;
  end: Date;
}

export interface UpdateRow {
  kind: "silent" | "routine" | "news";
  sender: string;
  run?: UpdateRun;
  summary?: string;
  full: boolean;
}

export interface UpdateState {
  runs: ReadonlySet<string>;
  turns: ReadonlySet<string>;
}

export interface HiddenUpdate {
  run?: UpdateRun;
  promptId: string;
}

const routineMarker =
  /\b(?:no action (?:is )?needed|you (?:do not|don['’]t) need to do anything|nothing (?:is )?needed from you|nothing for you)\b/i;
const requestSign =
  /[?？]|\b(?:reply|urgent|choose|pick|decide|decision|approve|confirm|tell me|still open|waiting for you|your (?:call|choice|approval|ok|yes|go|answer|input)|needs (?:you|your)|up to you|you (?:must|should|can now)|a(?:,\s*b,?)? or [bc]|failed|failure|blocked)\b/i;

function routineAnswer(text: string) {
  const match = routineMarker.exec(text.slice(0, 200));
  if (!match) return false;
  // A marker sentence can mention a past decision. Never discard a question
  // or a second clause that qualifies the marker.
  const before = text.slice(0, match.index);
  const after = text.slice(match.index + match[0].length);
  const prefix = before.split(/[.!?？\n]/).at(-1)!;
  const suffix = after.split(/[.!?？\n]/, 1)[0]!;
  if (/\b(?:but|unless|except|until)\b|[;—]/i.test(suffix)) return false;
  const remainder =
    before.slice(0, before.length - prefix.length) + " " + after.slice(suffix.length);
  return !requestSign.test(remainder.replace(/\s+/g, " "));
}

export function updateTime(date: Date) {
  return date.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
}

export function updateLabel(timestamp: Date, run: UpdateRun) {
  const start = updateTime(timestamp);
  const count = run.ids.length;
  const sameMinute =
    Math.floor(run.end.getTime() / 60000) === Math.floor(timestamp.getTime() / 60000);
  const range = count > 1 && !sameMinute ? start + " to " + updateTime(run.end) : start;
  return (
    (run.open ? "Hide " : "Show ") + count + (count === 1 ? " update" : " updates") + " · " + range
  );
}

function senderOf(prompt: StreamItem) {
  if (prompt.kind !== "user_message" || prompt.images?.length || prompt.attachments?.length) return;
  return updateSender(prompt);
}

function safeRow(row: StreamItem) {
  switch (row.kind) {
    case "assistant_message":
      return !row.text.trimStart().startsWith("[System Error]");
    case "thought":
      return true;
    case "tool_call": {
      const { data } = row.payload;
      const name = "name" in data ? data.name : data.toolName;
      return (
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
  kind: "silent" | "routine";
  prompt: UserMessageItem;
  rows: StreamItem[];
  sender: string;
  summary: string;
}

function classify(rows: StreamItem[]) {
  const answers = rows.filter((row) => row.kind === "assistant_message");
  if (!answers.length) return { kind: "silent" as const, summary: "No reply" };
  const text = answers[0]!.text;
  if (answers.length !== 1 || !routineAnswer(text)) return { kind: "news" as const };
  const line = text.trim().replace(/\s+/g, " ");
  return { kind: "routine" as const, summary: line.match(/^.*?[.!](?=\s|$)/)?.[0] ?? line };
}

function protectedTurn(prompt: StreamItem, activeId: string | null | undefined, latest: boolean) {
  return latest || Boolean(activeId && prompt.turnId === activeId);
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
    for (const { prompt, rows, sender, summary, kind } of batch) {
      const full = run.open && state.turns.has(prompt.id);
      const target = { run, promptId: prompt.id };
      if (!full) for (const item of rows) hidden.set(item.id, target);
      if (!run.open && prompt.id !== ids[0]) continue;
      const update = { sender, summary, kind, full, run: prompt.id === ids[0] ? run : undefined };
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
      !protectedTurn(prompt, activeId, protectLatest && end === all.length) &&
      rows.slice(1).every(safeRow)
    ) {
      const result = classify(rows);
      if (result.kind === "news") {
        flush();
        const full = state.turns.has(prompt.id);
        if (!full) hidden.set(prompt.id, { promptId: prompt.id });
        emit({ ...prompt, update: { kind: "news", sender, full } }, prompt);
        for (const item of rows.slice(1)) emit(item, item);
      } else batch.push({ prompt, rows, sender, ...result });
    } else {
      flush();
      for (const item of rows) emit(item, item);
    }
    i = end;
  }
  flush();
  return { tail: history, head: live, hidden };
}
