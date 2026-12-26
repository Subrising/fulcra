import { describe, expect, it } from "vitest";
import { AskCommandError, DEFAULT_ASK_MODEL, createAskCommand, runAsk } from "./ask.js";

const answer = { output: "hi", account: "Work", model: "claude-haiku-5-5", costUsd: 0.001 };
const input = { prompt: "Say hi", model: "claude-haiku-5-5", timeoutMs: 5000 };
const instant = async () => {};

function client(views: unknown[]) {
  const calls: Array<{ method: string; input: unknown }> = [];
  let polled = 0;
  return {
    calls,
    askStart: async (body: unknown) => {
      calls.push({ method: "start", input: body });
      return { id: "11111111-1111-4111-8111-111111111111" };
    },
    askResult: async (id: string) => {
      calls.push({ method: "result", input: id });
      return views[Math.min(polled++, views.length - 1)];
    },
  };
}

describe("fulcra ask", () => {
  it("starts the call, reads its result until it is done, and returns the answer", async () => {
    const c = client([{ state: "running" }, { state: "done", result: answer }]);
    const result = await runAsk(
      c,
      { ...input, account: "Work", schema: { type: "object" } },
      { sleep: instant },
    );
    expect(result).toEqual(answer);
    expect(c.calls[0]).toEqual({
      method: "start",
      input: {
        prompt: "Say hi",
        model: "claude-haiku-5-5",
        schema: { type: "object" },
        account: "Work",
        timeoutMs: 5000,
      },
    });
    expect(c.calls.map((call) => call.method)).toEqual(["start", "result", "result"]);
  });

  it("fails with the host's code and message when the call failed", async () => {
    const c = client([
      {
        state: "failed",
        error: { code: "ALL_LIMITED", message: "Every usable Claude account is at its limit" },
      },
    ]);
    await expect(runAsk(c, input, { sleep: instant })).rejects.toMatchObject({
      code: "ALL_LIMITED",
      message: "Every usable Claude account is at its limit",
    });
  });

  it("gives up with TIMEOUT when the host never finishes", async () => {
    let time = 0;
    const c = client([{ state: "running" }]);
    const error = await runAsk(c, input, {
      sleep: async () => {
        time += 20_000;
      },
      now: () => time,
    }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(AskCommandError);
    expect((error as AskCommandError).code).toBe("TIMEOUT");
  });

  it("defines the command with the model default and the options the apps need", () => {
    const cmd = createAskCommand();
    const names = cmd.options.map((o) => o.long);
    expect(names).toEqual(
      expect.arrayContaining([
        "--model",
        "--output-schema",
        "--timeout",
        "--account",
        "--host",
        "--home",
      ]),
    );
    expect(cmd.options.find((o) => o.long === "--model")?.defaultValue).toBe(DEFAULT_ASK_MODEL);
    expect(DEFAULT_ASK_MODEL).toBe("claude-sonnet-5-5");
  });
});

describe("fulcra run --account", () => {
  const host = (reply: {
    name: string | null;
    error: { code: string; message: string } | null;
  }) => ({
    asked: [] as string[][],
    async checkRunAccount(provider: string, account: string) {
      this.asked.push([provider, account]);
      return reply;
    },
  });

  it("asks the host and returns the account's name", async () => {
    const { resolveRunAccount } = await import("./account.js");
    const asking = host({ name: "Ultra", error: null });
    expect(await resolveRunAccount(asking, "ultra", "claude")).toBe("Ultra");
    expect(asking.asked).toEqual([["claude", "ultra"]]);
  });

  it("fails with the host's code and message", async () => {
    const { resolveRunAccount } = await import("./account.js");
    const error = { code: "ACCOUNT_NOT_FOUND", message: 'No claude account is named "Nobody"' };
    await expect(
      resolveRunAccount(host({ name: null, error }), "Nobody", "claude"),
    ).rejects.toEqual(error);
  });
});

describe("fulcra ask on Windows", () => {
  it("tells the user in --help to send the prompt on stdin and the schema as a file", () => {
    const help = createAskCommand().helpInformation().replace(/\s+/g, " ");
    expect(help).toMatch(/On Windows, send the prompt on standard input/);
    expect(help).toMatch(/On Windows, use a file path/);
  });

  it("measures the whole ask from before the start call, so the host's single deadline is never outlasted", async () => {
    let time = 0;
    let polls = 0;
    const c = {
      askStart: async () => {
        time += 20_000; // a slow start
        return { id: "11111111-1111-4111-8111-111111111111" };
      },
      askResult: async () => {
        polls += 1;
        return { state: "running" };
      },
    };
    const error = await runAsk(c, input, {
      sleep: async () => {
        time += 20_000;
      },
      now: () => time,
    }).catch((e: unknown) => e);
    expect(error).toMatchObject({ code: "TIMEOUT" });
    // Deadline = start (0) + 5 s + 30 s margin: the first poll, at 40 s, is already past it.
    expect(polls).toBe(1);
  });
});
