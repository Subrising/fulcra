<<<<<<< HEAD
import { createFinalInputCheck } from "../../final-input-check.js";
=======
import { spawn } from "node:child_process";
import { errorMonitor, once } from "node:events";
>>>>>>> refs/remotes/upstream/tags/v0.19.2
import { describe, expect, test, vi } from "vitest";

import { createTestLogger } from "../../../../test-utils/test-logger.js";
import {
  createCodexAppServerChildProcess,
  createFakeCodexAppServer,
} from "./test-utils/fake-app-server.js";
import { CodexAppServerClient, CodexAppServerExitError } from "./app-server-transport.js";

describe("Codex app-server transport", () => {
  test.skipIf(process.platform === "win32")(
    "keeps the provider exit diagnostic when initialization hits a closed stdin",
    async () => {
      const child = spawn(
        process.execPath,
        [
          "-e",
          [
            'process.on("message", () => process.exit(86));',
            'require("node:fs").closeSync(0);',
            'process.stdout.write("ready");',
          ].join("\n"),
        ],
        { stdio: ["pipe", "pipe", "pipe", "ipc"] },
      );
      const client = new CodexAppServerClient(child, createTestLogger());
      try {
        await once(child.stdout, "data");
        // errorMonitor observes EPIPE without handling it on the transport's behalf.
        child.stdin.once(errorMonitor, () => child.send("exit"));
        await expect(client.request("initialize", {}, 2_000)).rejects.toMatchObject({
          name: "CodexAppServerExitError",
          exitCode: 86,
        });
      } finally {
        await client.dispose();
      }
    },
  );

  test("closes an active transport once when stdin fails before the child exits", async () => {
    const child = createCodexAppServerChildProcess();
    const client = new CodexAppServerClient(child, createTestLogger());
    const terminated = vi.fn();
    client.setUnexpectedTerminationHandler(terminated);
    const failure = new Error("write EPIPE");
    const first = expect(client.request("thread/read", {})).rejects.toBe(failure);
    const second = expect(client.request("thread/loaded/list", {})).rejects.toBe(failure);
    child.stdin.emit("error", failure);
    child.stdin.emit("error", failure);
    await Promise.all([first, second]);
    expect(client.hasPendingRequests()).toBe(false);
    expect(terminated).toHaveBeenCalledExactlyOnceWith(failure);
    await expect(client.request("thread/read", {})).rejects.toThrow("client is closed");
  });

  test("classifies startup diagnostics delivered after the child exits", async () => {
    const child = createCodexAppServerChildProcess();
    const client = new CodexAppServerClient(child, createTestLogger());
    const request = client.request("initialize", {});
    const result = expect(request).rejects.toMatchObject({
      name: "CodexAppServerExitError",
      reason: "sqlite_state_initialization",
      stderr: "failed to initialize sqlite state runtime",
    });
    child.exitCode = 1;
    child.emit("exit", 1, null);
    child.stderr.write("failed to initialize sqlite state runtime");
    child.emit("close", 1, null);
    try {
      await result;
    } finally {
      child.stdout.end();
      child.stderr.end();
      child.stdin.end();
    }
  });

  test.each([
    {
      stderr: "Error: failed to initialize sqlite state runtime under /isolated/.codex",
      reason: "sqlite_state_initialization",
    },
    { stderr: "database is locked while loading configuration", reason: "other" },
  ] as const)("classifies a failed startup from child stderr as $reason", async (entry) => {
    const child = createCodexAppServerChildProcess();
    const client = new CodexAppServerClient(child, createTestLogger());
    const request = client.request("initialize", {});
    child.stderr.write(entry.stderr);
    child.exitCode = 1;
    child.emit("exit", 1, null);

    await expect(request).rejects.toMatchObject({
      name: "CodexAppServerExitError",
      reason: entry.reason,
      exitCode: 1,
      exitSignal: null,
      stderr: entry.stderr,
    } satisfies Partial<CodexAppServerExitError>);
    child.stdout.end();
    child.stderr.end();
    child.stdin.end();
  });

  test("ignores non-JSON stdout lines without dropping pending requests", async () => {
    const child = createCodexAppServerChildProcess();
    const client = new CodexAppServerClient(child, createTestLogger());

    const request = client.request("model/list", {});
    child.stdout.write("Codex ha iniciado en modo localizado\n");
    child.stdout.write('{"id":1,"result":{"data":[]}}\n');

    await expect(request).resolves.toEqual({ data: [] });
    child.stdout.end();
    child.stderr.end();
    child.stdin.end();
  });

  test("keeps a JSON message intact when it contains raw U+2028/U+2029", async () => {
    const child = createCodexAppServerChildProcess();
    const client = new CodexAppServerClient(child, createTestLogger());

    const request = client.request("thread/resume", {});
    const text = "a\u2028b\u2029c\u0085d";
    // Codex does not escape U+2028/U+2029 in JSON output, so write them raw.
    const message = `{"id":1,"result":{"text":"${text}"}}\n`;
    const bytes = Buffer.from(message, "utf8");
    // Split mid-way (inside a multi-byte character) to exercise chunk boundaries.
    child.stdout.write(bytes.subarray(0, 28));
    child.stdout.write(bytes.subarray(28));

    await expect(request).resolves.toEqual({ text });
    child.stdout.end();
    child.stderr.end();
    child.stdin.end();
  });

  test("reads a multi-megabyte JSON message arriving in 64 KB chunks", async () => {
    const child = createCodexAppServerChildProcess();
    const client = new CodexAppServerClient(child, createTestLogger());

    const request = client.request("thread/resume", {});
    // A resumed long thread arrives as one large line, split into 64 KB stdout chunks.
    const text = "x".repeat(32 * 1024 * 1024);
    const bytes = Buffer.from(`{"id":1,"result":{"text":"${text}"}}\n`, "utf8");
    const chunkSize = 64 * 1024;
    for (let offset = 0; offset < bytes.length; offset += chunkSize) {
      child.stdout.write(bytes.subarray(offset, offset + chunkSize));
    }

    await expect(request).resolves.toEqual({ text });
    child.stdout.end();
    child.stderr.end();
    child.stdin.end();
  });

  test("dispose rejects pending requests instead of leaving them hanging", async () => {
    const child = createCodexAppServerChildProcess();
    const client = new CodexAppServerClient(child, createTestLogger());

    const request = client.request("initialize", {});
    await client.dispose();

    await expect(request).rejects.toThrow("Codex app-server client is closed");
  });

  test("failed child discovery leaves the transport available for a close retry", async () => {
    const child = createCodexAppServerChildProcess();
    Object.defineProperty(child, "pid", { value: 2_147_483_647, configurable: true });
    const client = new CodexAppServerClient(child, createTestLogger());
    const request = client.request("initialize", {});
    await expect(client.dispose()).rejects.toThrow(
      "Cannot capture the owned process tree before close",
    );
    expect(child.stdin.writable).toBe(true);
    child.stdout.write('{"id":1,"result":{"ready":true}}\n');
    await expect(request).resolves.toEqual({ ready: true });
    Object.defineProperty(child, "pid", { value: undefined });
    await client.dispose();
  });

  test("dispose rejects until the child has actually exited", async () => {
    vi.useFakeTimers();
    const child = createCodexAppServerChildProcess();
    child.kill = () => true;
    const client = new CodexAppServerClient(child, createTestLogger());
    try {
      for (let i = 0; i < 2; i++) {
        const closing = expect(client.dispose()).rejects.toThrow(
          "did not report exit after SIGKILL",
        );
        await vi.advanceTimersByTimeAsync(3_000);
        await closing;
      }
      child.exitCode = 0;
      child.emit("exit", 0, null);
      await expect(client.dispose()).resolves.toBeUndefined();
    } finally {
      vi.useRealTimers();
      child.stdout.end();
      child.stderr.end();
    }
  });

  test.each([
    "item/commandExecution/requestApproval",
    "item/fileChange/requestApproval",
    "item/tool/requestUserInput",
    "tool/requestUserInput",
  ])("answers server-initiated %s requests through registered handlers", async (method) => {
    const codex = createFakeCodexAppServer();
    const client = new CodexAppServerClient(codex.child, createTestLogger());
    const handlerCalls: unknown[] = [];
    client.setRequestHandler(method, async (params) => {
      handlerCalls.push(params);
      return { ok: true };
    });

    const response = codex.nextResponse();
    codex.child.stdout.write(`${JSON.stringify({ jsonrpc: "2.0", id: 7, method, params: {} })}\n`);

    await expect(response).resolves.toBe('{"id":7,"result":{"ok":true}}\n');
    expect(handlerCalls).toEqual([{}]);
    codex.child.stdout.end();
    codex.child.stderr.end();
    codex.child.stdin.end();
  });

  test("forks a Codex thread through thread/fork", async () => {
    const codex = createFakeCodexAppServer({
      "thread/fork": (params) => ({
        thread: {
          id: "forked-thread",
          sessionId: "forked-session",
          forkedFromId: (params as { threadId?: string }).threadId,
          turns: [],
        },
        model: "gpt-5.4",
        modelProvider: "openai",
        serviceTier: null,
        cwd: "/workspace/project",
        runtimeWorkspaceRoots: [],
        instructionSources: [],
        approvalPolicy: "on-request",
        approvalsReviewer: null,
        sandbox: { type: "workspaceWrite", networkAccess: false },
        activePermissionProfile: null,
        reasoningEffort: null,
      }),
    });
    const client = new CodexAppServerClient(codex.child, createTestLogger());

    const forked = await client.forkThread({
      threadId: "source-thread",
      cwd: "/workspace/project",
      excludeTurns: true,
    });

    expect(forked.thread.id).toBe("forked-thread");
    expect(forked.thread.forkedFromId).toBe("source-thread");
    codex.assertNoErrors();
    codex.child.stdout.end();
    codex.child.stderr.end();
    codex.child.stdin.end();
  });

  test("rolls back a Codex thread by N turns", async () => {
    const codex = createFakeCodexAppServer({
      "thread/rollback": (params) => {
        expect(params).toEqual({ threadId: "forked-thread", numTurns: 2 });
        return {
          thread: {
            id: "forked-thread",
            sessionId: "forked-session",
            turns: [{ id: "remaining-turn" }],
          },
        };
      },
    });
    const client = new CodexAppServerClient(codex.child, createTestLogger());

    const rolledBack = await client.rollbackThread({
      threadId: "forked-thread",
      numTurns: 2,
    });

    expect(rolledBack.thread.id).toBe("forked-thread");
    expect(rolledBack.thread.turns).toEqual([{ id: "remaining-turn" }]);
    codex.assertNoErrors();
    codex.child.stdout.end();
    codex.child.stderr.end();
    codex.child.stdin.end();
  });
});

