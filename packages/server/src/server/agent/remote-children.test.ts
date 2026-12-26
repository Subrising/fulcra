import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";

import { createTempDirSync, removeTempDirSync } from "../../test-utils/temp-dir.js";
import { createTestLogger } from "../../test-utils/test-logger.js";
import { decideSend, lineStoreOf } from "../reporting-lines.js";
import { AgentStorage } from "./agent-storage.js";

const HERE = "srv_here";
const THERE = "srv_there";

describe("a chat made on another computer", () => {
  let home: string;
  beforeEach(() => {
    home = createTempDirSync("remote-children-");
  });
  afterEach(() => removeTempDirSync(home));

  const storage = () => new AgentStorage(path.join(home, "agents"), createTestLogger());
  const chat = (id: string, labels: Record<string, string> = {}) => ({ id, labels });

  /** The check on the parent's computer. `paired` is what the computer list holds now. */
  async function send(input: {
    store: AgentStorage;
    from: { agentId: string; serverId: string; inboundOnly?: boolean };
    to: string;
    paired?: string[];
  }) {
    const chats = [chat("parent"), chat("other")];
    const agentStorage = {
      get: async (id: string) => chats.find((item) => item.id === id) ?? null,
      listActive: async () => chats,
      hasRemoteChild: input.store.hasRemoteChild.bind(input.store),
    };
    const lines = lineStoreOf({
      agentManager: { getAgent: () => null },
      agentStorage,
      pairedServers: async () => input.paired ?? [THERE],
    });
    return decideSend(lines, input.from, input.to, HERE);
  }

  const child = { agentId: "child", serverId: THERE };

  test("reports to its parent, also after a restart of the parent's computer", async () => {
    await storage().recordRemoteChild("parent", THERE, "child");
    expect(await send({ store: storage(), from: child, to: "parent" })).toEqual({
      allowed: true,
      why: "parent",
    });
  });

  test("gets no line to another chat, another computer or another chat id", async () => {
    const store = storage();
    await store.recordRemoteChild("parent", THERE, "child");
    const third = { agentId: "child", serverId: "srv_third" };
    for (const attempt of [
      { from: child, to: "other" },
      { from: third, to: "parent", paired: [THERE, "srv_third"] },
      { from: { agentId: "stranger", serverId: THERE }, to: "parent" },
    ])
      expect((await send({ store, ...attempt }))?.allowed).toBe(false);
  });

  test("is refused when its computer is removed or unknown", async () => {
    const store = storage();
    await store.recordRemoteChild("parent", THERE, "child");
    expect((await send({ store, from: child, to: "parent", paired: [] }))?.allowed).toBe(false);
  });

  test("is refused when its own computer limits what it may send", async () => {
    const store = storage();
    await store.recordRemoteChild("parent", THERE, "child");
    const limited = { ...child, inboundOnly: true };
    expect((await send({ store, from: limited, to: "parent" }))?.allowed).toBe(false);
  });

  test("is refused with no record, whatever its labels say", async () => {
    expect((await send({ store: storage(), from: child, to: "parent" }))?.allowed).toBe(false);
  });

  test("keeps every record when several chats are made at once", async () => {
    const store = storage();
    const ids = ["a", "b", "c", "d", "e"];
    await Promise.all(ids.map((id) => store.recordRemoteChild("parent", THERE, id)));
    const after = storage();
    for (const id of ids) expect(await after.hasRemoteChild("parent", THERE, id)).toBe(true);
  });

  test("a damaged list gives no right and is kept beside the new one", async () => {
    writeFileSync(path.join(home, "remote-children.json"), "{damaged");
    const store = storage();
    expect(await store.hasRemoteChild("parent", THERE, "child")).toBe(false);
    await store.recordRemoteChild("parent", THERE, "child");
    expect(readdirSync(home)).toContain("remote-children.json.damaged");
    expect(readFileSync(path.join(home, "remote-children.json.damaged"), "utf8")).toBe("{damaged");
  });
});
