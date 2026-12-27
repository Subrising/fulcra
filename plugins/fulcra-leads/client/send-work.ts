import type { AgentRef, PluginPaseoApi } from "@getpaseo/plugin/client";

export function createWorkSender() {
  let busy = false;
  let last: { text: string; key: string; messageId: string } | undefined;
  return async (paseo: PluginPaseoApi, ref: AgentRef, text: string, online: boolean) => {
    if (busy || !online || !text.trim()) return false;
    busy = true;
    try {
      if (last?.text !== text || last.key !== ref.key) {
        last = { text, key: ref.key, messageId: crypto.randomUUID() };
      }
      await paseo.agents.ref(ref).send(text, { messageId: last.messageId });
      return true;
    } finally {
      busy = false;
    }
  };
}