// Real JSON-RPC transport over fake process streams: no provider process or credentials.
describe("native queued transport boundary", () => {
  async function fixture() {
    const { createNativeQueuedDispatch, nativeQueuedAcceptance, isNativeQueuedRefusal } =
      await import("../../native-queued-dispatch.js");
    const child = createCodexAppServerChildProcess();
    const client = new CodexAppServerClient(child, createTestLogger());
    const writes: Array<{ id: number; method: string; params: unknown }> = [];
    child.stdin.on("data", (chunk) => writes.push(JSON.parse(String(chunk))));
    return {
      child,
      client,
      writes,
      createNativeQueuedDispatch,
      nativeQueuedAcceptance,
      isNativeQueuedRefusal,
      cleanup() {
        child.stdout.end();
        child.stderr.end();
        child.stdin.end();
      },
    };
  }
  test("fresh authority is adjacent to the synchronous captured write and response ID", async () => {
    const f = await fixture();
    const order: string[] = [];
    f.child.stdin.on("data", () => {
      order.push("write");
      f.child.stdout.write(
        JSON.stringify({
          id: 1,
          result: { turn: { id: "native-turn", status: "inProgress", error: null } },
        }) + "\n",
      );
    });
    const capability = f.createNativeQueuedDispatch(() => order.push("authority"));
    try {
      const pending = f.client.requestNativeQueuedTurn(
        { threadId: "captured-thread", input: [{ type: "text", text: "throwaway" }] },
        capability,
        () => order.push("prepared"),
      );
      expect(order).toEqual(["authority", "prepared", "write"]);
      await expect(pending).resolves.toEqual({
        requestId: 1,
        threadId: "captured-thread",
        turnId: "native-turn",
      });
      expect(f.writes).toHaveLength(1);
    } finally {
      f.cleanup();
    }
  });
  test.each(["revoked", "prepared-replaced", "spoof"])(
    "%s refuses before a single byte is written",
    async (mode) => {
      const f = await fixture();
      const capability =
        mode === "spoof"
          ? () => {}
          : f.createNativeQueuedDispatch(() => {
              if (mode === "revoked") throw new Error("revoked");
            });
      try {
        await expect(
          f.client.requestNativeQueuedTurn({ threadId: "thread" }, capability, () => {
            if (mode === "prepared-replaced") throw new Error("prepared replacement");
          }),
        ).rejects.toThrow();
        expect(f.writes).toHaveLength(0);
      } finally {
        f.cleanup();
      }
    },
  );
  test.each(["authority", "prepared"])(
    "asynchronous %s callback cannot cross the synchronous effect boundary",
    async (mode) => {
      const f = await fixture();
      const capability = f.createNativeQueuedDispatch(
        mode === "authority" ? async () => {} : () => {},
      );
      try {
        await expect(
          f.client.requestNativeQueuedTurn(
            { threadId: "thread" },
            capability,
            mode === "prepared" ? async () => {} : () => {},
          ),
        ).rejects.toThrow("synchronous");
        expect(f.writes).toHaveLength(0);
      } finally {
        f.cleanup();
      }
    },
  );
  test.each([
    {},
    { turn: { id: "native", status: "failed", error: null } },
    { turn: { id: "native", status: "inProgress", error: { message: "failure" } } },
    { threadId: "other", turn: { id: "native", status: "inProgress", error: null } },
    { turn: { id: "", status: "inProgress", error: null } },
  ])("malformed or negative response %j cannot claim native acceptance", async (result) => {
    const f = await fixture();
    const capability = f.createNativeQueuedDispatch(() => {});
    try {
      const pending = f.client.requestNativeQueuedTurn(
        { threadId: "thread" },
        capability,
        () => {},
      );
      f.child.stdout.write(JSON.stringify({ id: 1, result }) + "\n");
      await expect(pending).rejects.toThrow("acknowledgement invalid");
      expect(f.writes).toHaveLength(1);
      expect(f.nativeQueuedAcceptance(capability)).toBeUndefined();
    } finally {
      f.cleanup();
    }
  });
  test("an unrelated response cannot satisfy this attempted request; timeout cannot replay", async () => {
    const f = await fixture();
    const capability = f.createNativeQueuedDispatch(() => {});
    try {
      const pending = f.client.requestNativeQueuedTurn(
        { threadId: "thread" },
        capability,
        () => {},
        10,
      );
      f.child.stdout.write(
        JSON.stringify({
          id: 99,
          result: { turn: { id: "wrong", status: "inProgress", error: null } },
        }) + "\n",
      );
      await expect(pending).rejects.toThrow("timed out");
      await expect(
        f.client.requestNativeQueuedTurn({ threadId: "thread" }, capability, () => {}),
      ).rejects.toThrow("already attempted");
      expect(f.writes).toHaveLength(1);
    } finally {
      f.cleanup();
    }
  });
  test("transport loss after submission remains uncertain; a late callback cannot submit again", async () => {
    const f = await fixture();
    const capability = f.createNativeQueuedDispatch(() => {});
    try {
      const pending = f.client.requestNativeQueuedTurn(
        { threadId: "thread" },
        capability,
        () => {},
      );
      f.child.emit("exit", 1, null);
      await expect(pending).rejects.toThrow("exited");
      expect(f.nativeQueuedAcceptance(capability)).toBeUndefined();
      expect(f.writes).toHaveLength(1);
    } finally {
      f.cleanup();
    }
  });
});

