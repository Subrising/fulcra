import { describe, expect, test } from "vitest";
import { listWorkEndedByReload } from "./reload-work.js";

const manager = (items: object[], subagents: object[], agent: object | null = {}) =>
  ({
    getAgent: () => agent,
    listAgentBackgroundWork: () => items,
    listProviderSubagents: async () => subagents,
  }) as unknown as Parameters<typeof listWorkEndedByReload>[0];

describe("what a reload of a session would end (FU-496)", () => {
  test("background shells and running subagents", async () => {
    const work = await listWorkEndedByReload(
      manager(
        [{ id: "bash-1", kind: "shell", description: "npm test" }],
        [{ status: "running" }, { status: "completed" }],
      ),
      "agent-1",
    );
    expect(work).toEqual(['shell "npm test"', "1 running subagent(s)"]);
  });

  test("nothing when the work is over, or the session is not loaded", async () => {
    expect(await listWorkEndedByReload(manager([], [{ status: "completed" }]), "a")).toEqual([]);
    expect(await listWorkEndedByReload(manager([{ id: "x" }], [], null), "a")).toEqual([]);
  });
});
