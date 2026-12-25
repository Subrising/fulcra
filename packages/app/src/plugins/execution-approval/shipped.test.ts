import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { isShippedPluginCode } from "./shipped";
import { PluginExecutionApprovals } from "./store";
import type { PluginExecutionApprovalStorage } from "./storage";

const CODE = "module.exports={default:()=>()=>{}}";
const list = {
  releases: [
    { version: "1", esbuild: "0", plugins: { "fulcra-inbox": sha256("old") } },
    { version: "2", esbuild: "0", plugins: { "fulcra-inbox": sha256(CODE) } },
  ],
};

function sha256(text: string): string {
  return createHash("sha256").update(text).digest("hex");
}

function memory(): PluginExecutionApprovalStorage {
  const values = new Map<string, string>();
  return {
    getItem: async (key) => values.get(key) ?? null,
    setItem: async (key, value) => void values.set(key, value),
    removeItem: async (key) => void values.delete(key),
  };
}

async function store() {
  const approvals = new PluginExecutionApprovals(memory(), (id, code) =>
    isShippedPluginCode(id, code, { list }),
  );
  await approvals.load();
  return approvals;
}

describe("shipped plugin code", () => {
  it("is genuine for this release and for an older one in the list", () => {
    expect(isShippedPluginCode("fulcra-inbox", CODE, { list })).toBe(true);
    expect(isShippedPluginCode("fulcra-inbox", "old", { list })).toBe(true);
  });

  it("is not genuine with one changed character or with another id", () => {
    expect(isShippedPluginCode("fulcra-inbox", `${CODE};`, { list })).toBe(false);
    expect(isShippedPluginCode("fulcra-inbox", CODE.replace("m", "n"), { list })).toBe(false);
    expect(isShippedPluginCode("fulcra-leads", CODE, { list })).toBe(false);
    expect(isShippedPluginCode("__proto__", CODE, { list })).toBe(false);
  });

  it("is not genuine when the hash cannot be made", () => {
    const hash = () => {
      throw new Error("no hash function");
    };
    expect(isShippedPluginCode("fulcra-inbox", CODE, { list, hash })).toBe(false);
  });

  it("runs without a question, saves nothing, and offers Block in Settings", async () => {
    const approvals = await store();
    expect(approvals.isApprovedCode("host", "fulcra-inbox", CODE)).toBe(true);
    expect(approvals.getDecision("host", "fulcra-inbox")).toBeNull();
    expect(approvals.getEffectiveDecision("host", "fulcra-inbox")).toBe("approved");
  });

  it("asks again when the same installation sends other code", async () => {
    const approvals = await store();
    approvals.noteCode("host", "fulcra-inbox", CODE);
    expect(approvals.isApprovedCode("host", "fulcra-inbox", "other")).toBe(false);
    expect(approvals.getEffectiveDecision("host", "fulcra-inbox")).toBeNull();
  });

  it("lets Block win", async () => {
    const approvals = await store();
    approvals.setDecision("host", "fulcra-inbox", "declined");
    expect(approvals.isApprovedCode("host", "fulcra-inbox", CODE)).toBe(false);
    expect(approvals.getEffectiveDecision("host", "fulcra-inbox")).toBe("declined");
  });

  it("keeps a Block when the host leaves the shipped plugin out of its list", async () => {
    const approvals = await store();
    approvals.setDecision("host", "fulcra-inbox", "declined");
    approvals.setDecision("host", "other", "declined");
    approvals.pruneHostPlugins("host", []);
    expect(approvals.isApprovedCode("host", "fulcra-inbox", CODE)).toBe(false);
    expect(approvals.getDecision("host", "other")).toBeNull();
  });

  it("asks when the saved decisions cannot be read", async () => {
    const writes: string[] = [];
    const broken = {
      ...memory(),
      setItem: async (key: string) => void writes.push(key),
      removeItem: async (key: string) => void writes.push(key),
      getItem: async () => {
        throw new Error("storage is broken");
      },
    };
    const approvals = new PluginExecutionApprovals(broken, () => true);
    await approvals.load();
    expect(approvals.isApprovedCode("host", "fulcra-inbox", CODE)).toBe(false);
    // Not exempt from the question either, or the plugin would be neither asked about nor run.
    expect(approvals.noteCode("host", "fulcra-inbox", CODE)).toBe(false);
    approvals.setDecision("host", "other", "approved");
    await approvals.flushPersistence();
    expect(writes).toEqual([]);
  });

  it("keeps a stored Block when the first read fails and a later save succeeds", async () => {
    const storage = memory();
    const first = new PluginExecutionApprovals(storage, () => true);
    await first.load();
    first.setDecision("host", "fulcra-inbox", "declined");
    await first.flushPersistence();

    let fail = true;
    const approvals = new PluginExecutionApprovals(
      {
        ...storage,
        getItem: async (key) => {
          if (fail) throw new Error("storage is busy");
          return storage.getItem(key);
        },
      },
      () => true,
    );
    await approvals.load();
    fail = false;
    approvals.setDecision("host", "other", "approved");
    await approvals.flushPersistence();

    expect(approvals.getDecision("host", "fulcra-inbox")).toBe("declined");
    const next = new PluginExecutionApprovals(storage, () => true);
    await next.load();
    expect(next.getDecision("host", "fulcra-inbox")).toBe("declined");
    expect(next.getDecision("host", "other")).toBe("approved");
  });

  it("does not run before the saved decisions are read", () => {
    const approvals = new PluginExecutionApprovals(memory(), () => true);
    expect(approvals.isApprovedCode("host", "fulcra-inbox", CODE)).toBe(false);
  });

  it("has the built-in list in the app", () => {
    expect(isShippedPluginCode("fulcra-inbox", CODE)).toBe(false);
  });
});