describe("private final notice transport", () => {
  test.each(["spoof", "async", "serialization-revoke", "prepared-async"])(
    "%s refuses before any write",
    async (mode) => {
      const server = createFakeCodexAppServer();
      const client = new CodexAppServerClient(server.child, createTestLogger());
      let allowed = true;
      const handle =
        mode === "spoof"
          ? {}
          : createFinalInputCheck(
              mode === "async"
                ? async () => {}
                : () => {
                    if (!allowed) throw new Error("superseded");
                  },
            );
      const params =
        mode === "serialization-revoke"
          ? {
              toJSON() {
                allowed = false;
                return {};
              },
            }
          : {};
      try {
        await expect(
          client.requestWithFinalInputCheck(
            "turn/steer",
            params,
            handle,
            mode === "prepared-async" ? async () => {} : () => {},
          ),
        ).rejects.toThrow();
        expect(server.requests()).toHaveLength(0);
      } finally {
        await client.dispose();
      }
    },
  );
});

describe("Codex stdout byte admission", () => {
  test("an oversized response fails only its own request", async () => {
    const child = createCodexAppServerChildProcess();
    const client = new CodexAppServerClient(child, createTestLogger());
    const terminations: Error[] = [];
    client.setUnexpectedTerminationHandler((error) => terminations.push(error));
    const oversized = client.request("thread/items/list", {}).catch((error: Error) => error);
    const other = client.request("model/list", {});
    const chunk = Buffer.alloc(64 * 1024, "x");
    child.stdout.write('{"id":1,"result":"');
    for (let index = 0; index < 2049; index++) child.stdout.write(chunk);
    child.stdout.write('"}\n{"id":2,"result":{"data":[]}}\n');

    expect(await oversized).toMatchObject({
      name: "CodexAppServerResponseTooLargeError",
      method: "thread/items/list",
      limitBytes: 128 * 1024 * 1024,
    });
    await expect(other).resolves.toEqual({ data: [] });
    const next = client.request("model/list", {});
    child.stdout.write('{"id":3,"result":{"data":["next"]}}\n');
    await expect(next).resolves.toEqual({ data: ["next"] });
    expect(terminations).toEqual([]);
    await client.dispose();
    child.stdout.end();
    child.stderr.end();
  });

  test("an oversized notification fails pending requests and the session", async () => {
    const child = createCodexAppServerChildProcess();
    const client = new CodexAppServerClient(child, createTestLogger());
    const terminations: Error[] = [];
    client.setUnexpectedTerminationHandler((error) => terminations.push(error));
    const request = client.request("thread/resume", {}, 1000).catch((error: Error) => error);
    const chunk = Buffer.alloc(64 * 1024, "x");
    child.stdout.write('{"method":"item/completed","params":"');
    for (let index = 0; index < 2048; index++) child.stdout.write(chunk);
    const error = await request;
    expect(error).toMatchObject({
      name: "ProviderStreamLimitError",
      code: "PROVIDER_STREAM_LINE_TOO_LARGE",
      limitBytes: 128 * 1024 * 1024,
    });
    expect(terminations).toEqual([error]);
    expect(client.hasPendingRequests()).toBe(false);
    child.stdout.write('"}\n{"id":1,"result":"late"}\n');
    await expect(client.request("model/list")).rejects.toThrow("closed");
    await client.dispose();
    child.stdout.end();
    child.stderr.end();
  });
});
