import type { AgentRef } from "@getpaseo/plugin/client";
import { useSyncExternalStore } from "react";
import { createWorkSender } from "./send-work.js";

export interface WorkDraft {
  target: AgentRef;
  title: string;
  text: string;
  state: "idle" | "sending" | "failed";
  submit: ReturnType<typeof createWorkSender>;
}

// The sidebar can remount while a host reconnects. Keep drafts for this plugin
// installation only, including the sender that owns the retry ID.
const drafts = new Map<string, WorkDraft>();
const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
export function useWorkDraft(key: string) {
  return useSyncExternalStore(subscribe, () => drafts.get(key));
}

// Typing changes one draft. Only opening and closing change the list.
let targets: AgentRef[] = [];
export function useDraftRefs(live: readonly AgentRef[]) {
  const pending = useSyncExternalStore(subscribe, () => targets);
  return live.concat(pending.filter((target) => !live.some((ref) => ref.key === target.key)));
}

export function changeDraft(key: string, draft: WorkDraft | null) {
  const size = drafts.size;
  if (draft) drafts.set(key, draft);
  else drafts.delete(key);
  if (drafts.size !== size) targets = Array.from(drafts.values(), (item) => item.target);
  for (const listener of listeners) listener();
}
