import type { AgentRef, PluginPaseoApi } from "@getpaseo/plugin/client";

export function createWorkSender() {
  let busy = false;
  const ids = new Map<string, string>();
  return async (paseo: PluginPaseoApi, ref: AgentRef, text: string, online: boolean) => {
    if (busy || !online || !text.trim()) return false;
    busy = true;
    try {
      const key = JSON.stringify([ref.key, text]);
      const messageId = ids.get(key) ?? crypto.randomUUID();
      ids.set(key, messageId);
      // Direct steering can replace the turn if the provider cannot steer.
      await paseo.agents.ref(ref).send(text, { messageId, activeTurnBehavior: "queue" });
      return true;
    } finally {
      busy = false;
    }
  };
}
