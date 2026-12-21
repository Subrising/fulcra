import { updateSender } from "@getpaseo/protocol/agent-message";
import type { StreamItem, UserMessageItem } from "@/types/stream";

export interface UpdateRow {
  sender: string;
  run?: { ids: string[]; open: boolean };
}

function senderOf(item: StreamItem) {
  if (item.kind !== "user_message" || item.images?.length || item.attachments?.length) return;
  return updateSender(item);
}

function needsReply(text: string) {
  return (
    /\b(?:decision|blocked on|needs? (?:your |\w+['’]s )?(?:approval|input))\b/i.test(text) ||
    /\bFOR\s+[A-Z][A-Za-z-]+\b/.test(text)
  );
}

export function groupUpdates(
  tail: StreamItem[],
  head: StreamItem[],
  expanded: ReadonlySet<string>,
) {
  const hidden = new Map<string, string[]>();
  const history: StreamItem[] = [];
  const live: StreamItem[] = [];
  let run: UserMessageItem[] = [];
  const flush = () => {
    if (!run.length) return;
    const ids = run.map((item) => item.id);
    const open = ids.some((id) => expanded.has(id));
    const first = run[0]!;
    first.update = { sender: first.update!.sender, run: { ids, open } };
    if (!open) for (const id of ids) hidden.set(id, ids);
    run = [];
  };
  const append = (item: StreamItem, rows: StreamItem[]) => {
    const sender = senderOf(item);
    if (!sender || item.kind !== "user_message") {
      flush();
      rows.push(item);
      return;
    }
    const row = { ...item, update: { sender } };
    if (needsReply(item.text)) {
      flush();
      rows.push(row);
    } else {
      run.push(row);
      rows.push(row);
    }
  };
  for (const item of tail) append(item, history);
  for (const item of head) append(item, live);
  flush();
  const visible = (item: StreamItem) =>
    !hidden.has(item.id) || hidden.get(item.id)?.[0] === item.id;
  return { tail: history.filter(visible), head: live.filter(visible), hidden };
}
