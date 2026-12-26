import { describe, expect, test } from "vitest";
import pino from "pino";
import { listWorkEndedByReload, ReloadRefusedError } from "./reload-work.js";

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

  test("a description cannot write to the terminal, and is short", async () => {
    const [entry] = await listWorkEndedByReload(
      manager(
        [
          {
            id: "1",
            kind: "shell",
            description: `a\u001b]0;x\u0007\u009b2J\u202eb\nc${"d".repeat(500)}`,
          },
        ],
        [],
      ),
      "agent-1",
    );
    expect(entry).not.toMatch(/[\p{Cc}\p{Cf}]/u);
    expect(entry.length).toBeLessThan(140);
  });

  test("the refusal names the work to the person and not to the log", () => {
    const error = new ReloadRefusedError(['shell "curl -H made-up-secret"']);
    expect(error.detail).toContain("made-up-secret");
    expect(JSON.stringify(pino.stdSerializers.err(error))).not.toContain("made-up-secret");
  });

  test("nothing when the work is over, or the session is not loaded", async () => {
    expect(await listWorkEndedByReload(manager([], [{ status: "completed" }]), "a")).toEqual([]);
    expect(await listWorkEndedByReload(manager([{ id: "x" }], [], null), "a")).toEqual([]);
  });
});
