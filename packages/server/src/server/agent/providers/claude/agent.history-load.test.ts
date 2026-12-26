import { measureMainThreadWork } from "../../../../test-utils/main-thread-work.js";
import fs, { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { open } from "node:fs/promises";
import { performance } from "node:perf_hooks";
import * as os from "node:os";
import * as path from "node:path";
import pino from "pino";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { createTestPaseoDaemon } from "../../../test-utils/paseo-daemon.js";
import { AgentManager } from "../../agent-manager.js";
import { createStoredAgentTimeline } from "../../timeline/index.js";
import { openTestTimelineDatabase } from "../../timeline/testing.js";
import type { ClaudeRewindSdk } from "./rewind.js";
import { ClaudeAgentClient } from "./agent.js";
import { claudeProjectDirSync } from "./project-dir.js";
import { providerMessageId } from "../../provider-message-id.js";
import { withClaudeReplayHistory } from "./transcript-history.js";
import type { AgentSession, AgentStreamEvent } from "../../agent-sdk-types.js";
import type { ClaudeQueryFactory } from "./query.js";
import { collectSessionTurnEvents } from "../test-utils/session-stream-adapter.js";

/**
 * A resumed Claude agent whose transcript is missing (`ENOENT`) opens with an empty timeline.
 * An unreadable transcript (`EISDIR`, `EACCES`, I/O error) must reject so `AgentManager` does not
 * latch an empty timeline into `paseo.db`, while logging where it looked.
 */

const SESSION_ID = "history-load-session";

interface LogRecord {
  level: number;
  msg: string;
  sessionId?: string;
  historyPath?: string;
  err?: { message?: string };
}

describe("ClaudeAgentSession persisted history load", () => {
  let tempRoot: string;
  let cwd: string;
  let configDir: string;
  let records: LogRecord[];

  async function resume(
    queryFactory?: ClaudeQueryFactory,
    rewindSdk?: ClaudeRewindSdk,
  ): Promise<AgentSession> {
    const client = new ClaudeAgentClient({
      logger: pino({ level: "info" }, { write: (line: string) => records.push(JSON.parse(line)) }),
      queryFactory:
        queryFactory ??
        (() => {
          throw new Error("history load must not start a query");
        }),
      resolveBinary: async () => process.execPath,
      resolveVersion: async () => "2.1.220",
      rewindSdk,
    });
    return client.resumeSession({ provider: "claude", sessionId: SESSION_ID }, { cwd });
  }

  function replyFactory(text: string, messageId = "live-reply"): ClaudeQueryFactory {
    return (() => {
      const messages = [
        { type: "assistant", uuid: messageId, message: { content: text } },
        { type: "result", subtype: "success", total_cost_usd: 0 },
      ];
      return {
        async next() {
          const value = messages.shift();
          return value ? { done: false, value } : { done: true, value: undefined };
        },
        close() {},
        async return() {
          return { done: true, value: undefined };
        },
        async supportedCommands() {
          return [];
        },
        [Symbol.asyncIterator]() {
          return this;
        },
      };
    }) as ClaudeQueryFactory;
  }

  function transcriptPath(): string {
    return path.join(claudeProjectDirSync(cwd, { configDir }), `${SESSION_ID}.jsonl`);
  }

  // Fulcra: a native receipt is read from the Claude transcript after history is replayed.
  async function receipt(receiptId: string) {
    const session = await resume();
    try {
      for await (const event of session.streamHistory()) void event;
      return await session.getInputReceipt?.(receiptId);
    } finally {
      await session.close();
    }
  }

  test("native receipts survive a missing daemon timeline and consumed replay", async () => {
    const file = transcriptPath();
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(
      file,
      JSON.stringify({
        type: "user",
        uuid: providerMessageId("retained-batch"),
        message: { content: "accepted before journal commit" },
      }) + "\n",
    );
    expect(await receipt("retained-batch")).toBe("present");
    expect(await receipt("absent-batch")).toBe("absent");
  });

  test("a missing or incomplete native transcript never proves absence", async () => {
    expect(await receipt("missing-batch")).toBe("unknown");
    const file = transcriptPath();
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, '{"type":"user","uuid":');
    await expect(receipt("missing-batch")).rejects.toThrow();
  });

  test("a receipt read during or after close never throws out of the process (FU-694)", async () => {
    const file = transcriptPath();
    mkdirSync(path.dirname(file), { recursive: true });
    const line =
      JSON.stringify({ type: "user", uuid: "other", message: { content: "x".repeat(200) } }) + "\n";
    writeFileSync(file, line.repeat(40_000));
    const uncaught: unknown[] = [];
    const onUncaught = (error: unknown) => uncaught.push(error);
    process.on("uncaughtException", onUncaught);
    try {
      const session = await resume();
      for await (const event of session.streamHistory()) void event;
      const during = session.getInputReceipt!("pending-batch");
      await session.close();
      expect(await during).toBe("unknown");
      expect(await session.getInputReceipt!("pending-batch")).toBe("unknown");
      await new Promise((resolve) => setTimeout(resolve, 100));
      expect(uncaught).toEqual([]);
    } finally {
      process.off("uncaughtException", onUncaught);
    }
  });

  test("replay skips Claude Code request copies of earlier messages", async () => {
    mkdirSync(path.dirname(transcriptPath()), { recursive: true });
    const toolUse = {
      type: "tool_use",
      id: "read-one",
      name: "Read",
      input: { file_path: "a.ts" },
    };
    writeFileSync(
      transcriptPath(),
      [
        { type: "assistant", uuid: "a1", message: { content: [toolUse] } },
        {
          type: "user",
          uuid: "r1",
          message: { content: [{ type: "tool_result", tool_use_id: "read-one", content: "ok" }] },
        },
        {
          type: "api-request-blob",
          sessionId: SESSION_ID,
          hash: "h1",
          message: { role: "user", content: [toolUse, { type: "text", text: "Tool loaded." }] },
        },
      ]
        .map((entry) => JSON.stringify(entry))
        .join("\n"),
    );
    const session = await resume();
    const events: AgentStreamEvent[] = [];
    for await (const event of session.streamHistory()) events.push(event);
    const toolCalls = events.filter(
      (event) => event.type === "timeline" && event.item.type === "tool_call",
    );
    // One running and one completed row. The request copy would add a second running row.
    expect(toolCalls).toHaveLength(2);
    expect(JSON.stringify(events)).not.toContain("Tool loaded.");
    await session.close();
  });

  beforeEach(() => {
    tempRoot = mkdtempSync(path.join(os.tmpdir(), "claude-history-load-"));
    cwd = path.join(tempRoot, "repo");
    configDir = path.join(tempRoot, "claude-config");
    mkdirSync(cwd, { recursive: true });
    vi.stubEnv("CLAUDE_CONFIG_DIR", configDir);
    records = [];
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    rmSync(tempRoot, { recursive: true, force: true });
  });

<<<<<<< HEAD
  // FULCRA(FU-472, FU-657): a daemon with a stored timeline resumes without streamHistory. Resume
  // must read only session state; the full parse (ensureHistoryReady) waits for streamHistory.
  test("resume with a stored timeline does not run the full history parse (FU-472)", async () => {
    // A session with no transcript gives the session class without a history read.
    const probe = await resume();
    const fullParse = vi.spyOn(
      Object.getPrototypeOf(probe) as { ensureHistoryReady: () => Promise<void> },
      "ensureHistoryReady",
    );
    await probe.close();
    mkdirSync(path.dirname(transcriptPath()), { recursive: true });
    writeFileSync(
      transcriptPath(),
      [
        { type: "user", uuid: "u1", message: { content: "first" } },
        { type: "file-history-snapshot", messageId: "u1", snapshot: {} },
        { type: "assistant", uuid: "a1", message: { content: "first reply" } },
      ]
        .map((entry) => JSON.stringify(entry))
        .join("\n"),
    );

    const session = await resume();
    expect(fullParse).not.toHaveBeenCalled();

    const events: AgentStreamEvent[] = [];
    for await (const event of session.streamHistory()) events.push(event);
    expect(fullParse).toHaveBeenCalledTimes(1);
    expect(
      events.flatMap((event) =>
        event.type === "timeline" &&
        (event.item.type === "user_message" || event.item.type === "assistant_message")
          ? [event.item.text]
          : [],
      ),
    ).toEqual(["first", "first reply"]);
    await session.close();
  });

  test("a resumed transcript is replayed after the async read", async () => {
    mkdirSync(path.dirname(transcriptPath()), { recursive: true });
    const line = JSON.stringify({
      type: "user",
      uuid: "u1",
      sessionId: SESSION_ID,
      message: { role: "user", content: "hello from the transcript" },
      timestamp: "2026-10-12T00:00:00.000Z",
    });
    const extra = [
      {
        type: "assistant",
        uuid: "a1",
        message: {
          content: [
            { type: "thinking", thinking: "reason" },
            { type: "text", text: "answer" },
          ],
        },
      },
=======
  test("replays the chosen answer as readable text in a completed Claude question", async () => {
    const question =
      "We are choosing a rollout plan for a sample project with three possible launch environments and a tight review schedule. Which environment should receive the first rollout before we invite the rest of the team?";
    const questions = [
      {
        question,
        header: "Rollout",
        multiSelect: false,
        options: [
          { label: "Staging", description: "Run integration checks." },
          { label: "Preview", description: "Review the change." },
          { label: "Production", description: "Release to the team." },
        ],
      },
    ];
    const callId = "toolu_question";
    const transcript = [
>>>>>>> refs/remotes/upstream/tags/v0.22.4
      {
        type: "assistant",
        message: {
          content: [
<<<<<<< HEAD
            { type: "tool_use", id: "read-one", name: "Read", input: { file_path: "source.ts" } },
=======
            { type: "tool_use", id: callId, name: "AskUserQuestion", input: { questions } },
>>>>>>> refs/remotes/upstream/tags/v0.22.4
          ],
        },
      },
      {
        type: "user",
        message: {
<<<<<<< HEAD
          content: [{ type: "tool_result", tool_use_id: "read-one", content: "file payload" }],
        },
      },
      {
        type: "assistant",
        message: {
          content: [
            {
              type: "tool_use",
              id: "todo-one",
              name: "TodoWrite",
              input: { todos: [{ content: "Check output", status: "completed" }] },
            },
          ],
        },
      },
      {
        type: "system",
        subtype: "compact_boundary",
        compactMetadata: { trigger: "manual", preTokens: 1200 },
      },
      { type: "user", isCompactSummary: true, message: { content: "summary" } },
      { type: "assistant", uuid: "a2", message: { content: "complete 🙂" } },
    ];
    writeFileSync(
      transcriptPath(),
      [line, "{bad JSON", "null", ...extra.map((entry) => JSON.stringify(entry))].join("\r\n"),
    );
    const client = new ClaudeAgentClient({
      logger: pino({ level: "silent" }),
      queryFactory: vi.fn(() => {
        throw new Error("history load must not start a query");
      }),
      resolveVersion: async () => "2.1.220",
    });
    const session = await client.resumeSession(
      { provider: "claude", sessionId: SESSION_ID },
      { cwd },
    );
    const items: unknown[] = [];
    for await (const event of session.streamHistory()) {
      if (event.type === "timeline") items.push(event.item);
    }
    await session.close();
    expect(JSON.stringify(items)).toContain("hello from the transcript");
    expect(items).toMatchSnapshot();
  });

  // chmod does not remove read access on Windows, or for root.

  // FULCRA(FU-657): the timeline parse converts with its own tool links. A turn that starts while
  // it runs keeps its live tool input, and its new file is not marked as a replayed update.
  test("a turn that starts during the timeline load keeps its tool input (FU-657)", async () => {
    const oldPath = path.join(cwd, "old.txt");
    const newPath = path.join(cwd, "new.txt");
    writeFileSync(oldPath, "old");
    const transcript = [
      { type: "user", message: { content: "Old change" } },
      {
        type: "assistant",
        message: {
          content: [
            { type: "tool_use", id: "old-0", name: "FileChange", input: { file_path: oldPath } },
          ],
        },
      },
      {
        type: "user",
        message: { content: [{ type: "tool_result", tool_use_id: "old-0", content: "done" }] },
      },
    ];
    mkdirSync(path.dirname(transcriptPath()), { recursive: true });
    writeFileSync(transcriptPath(), transcript.map((entry) => JSON.stringify(entry)).join("\n"));

    let openGate!: () => void;
    const gate = new Promise<void>((resolve) => {
      openGate = resolve;
    });
    let parseEntered!: () => void;
    const entered = new Promise<void>((resolve) => {
      parseEntered = resolve;
    });
    let historyDone: Promise<AgentStreamEvent[]> | undefined;
    const liveInput = { file_path: newPath };
    const liveMessages: Array<() => Promise<unknown>> = [
      async () => ({
        type: "assistant",
        message: {
          content: [{ type: "tool_use", id: "live-0", name: "FileChange", input: liveInput }],
        },
      }),
      async () => {
        // The timeline parse ends between the live call and its result.
        openGate();
        await historyDone;
        return {
          type: "user",
          message: { content: [{ type: "tool_result", tool_use_id: "live-0", content: "done" }] },
        };
      },
      async () => ({ type: "result", subtype: "success", total_cost_usd: 0 }),
    ];
    const queryFactory = (() => ({
      async next() {
        const step = liveMessages.shift();
        return step ? { done: false, value: await step() } : { done: true, value: undefined };
      },
      close() {},
      async return() {
        return { done: true, value: undefined };
      },
      async supportedCommands() {
        return [];
      },
      [Symbol.asyncIterator]() {
        return this;
      },
    })) as ClaudeQueryFactory;

    const session = await resume(queryFactory);
    try {
      // Hold the timeline-only parse after resume, inside its conversion.
      const internals = session as unknown as {
        resolveHistoryPath: (sessionId: string) => Promise<string | null>;
      };
      const resolveHistoryPath = internals.resolveHistoryPath.bind(session);
      internals.resolveHistoryPath = async (sessionId) => {
        parseEntered();
        await gate;
        return resolveHistoryPath(sessionId);
      };
      historyDone = (async () => {
        const history: AgentStreamEvent[] = [];
        for await (const event of session.streamHistory()) history.push(event);
        return history;
      })();
      await entered;

      const live = await collectSessionTurnEvents(session, "Change the new file");
      const liveCompleted = live.flatMap((event) =>
        event.type === "timeline" &&
        event.item.type === "tool_call" &&
        event.item.status === "completed"
          ? [event.item]
          : [],
      );
      expect(liveCompleted).toEqual([
        {
          type: "tool_call",
          callId: "live-0",
          name: "FileChange",
          status: "completed",
          error: null,
          detail: {
            type: "unknown",
            input: liveInput,
            output: { output: "done", files: [{ path: "new.txt", kind: "add" }] },
          },
        },
      ]);

      const history = await historyDone;
      expect(
        history.flatMap((event) =>
          event.type === "timeline" &&
          event.item.type === "tool_call" &&
          event.item.status === "completed"
            ? [event.item.name]
            : [],
        ),
      ).toEqual(["FileChange"]);
    } finally {
      openGate();
      await session.close();
    }
  });

  // FULCRA(FU-657): a rebind starts a new history generation. A timeline parse of the old session
  // that is still running when the rebind starts keeps none of its output.
  test("a rebind during a timeline load keeps only the new session's history (FU-657)", async () => {
    mkdirSync(path.dirname(transcriptPath()), { recursive: true });
    writeFileSync(
      transcriptPath(),
      JSON.stringify({ type: "user", uuid: "old-u", message: { content: "old session" } }),
    );
    const newId = "rebound-session";
    writeFileSync(
      path.join(path.dirname(transcriptPath()), `${newId}.jsonl`),
      JSON.stringify({ type: "user", uuid: "new-u", message: { content: "new session" } }),
    );
    let openGate!: () => void;
    const gate = new Promise<void>((resolve) => {
      openGate = resolve;
    });
    let parseEntered!: () => void;
    const entered = new Promise<void>((resolve) => {
      parseEntered = resolve;
    });
    const session = await resume();
    const texts = (events: AgentStreamEvent[]) =>
      events.flatMap((event) =>
        event.type === "timeline" && event.item.type === "user_message" ? [event.item.text] : [],
      );
    try {
      const internals = session as unknown as {
        resolveHistoryPath: (sessionId: string) => Promise<string | null>;
        rebindConversationSession: (sessionId: string) => Promise<void>;
      };
      const resolveHistoryPath = internals.resolveHistoryPath.bind(session);
      internals.resolveHistoryPath = async (sessionId) => {
        if (sessionId === SESSION_ID) {
          parseEntered();
          await gate;
        }
        return resolveHistoryPath(sessionId);
      };
      const oldLoad = (async () => {
        const events: AgentStreamEvent[] = [];
        for await (const event of session.streamHistory()) events.push(event);
        return events;
      })();
      await entered;
      const rebind = internals.rebindConversationSession(newId);
      openGate();
      const during = await oldLoad;
      await rebind;
      const after: AgentStreamEvent[] = [];
      for await (const event of session.streamHistory()) after.push(event);
      // The new history streams once, from whichever read came after the rebind loaded it.
      expect([...texts(during), ...texts(after)]).toEqual(["new session"]);
    } finally {
      openGate();
=======
          content: [
            {
              type: "tool_result",
              tool_use_id: callId,
              content: `Your questions have been answered: "${question}"="Preview". You can now continue with these answers in mind.`,
            },
          ],
        },
        toolUseResult: { questions, answers: { [question]: "Preview" } },
      },
    ];
    const file = transcriptPath();
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, transcript.map((record) => JSON.stringify(record)).join("\n"));

    const session = await resume();
    try {
      const timeline = [];
      for await (const event of session.streamHistory()) {
        if (event.type === "timeline") timeline.push(event.item);
      }
      expect(timeline).toContainEqual({
        type: "tool_call",
        name: "AskUserQuestion",
        callId,
        status: "completed",
        error: null,
        detail: { type: "plain_text", label: question, text: `${question}\nPreview` },
      });
    } finally {
>>>>>>> refs/remotes/upstream/tags/v0.22.4
      await session.close();
    }
  });

  test("resumes many records within a chunk-sized event-loop turn budget", async () => {
    const count = 3_072;
    const text = "🙂".repeat(128);
    const entries = Array.from({ length: count }, (_, index) =>
      JSON.stringify({ type: "assistant", message: { content: `${index}:${text}` } }),
    );
    entries.splice(count / 2, 0, JSON.stringify({ type: "system", subtype: "compact_boundary" }));
    mkdirSync(path.dirname(transcriptPath()), { recursive: true });
    writeFileSync(transcriptPath(), entries.join("\n"));

    let turns = 0;
    let ticker: NodeJS.Immediate;
    function tick() {
      turns++;
      const deadline = performance.now() + 2;
      while (performance.now() < deadline) {}
      ticker = setImmediate(tick);
    }
    ticker = setImmediate(tick);

    const session = await resume().finally(() => clearImmediate(ticker));

    try {
      const messages = [];
      for await (const event of session.streamHistory()) {
        if (event.type === "timeline" && event.item.type === "assistant_message") {
          messages.push(event.item.text);
        }
      }
      expect(messages).toEqual(Array.from({ length: count }, (_, index) => `${index}:${text}`));
      expect(turns).toBeLessThan(count);
    } finally {
      await session.close();
    }
  }, 30_000);

  test("yields during replay of a dense window with an expensive consumer", async () => {
    const file = transcriptPath();
    const count = 500;
    const record = JSON.stringify({ type: "assistant", message: { content: "saved reply" } });
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, (record + "\n").repeat(count));

    await withClaudeReplayHistory(file, async (history) => {
      let turns = 0;
      let ticker: NodeJS.Immediate | undefined;
      function tick() {
        turns++;
        ticker = setImmediate(tick);
      }

      let entries = 0;
      try {
        for await (const _entry of history.parentEntries) {
          // Start counting after the read so only yields within the window count.
          ticker ??= setImmediate(tick);
          const deadline = performance.now() + 1;
          while (performance.now() < deadline) {}
          entries++;
        }
      } finally {
        if (ticker) clearImmediate(ticker);
      }
      expect(entries).toBe(count);
      expect(turns).toBeGreaterThanOrEqual(20);
    });
  });

  test("serves unrelated health requests while resuming 32 MiB of ordered history", async () => {
    const startedAt = performance.now();
    mkdirSync(path.dirname(transcriptPath()), { recursive: true });
    const file = await open(transcriptPath(), "w");
    const text = "x".repeat(16 * 1024);
    let bytes = 0;
    let count = 0;
    try {
      while (bytes < 32 * 1024 * 1024) {
        const line =
          JSON.stringify({ type: "assistant", message: { content: `${count}:${text}` } }) + "\n";
        bytes += Buffer.byteLength(line);
        await file.write(line);
        count++;
      }
    } finally {
      await file.close();
    }
    const daemon = await createTestPaseoDaemon();
    let loading = true;
    let answeredDuringLoad = false;
    const health = fetch(`http://127.0.0.1:${daemon.port}/api/health`).then(async (response) => {
      expect(response.status).toBe(200);
      await response.text();
      answeredDuringLoad = loading;
      return undefined;
    });
    let session: AgentSession | undefined;
    try {
      const {
        result: { resumed: loadedSession, historyCount },
        blockingMs,
      } = await measureMainThreadWork("Claude history main-thread work", async () => {
        const resumed = await resume(replyFactory("live after large resume"));
        session = resumed;
        let index = 0;
        for await (const event of resumed.streamHistory()) {
          expect(event).toEqual({
            type: "timeline",
            provider: "claude",
            timestamp: undefined,
            item: { type: "assistant_message", text: `${index}:${text}` },
          });
          index++;
        }
        loading = false;
        await health;
        return { resumed, historyCount: index };
      });
      console.info(
        JSON.stringify({
          bytes,
          count,
          blockingMs,
          answeredDuringLoad,
          elapsedMs: performance.now() - startedAt,
        }),
      );
      expect(historyCount).toBe(count);
      expect(blockingMs).toBeLessThan(50);
      expect(answeredDuringLoad).toBe(true);
      const live = await collectSessionTurnEvents(loadedSession, "follow up");
      expect(
        live
          .filter((event) => event.type === "timeline" && event.item.type === "assistant_message")
          .map((event) => (event.type === "timeline" ? event.item : null)),
      ).toEqual([
        { type: "assistant_message", messageId: "live-reply", text: "live after large resume" },
      ]);
    } finally {
      await session?.close();
      await daemon.close();
    }
  }, 60_000);

  test("rebinds ordered history before returning from rewind and accepts a live turn", async () => {
    const entries = [
      { type: "user", uuid: "u1", message: { content: "first" } },
      { type: "assistant", uuid: "a1", message: { content: "first reply" } },
      { type: "user", uuid: "u2", message: { content: "second" } },
      { type: "assistant", uuid: "a2", message: { content: "second reply" } },
    ];
    mkdirSync(path.dirname(transcriptPath()), { recursive: true });
    writeFileSync(transcriptPath(), entries.map((entry) => JSON.stringify(entry)).join("\n"));
    const forkId = "rebound-history";
    const forkFile = path.join(path.dirname(transcriptPath()), `${forkId}.jsonl`);
    writeFileSync(
      forkFile,
      entries
        .slice(0, 2)
        .map((entry) => JSON.stringify(entry))
        .join("\n"),
    );
    const forks: unknown[] = [];
    const late = {
      type: "assistant",
      uuid: "retired-reply",
      message: { content: "retired query" },
    };
    let pendingRead: ((value: unknown) => void) | undefined;
    let releaseRetirement!: () => void;
    const retirementGate = new Promise<void>((resolve) => {
      releaseRetirement = resolve;
    });
    let retirementStarted!: () => void;
    const retiring = new Promise<void>((resolve) => {
      retirementStarted = resolve;
    });
    let firstQuery = true;
    let retired = false;
    const queryFactory = (() => {
      if (!firstQuery) return replyFactory("live after rebind")({} as never);
      firstQuery = false;
      const messages = [
        { type: "assistant", uuid: "before-rebind", message: { content: "before rebind" } },
        { type: "result", subtype: "success", total_cost_usd: 0 },
      ];
      return {
        async next() {
          const value = messages.shift();
          if (value) return { done: false, value };
          if (retired) return { done: true, value: undefined };
          return new Promise((resolve) => {
            pendingRead = resolve;
          });
        },
        close() {
          retired = true;
          pendingRead?.({ done: false, value: late });
        },
        async return() {
          retirementStarted();
          await retirementGate;
          return { done: true, value: undefined };
        },
        async supportedCommands() {
          return [];
        },
        [Symbol.asyncIterator]() {
          return this;
        },
      };
    }) as ClaudeQueryFactory;
    const session = await resume(queryFactory, {
      async forkSession(sessionId, options) {
        forks.push({ sessionId, ...options });
        return { sessionId: forkId };
      },
    });
    try {
      const original = await Array.fromAsync(session.streamHistory());
      expect(original).toHaveLength(4);
      await collectSessionTurnEvents(session, "before rewind");
      const emitted: AgentStreamEvent[] = [];
      const subscription = session.subscribe((event) => emitted.push(event));
      let rewindDone = false;
      const rewind = (async () => {
        await session.revertConversation!({ messageId: "u2" });
        rewindDone = true;
      })();
      await retiring;
      let historyDone = false;
      const reading = (async () => {
        const history = await Array.fromAsync(session.streamHistory());
        historyDone = true;
        return history;
      })();
      const readingAgain = Array.fromAsync(session.streamHistory());
      await Promise.resolve();
      expect(rewindDone).toBe(false);
      expect(historyDone).toBe(false);
      releaseRetirement();
      await rewind;
      subscription();
      expect(retired).toBe(true);
      expect(
        emitted.filter(
          (event) => event.type === "timeline" && event.item.type === "assistant_message",
        ),
      ).toEqual([
        {
          type: "timeline",
          provider: "claude",
          item: {
            type: "assistant_message",
            text: `Claude switched to a new session: ${SESSION_ID} -> ${forkId}`,
          },
        },
      ]);
      expect(forks).toEqual([
        { sessionId: SESSION_ID, upToMessageId: "a1", transcriptPath: transcriptPath() },
      ]);
      expect(session.id).toBe(forkId);
      const [history, secondRead] = await Promise.all([reading, readingAgain]);
      expect(history).toEqual(original.slice(0, 2));
      expect(secondRead).toEqual([]);
      const live = await collectSessionTurnEvents(session, "continue the fork");
      expect(
        live
          .filter((event) => event.type === "timeline" && event.item.type === "assistant_message")
          .map((event) => (event.type === "timeline" ? event.item : null)),
      ).toEqual([
        { type: "assistant_message", messageId: "live-reply", text: "live after rebind" },
      ]);
    } finally {
      releaseRetirement();
      await session.close();
    }
  });

  test("reports a failed rewind without poisoning readiness when query retirement throws", async () => {
    mkdirSync(path.dirname(transcriptPath()), { recursive: true });
    writeFileSync(
      transcriptPath(),
      [
        { type: "user", uuid: "u1", message: { content: "first" } },
        { type: "assistant", uuid: "a1", message: { content: "reply" } },
        { type: "user", uuid: "u2", message: { content: "second" } },
      ]
        .map((entry) => JSON.stringify(entry))
        .join("\n"),
    );
    let firstQuery = true;
    let finishRead: ((value: unknown) => void) | undefined;
    const queryFactory = ((input) => {
      const query = replyFactory(
        firstQuery ? "before retirement" : "still available",
        firstQuery ? "before-retirement" : "live-reply",
      )(input);
      if (!firstQuery) return query;
      firstQuery = false;
      let reads = 0;
      return {
        ...query,
        async next() {
          if (++reads <= 2) return query.next();
          return new Promise((resolve) => {
            finishRead = resolve;
          });
        },
        close() {
          finishRead?.({ done: true, value: undefined });
          throw new Error("retirement failed");
        },
        [Symbol.asyncIterator]() {
          return this;
        },
      };
    }) as ClaudeQueryFactory;
    const session = await resume(queryFactory, {
      async forkSession() {
        return { sessionId: "failed-rebind" };
      },
    });
    try {
      await Array.fromAsync(session.streamHistory());
      await collectSessionTurnEvents(session, "before rewind");
      await expect(session.revertConversation!({ messageId: "u2" })).rejects.toThrow(
        "retirement failed",
      );
      expect(records).toContainEqual(
        expect.objectContaining({
          level: pino.levels.values.warn,
          msg: "Failed to rebind Claude session",
          sessionId: "failed-rebind",
          err: expect.objectContaining({ message: "retirement failed" }),
        }),
      );
      expect(session.id).toBe(SESSION_ID);
      const live = await collectSessionTurnEvents(session, "after failed rebind");
      expect(
        live
          .filter((event) => event.type === "timeline" && event.item.type === "assistant_message")
          .map((event) => (event.type === "timeline" ? event.item : null)),
      ).toEqual([{ type: "assistant_message", messageId: "live-reply", text: "still available" }]);
    } finally {
      await session.close();
    }
  });

  test.each(["file_path", "files"])(
    "replays %s without probing targets and preserves live existence checks",
    async (field) => {
      const existingPath = path.join(cwd, "existing.txt");
      const missingPath = path.join(cwd, "missing.txt");
      writeFileSync(existingPath, "existing");
      const targets = [existingPath, missingPath];
      const inputs = targets.map((target) => ({
        [field]: field === "files" ? [target] : target,
      }));
      const toolBlocks = inputs.map((input, index) => ({
        type: "tool_use",
        id: `change-${index}`,
        name: "FileChange",
        input,
      }));
      const resultBlocks = toolBlocks.map((block) => ({
        type: "tool_result",
        tool_use_id: block.id,
        content: "done",
      }));
      const transcript = [
        { type: "user", message: { content: "Change files" } },
        { type: "assistant", message: { content: toolBlocks } },
        { type: "user", message: { content: resultBlocks } },
        { type: "assistant", message: { content: "Finished" } },
      ];
      mkdirSync(path.dirname(transcriptPath()), { recursive: true });
      writeFileSync(transcriptPath(), transcript.map((entry) => JSON.stringify(entry)).join("\n"));

      // Observe the real filesystem calls; neither existing nor missing targets are mocked.
      const exists = vi.spyOn(fs, "existsSync");
      const liveMessages = [
        { type: "assistant", message: { content: toolBlocks } },
        { type: "user", message: { content: resultBlocks } },
        { type: "result", subtype: "success", total_cost_usd: 0 },
      ];
      const queryFactory = vi.fn();
      queryFactory.mockReturnValue({
        async next() {
          const value = liveMessages.shift();
          return value ? { done: false, value } : { done: true, value: undefined };
        },
        close() {},
        async return() {
          return { done: true, value: undefined };
        },
        async supportedCommands() {
          return [];
        },
        [Symbol.asyncIterator]() {
          return this;
        },
      });
      const session = await resume(queryFactory);
      try {
        const history: AgentStreamEvent[] = [];
        for await (const event of session.streamHistory()) history.push(event);
        expect(exists.mock.calls.filter(([target]) => targets.includes(String(target)))).toEqual(
          [],
        );
        const running = inputs.map((input, index) => ({
          type: "tool_call",
          callId: `change-${index}`,
          name: "FileChange",
          status: "running",
          error: null,
          detail: { type: "unknown", input, output: null },
        }));
        const completed = inputs.map((input, index) => ({
          type: "tool_call",
          callId: `change-${index}`,
          name: "FileChange",
          status: "completed",
          error: null,
          detail: {
            type: "unknown",
            input,
            output: {
              output: "done",
              files: [{ path: index === 0 ? "existing.txt" : "missing.txt", kind: "update" }],
            },
          },
        }));
        expect(history).toEqual(
          [
            { type: "user_message", text: "Change files" },
            ...running,
            ...completed,
            { type: "assistant_message", text: "Finished" },
          ].map((item) => ({ type: "timeline", provider: "claude", timestamp: undefined, item })),
        );

        exists.mockClear();
        const live = await collectSessionTurnEvents(session, "Change files again");
        expect(exists.mock.calls.filter(([target]) => targets.includes(String(target)))).toEqual([
          [existingPath],
          [missingPath],
        ]);
        const liveCompleted = live.flatMap((event) =>
          event.type === "timeline" &&
          event.item.type === "tool_call" &&
          event.item.status === "completed"
            ? [event.item]
            : [],
        );
        const missing = completed[1];
        expect(liveCompleted).toEqual([
          completed[0],
          {
            ...missing,
            detail: {
              ...missing.detail,
              output: { output: "done", files: [{ path: "missing.txt", kind: "add" }] },
            },
          },
        ]);
      } finally {
        await session.close();
      }
    },
  );

  test.each(["parent", "subagent"])(
    "replays %s Write and Edit calls without probing their targets",
    async (scope) => {
      const filePath = path.join(cwd, "unavailable", "file.txt");
      const content = ["Write", "Edit"].map((name) => ({
        type: "tool_use",
        id: name,
        name,
        input: { file_path: filePath },
      }));
      const entry = { type: "assistant", message: { content } };
      mkdirSync(path.dirname(transcriptPath()), { recursive: true });
      if (scope === "subagent") {
        const directory = path.join(path.dirname(transcriptPath()), SESSION_ID, "subagents");
        mkdirSync(directory, { recursive: true });
        writeFileSync(
          path.join(directory, "agent-child.meta.json"),
          JSON.stringify({ toolUseId: "task" }),
        );
        writeFileSync(
          path.join(directory, "agent-child.jsonl"),
          JSON.stringify({
            ...entry,
            isSidechain: true,
            agentId: "child",
          }),
        );
        writeFileSync(
          transcriptPath(),
          JSON.stringify({
            type: "assistant",
            message: {
              content: [
                {
                  type: "tool_use",
                  id: "task",
                  name: "Task",
                  input: { description: "Change files" },
                },
              ],
            },
          }),
        );
      } else {
        writeFileSync(transcriptPath(), JSON.stringify(entry));
      }

      const exists = vi.spyOn(fs, "existsSync");
      const session = await resume();
      try {
        const items = [];
        for await (const event of session.streamHistory()) {
          if (scope === "parent" && event.type === "timeline") items.push(event.item);
          if (event.type === "provider_subagent" && event.event.type === "timeline") {
            items.push(event.event.item);
          }
        }
        expect(exists.mock.calls.filter(([target]) => target === filePath)).toEqual([]);
        expect(items).toEqual([
          {
            type: "tool_call",
            callId: "Write",
            name: "Write",
            status: "running",
            error: null,
            detail: { type: "write", filePath },
          },
          {
            type: "tool_call",
            callId: "Edit",
            name: "Edit",
            status: "running",
            error: null,
            detail: { type: "edit", filePath },
          },
        ]);
      } finally {
        await session.close();
      }
    },
  );

  test("logs the resolved transcript path and returns empty history when the transcript does not exist", async () => {
    const session = await resume();
    try {
      expect(await Array.fromAsync(session.streamHistory())).toEqual([]);
    } finally {
      await session.close();
    }

    expect(records).toContainEqual(
      expect.objectContaining({
        level: pino.levels.values.info,
        msg: "No Claude transcript to load history from",
        sessionId: SESSION_ID,
        historyPath: transcriptPath(),
      }),
    );
  });

  test("skips a corrupt or truncated JSON line without failing transcript replay", async () => {
    mkdirSync(path.dirname(transcriptPath()), { recursive: true });
    writeFileSync(
      transcriptPath(),
      [
        JSON.stringify({ type: "user", uuid: "u1", message: { content: "before glitch" } }),
        '{"type":"assistant","message":{"content":"truncated',
        JSON.stringify({ type: "assistant", uuid: "a1", message: { content: "after glitch" } }),
      ].join("\n"),
    );

    const session = await resume();
    try {
      const history = await Array.fromAsync(session.streamHistory());
      expect(history).toEqual([
        {
          type: "timeline",
          provider: "claude",
          timestamp: undefined,
          item: { type: "user_message", text: "before glitch", messageId: "u1" },
        },
        {
          type: "timeline",
          provider: "claude",
          timestamp: undefined,
          item: { type: "assistant_message", text: "after glitch", messageId: "a1" },
        },
      ]);
    } finally {
      await session.close();
    }
  });

  test("rejects and logs a warning when the transcript cannot be read", async () => {
    // A directory at the transcript path exists but cannot be read as a file.
    mkdirSync(transcriptPath(), { recursive: true });

    await expect(resume()).rejects.toThrow(/EISDIR/);

    expect(records).toContainEqual(
      expect.objectContaining({
        level: pino.levels.values.warn,
        msg: "Failed to load Claude history from transcript",
        sessionId: SESSION_ID,
        historyPath: transcriptPath(),
        err: expect.objectContaining({ message: expect.stringContaining("EISDIR") }),
      }),
    );
  });

  test("leaves agent unregistered with no paseo.db row on unreadable transcript, then imports full history on retry", async () => {
    const database = openTestTimelineDatabase();
    const timeline = createStoredAgentTimeline(database);
    const client = new ClaudeAgentClient({
      logger: pino({ level: "info" }, { write: (line: string) => records.push(JSON.parse(line)) }),
      queryFactory: () => {
        throw new Error("history load must not start a query");
      },
      resolveBinary: async () => process.execPath,
      resolveVersion: async () => "2.1.220",
    });
    const manager = new AgentManager({
      clients: { claude: client },
      logger: pino({ level: "silent" }),
      timeline,
    });

    // Make the transcript path unreadable (directory -> EISDIR on all platforms).
    mkdirSync(transcriptPath(), { recursive: true });
    const agentId = "00000000-0000-4000-8000-000000000001";
    const handle = { provider: "claude" as const, sessionId: SESSION_ID };

    try {
      await expect(manager.resumeAgentFromPersistence(handle, { cwd }, agentId)).rejects.toThrow(
        /EISDIR/,
      );

      expect(manager.getAgent(agentId)).toBeNull();
      expect(await manager.hasStoredHistory(agentId)).toBe(false);
      expect(
        database.read((sql) =>
          sql.all("SELECT agent_id FROM timeline_scopes WHERE agent_id = ?", agentId),
        ),
      ).toEqual([]);

      // Restore a readable transcript and retry: full history must now import cleanly.
      rmSync(transcriptPath(), { recursive: true, force: true });
      writeFileSync(
        transcriptPath(),
        [
          JSON.stringify({ type: "user", uuid: "u1", message: { content: "hello" } }),
          JSON.stringify({ type: "assistant", uuid: "a1", message: { content: "world" } }),
        ].join("\n"),
      );

      await manager.resumeAgentFromPersistence(handle, { cwd }, agentId);
      expect(await manager.hasStoredHistory(agentId)).toBe(true);
      const items = await manager.getTimeline(agentId);
      expect(items).toEqual([
        { type: "user_message", text: "hello", messageId: "u1" },
        { type: "assistant_message", text: "world", messageId: "a1" },
      ]);
    } finally {
      await manager.closeAgent(agentId).catch(() => undefined);
    }
  });

  // chmod does not remove read access on Windows, or for root.
  test.skipIf(process.platform === "win32" || process.getuid?.() === 0)(
    "propagates EACCES on unreadable transcript without latching empty history, then succeeds on retry",
    async () => {
      const database = openTestTimelineDatabase();
      const timeline = createStoredAgentTimeline(database);
      const client = new ClaudeAgentClient({
        logger: pino(
          { level: "info" },
          { write: (line: string) => records.push(JSON.parse(line)) },
        ),
        queryFactory: () => {
          throw new Error("history load must not start a query");
        },
        resolveBinary: async () => process.execPath,
        resolveVersion: async () => "2.1.220",
      });
      const manager = new AgentManager({
        clients: { claude: client },
        logger: pino({ level: "silent" }),
        timeline,
      });

      mkdirSync(path.dirname(transcriptPath()), { recursive: true });
      writeFileSync(
        transcriptPath(),
        [
          JSON.stringify({ type: "user", uuid: "u1", message: { content: "secret prompt" } }),
          JSON.stringify({ type: "assistant", uuid: "a1", message: { content: "secret reply" } }),
        ].join("\n"),
      );
      chmodSync(transcriptPath(), 0o000);

      const agentId = "00000000-0000-4000-8000-000000000002";
      const handle = { provider: "claude" as const, sessionId: SESSION_ID };

      try {
        await expect(manager.resumeAgentFromPersistence(handle, { cwd }, agentId)).rejects.toThrow(
          /EACCES/,
        );

        expect(manager.getAgent(agentId)).toBeNull();
        expect(await manager.hasStoredHistory(agentId)).toBe(false);

        chmodSync(transcriptPath(), 0o600);

        await manager.resumeAgentFromPersistence(handle, { cwd }, agentId);
        expect(await manager.hasStoredHistory(agentId)).toBe(true);
        const items = await manager.getTimeline(agentId);
        expect(items).toEqual([
          { type: "user_message", text: "secret prompt", messageId: "u1" },
          { type: "assistant_message", text: "secret reply", messageId: "a1" },
        ]);
      } finally {
        chmodSync(transcriptPath(), 0o600);
        await manager.closeAgent(agentId).catch(() => undefined);
      }
    },
  );

  test("rejects waiting readers and resets history readiness when rebind transcript load fails, then succeeds on retry", async () => {
    const entries = [
      { type: "user", uuid: "u1", message: { content: "first" } },
      { type: "assistant", uuid: "a1", message: { content: "first reply" } },
      { type: "user", uuid: "u2", message: { content: "second" } },
    ];
    mkdirSync(path.dirname(transcriptPath()), { recursive: true });
    writeFileSync(transcriptPath(), entries.map((entry) => JSON.stringify(entry)).join("\n"));

    const forkId = "retryable-fork";
    const forkFile = path.join(path.dirname(transcriptPath()), `${forkId}.jsonl`);
    // Make the forked transcript unreadable on the initial rebind read.
    mkdirSync(forkFile, { recursive: true });

    let releaseRetirement!: () => void;
    const retirementGate = new Promise<void>((resolve) => {
      releaseRetirement = resolve;
    });
    let retirementStarted!: () => void;
    const retiring = new Promise<void>((resolve) => {
      retirementStarted = resolve;
    });
    let pendingRead: ((value: unknown) => void) | undefined;
    let firstQuery = true;
    const queryFactory = ((input) => {
      if (!firstQuery) return replyFactory("live reply")(input);
      firstQuery = false;
      const messages = [
        { type: "assistant", uuid: "before-rebind", message: { content: "before rebind" } },
        { type: "result", subtype: "success", total_cost_usd: 0 },
      ];
      return {
        async next() {
          const value = messages.shift();
          if (value) return { done: false, value };
          return new Promise((resolve) => {
            pendingRead = resolve;
          });
        },
        close() {
          pendingRead?.({ done: true, value: undefined });
        },
        async return() {
          retirementStarted();
          await retirementGate;
          return { done: true, value: undefined };
        },
        async supportedCommands() {
          return [];
        },
        [Symbol.asyncIterator]() {
          return this;
        },
      };
    }) as ClaudeQueryFactory;

    const session = await resume(queryFactory, {
      async forkSession() {
        return { sessionId: forkId };
      },
    });
    try {
      await Array.fromAsync(session.streamHistory());
      await collectSessionTurnEvents(session, "before rewind");

      const rewind = session.revertConversation!({ messageId: "u2" });
      await retiring;
      // Attach a reader while rebind is in flight; it must receive the EISDIR error, not [].
      const waitingRead = Array.fromAsync(session.streamHistory());
      releaseRetirement();
      await rewind;
      await expect(waitingRead).rejects.toThrow(/EISDIR/);

      // A subsequent read while still unreadable also rejects (no empty latching).
      await expect(Array.fromAsync(session.streamHistory())).rejects.toThrow(/EISDIR/);

      // Restoring the transcript lets a retry on the same session load full forked history.
      rmSync(forkFile, { recursive: true, force: true });
      writeFileSync(
        forkFile,
        entries
          .slice(0, 2)
          .map((entry) => JSON.stringify(entry))
          .join("\n"),
      );

      const retried = await Array.fromAsync(session.streamHistory());
      expect(retried).toEqual([
        {
          type: "timeline",
          provider: "claude",
          timestamp: undefined,
          item: { type: "user_message", text: "first", messageId: "u1" },
        },
        {
          type: "timeline",
          provider: "claude",
          timestamp: undefined,
          item: { type: "assistant_message", text: "first reply", messageId: "a1" },
        },
      ]);
    } finally {
      releaseRetirement();
      await session.close();
    }
  });

  test("replays a message steered into a running turn as the user's message", async () => {
    const queued = (commandMode: string, prompt: unknown, sourceUuid?: string) => ({
      type: "attachment",
      uuid: `attachment-${commandMode}`,
      parentUuid: "a1",
      attachment: {
        type: "queued_command",
        commandMode,
        prompt,
        ...(sourceUuid ? { source_uuid: sourceUuid } : {}),
      },
    });
    const entries = [
      { type: "user", uuid: "u1", parentUuid: null, message: { content: "first" } },
      { type: "assistant", uuid: "a1", parentUuid: "u1", message: { content: "working" } },
      queued("prompt", [{ type: "text", text: "steered while working" }], "steered-1"),
      queued("task-notification", "<task-notification><task-id>t1</task-id></task-notification>"),
      { type: "assistant", uuid: "a2", parentUuid: "a1", message: { content: "answer" } },
    ];
    mkdirSync(path.dirname(transcriptPath()), { recursive: true });
    writeFileSync(transcriptPath(), entries.map((entry) => JSON.stringify(entry)).join("\n"));

    const session = await resume();
    try {
      const users = [];
      for await (const event of session.streamHistory()) {
        if (event.type === "timeline" && event.item.type === "user_message") users.push(event.item);
      }
      expect(users).toEqual([
        { type: "user_message", text: "first", messageId: "u1" },
        { type: "user_message", text: "steered while working", messageId: "steered-1" },
      ]);
    } finally {
      await session.close();
    }
  });

  test("replays a WebSearch result with the hits from its persisted Output", async () => {
    const query = "react native onLayout nativeEvent";
    const entries = [
      { type: "user", uuid: "u1", parentUuid: null, message: { content: "search" } },
      {
        type: "assistant",
        uuid: "a1",
        parentUuid: "u1",
        message: {
          content: [{ type: "tool_use", id: "srvtoolu_web", name: "WebSearch", input: { query } }],
        },
      },
      {
        type: "user",
        uuid: "u2",
        parentUuid: "a1",
        message: {
          content: [
            {
              type: "tool_result",
              tool_use_id: "srvtoolu_web",
              content: `Web search results for query: "${query}"\n\nLinks: [{"title":"From the text","url":"https://example.com/text"}]`,
            },
          ],
        },
        toolUseResult: {
          query,
          results: [
            {
              tool_use_id: "srvtoolu_01",
              content: [{ title: "From the Output", url: "https://example.com/output" }],
            },
          ],
          durationSeconds: 3.1,
        },
      },
    ];
    mkdirSync(path.dirname(transcriptPath()), { recursive: true });
    writeFileSync(transcriptPath(), entries.map((entry) => JSON.stringify(entry)).join("\n"));

    const session = await resume();
    try {
      const details = [];
      for await (const event of session.streamHistory()) {
        if (event.type === "timeline" && event.item.type === "tool_call") {
          details.push(event.item.detail);
        }
      }
      expect(details.at(-1)).toEqual({
        type: "search",
        query,
        toolName: "web_search",
        webResults: [{ title: "From the Output", url: "https://example.com/output" }],
        durationSeconds: 3.1,
      });
    } finally {
      await session.close();
    }
  });

  test("loads readable history when the temporary directory is unavailable", async () => {
    const file = transcriptPath();
    const entry = { type: "assistant", message: { content: [{ type: "text", text: "saved" }] } };
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, JSON.stringify(entry));
    const unavailable = path.join(tempRoot, "unavailable-tmp");
    for (const variable of ["TMPDIR", "TEMP", "TMP"]) vi.stubEnv(variable, unavailable);
    await withClaudeReplayHistory(file, async (history) => {
      expect(await Array.fromAsync(history.parentEntries)).toEqual([entry]);
    });
  });

  test.each(["parent", "child", "workflow"])(
    "preserves indexed %s history when its transcript disappears between passes",
    async (target) => {
      const parent = transcriptPath();
      const sessionDirectory = parent.slice(0, -".jsonl".length);
      const child = path.join(sessionDirectory, "subagents", "agent-child.jsonl");
      const workflow = path.join(
        sessionDirectory,
        "subagents",
        "workflows",
        "wf_test",
        "agent-child.jsonl",
      );
      const parentEntry = {
        type: "assistant",
        message: { content: [{ type: "text", text: "parent" }] },
      };
      const childEntry = { ...parentEntry, isSidechain: true, agentId: "child" };
      mkdirSync(path.dirname(workflow), { recursive: true });
      writeFileSync(parent, JSON.stringify(parentEntry));
      writeFileSync(child, JSON.stringify(childEntry));
      writeFileSync(workflow, JSON.stringify(childEntry));
      await withClaudeReplayHistory(parent, async (history) => {
        rmSync({ parent, child, workflow }[target]);
        // Ownership facts and visible payloads are separate passes over the same source.
        for (let pass = 0; pass < 2; pass++) {
          expect(await Array.fromAsync(history.parentEntries)).toEqual([parentEntry]);
          expect(history.subagents).toHaveLength(1);
          expect(await Array.fromAsync(history.subagents[0]!.entries)).toEqual([childEntry]);
          expect(await Array.fromAsync(history.workflowEntriesByRunId.get("wf_test")!)).toEqual([
            childEntry,
          ]);
        }
      });
    },
  );

  test.each(["return", "throw"])(
    "replays oversized records and closes every source after callback %s",
    async (exit) => {
      const parent = transcriptPath();
      const directory = path.join(parent.slice(0, -".jsonl".length), "subagents");
      const child = path.join(directory, "agent-child.jsonl");
      const workflow = path.join(directory, "workflows", "wf_test", "agent-child.jsonl");
      const notification = {
        type: "system",
        subtype: "task_notification",
        task_id: "task-id",
        status: "completed",
      };
      const result = {
        type: "user",
        message: {
          content: [
            { type: "tool_result", tool_use_id: "tool-id", content: "é".repeat(600 * 1024) },
          ],
        },
      };
      const parentRecords = [notification, result, notification];
      const childRecords = parentRecords.map((entry) => ({
        ...entry,
        isSidechain: true,
        agentId: "child",
      }));
      mkdirSync(path.dirname(workflow), { recursive: true });
      writeFileSync(parent, parentRecords.map((entry) => JSON.stringify(entry)).join("\n"));
      writeFileSync(child, childRecords.map((entry) => JSON.stringify(entry)).join("\n"));
      writeFileSync(workflow, childRecords.map((entry) => JSON.stringify(entry)).join("\n"));

      const sources: AsyncIterable<unknown>[] = [];
      const failure = new Error("consumer failed");
      const replay = withClaudeReplayHistory(parent, async (history) => {
        const parentEntries = await Array.fromAsync(history.parentEntries);
        const firstId = expect.stringMatching(/^task_notification_.*_1$/);
        const secondId = expect.stringMatching(/^task_notification_.*_2$/);
        expect(parentEntries).toEqual([
          { ...notification, notificationId: firstId },
          result,
          { ...notification, notificationId: secondId },
        ]);
        const [first, , last] = parentEntries;
        const childEntries = history.subagents[0]!.entries;
        const workflowEntries = history.workflowEntriesByRunId.get("wf_test")!;
        sources.push(history.parentEntries, childEntries, workflowEntries);
        const expectedChildEntries = [
          { ...childRecords[0], notificationId: first!.notificationId },
          childRecords[1],
          { ...childRecords[2], notificationId: last!.notificationId },
        ];
        expect(await Array.fromAsync(childEntries)).toEqual(expectedChildEntries);
        expect(await Array.fromAsync(workflowEntries)).toEqual(expectedChildEntries);
        expect(await Array.fromAsync(history.parentEntries)).toEqual(parentEntries);
        if (exit === "throw") throw failure;
      });
      if (exit === "throw") await expect(replay).rejects.toBe(failure);
      else await replay;

      // Reading again probes whether replay released each descriptor when the callback ended.
      for (const source of sources) {
        await expect(source[Symbol.asyncIterator]().next()).rejects.toMatchObject({
          code: "EBADF",
        });
      }
    },
  );

  // chmod does not remove read access on Windows, or for root.
  test.skipIf(process.platform === "win32" || process.getuid?.() === 0)(
    "rejects and logs a warning with the error when Claude's project folders cannot be listed",
    async () => {
      // The transcript is not under cwd's folder, so the lookup lists the other project folders.
      mkdirSync(path.join(configDir, "projects"), { recursive: true });
      chmodSync(path.join(configDir, "projects"), 0o000);

      try {
        await expect(resume()).rejects.toThrow(/EACCES/);
      } finally {
        chmodSync(path.join(configDir, "projects"), 0o755);
      }

      expect(records).toContainEqual(
        expect.objectContaining({
          level: pino.levels.values.warn,
          msg: "Failed to load Claude history from transcript",
          sessionId: SESSION_ID,
          err: expect.objectContaining({ message: expect.stringContaining("EACCES") }),
        }),
      );
    },
  );
});

describe("bounded history readers", () => {
  test("admits by bytes in order and releases an oversized load only once", async () => {
    const { HistoryLoadBudget } = await import("../../history-load.js");
    const budget = new HistoryLoadBudget(10);
    const releaseFirst = await budget.acquire(8);
    const started: string[] = [];
    const large = budget.acquire(100).then((release) => {
      started.push("large");
      return release;
    });
    const small = budget.acquire(2).then((release) => {
      started.push("small");
      return release;
    });
    await Promise.resolve();
    expect(started).toEqual([]);
    releaseFirst();
    const releaseLarge = await large;
    expect(started).toEqual(["large"]);
    releaseLarge();
    releaseLarge();
    const releaseSmall = await small;
    expect(started).toEqual(["large", "small"]);
    releaseSmall();
    (await budget.acquire(10))();
  });

  test("decodes UTF-8 and CRLF across chunks without losing the final Claude record", async () => {
    const { readHistoryLines } = await import("../../history-load.js");
    const root = mkdtempSync(path.join(os.tmpdir(), "history-lines-"));
    const file = path.join(root, "input.jsonl");
    const first = JSON.stringify({ text: "x".repeat(65_525) + "🙂" });
    const second = JSON.stringify({ text: "final" });
    writeFileSync(file, first + "\r\n" + second);
    try {
      const handle = await open(file, "r");
      try {
        const lines = [];
        for await (const line of readHistoryLines(handle, true)) lines.push(line);
        expect(lines.map((line) => JSON.parse(line.text))).toEqual([
          JSON.parse(first),
          JSON.parse(second),
        ]);
        expect(lines[1].offset).toBe(Buffer.byteLength(first + "\r\n"));
      } finally {
        await handle.close();
      }
      const strict = await open(file, "r");
      try {
        await expect(
          (async () => {
            for await (const line of readHistoryLines(strict)) void line;
          })(),
        ).rejects.toThrow("Incomplete timeline journal");
      } finally {
        await strict.close();
      }
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});

test("an aborted history read rejects once and leaves no uncaught stream error (FU-694)", async () => {
  const { readHistoryLines } = await import("../../history-load.js");
  const root = mkdtempSync(path.join(os.tmpdir(), "history-abort-"));
  const file = path.join(root, "input.jsonl");
  writeFileSync(file, '{"a":1}\n'.repeat(200_000));
  const uncaught: unknown[] = [];
  const onUncaught = (error: unknown) => uncaught.push(error);
  process.on("uncaughtException", onUncaught);
  try {
    for (const when of ["before", "during"] as const) {
      const controller = new AbortController();
      if (when === "before") controller.abort();
      const handle = await open(file, "r");
      try {
        await expect(
          (async () => {
            for await (const line of readHistoryLines(handle, false, controller.signal)) {
              void line;
              controller.abort();
            }
          })(),
        ).rejects.toMatchObject({ name: "AbortError" });
      } finally {
        await handle.close();
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(uncaught).toEqual([]);
  } finally {
    process.off("uncaughtException", onUncaught);
    rmSync(root, { recursive: true, force: true });
  }
});

test("shared replay data survives one consumer cancel and releases the last lease", async () => {
  const { CoalescedHistoryLoads } = await import("../../history-load.js");
  const loads = new CoalescedHistoryLoads<{ text: string }>();
  let finish!: (value: { value: { text: string }; release: () => void }) => void;
  let calls = 0,
    releases = 0;
  const start = (_signal: AbortSignal) => {
    calls++;
    return new Promise<{ value: { text: string }; release: () => void }>((resolve) => {
      finish = resolve;
    });
  };
  const first = new AbortController(),
    second = new AbortController();
  const canceled = loads.acquire("same", first.signal, start);
  const kept = loads.acquire("same", second.signal, start);
  await Promise.resolve();
  first.abort(new Error("closed consumer"));
  await expect(canceled).rejects.toThrow("closed consumer");
  finish({
    value: { text: "complete" },
    release: () => {
      releases++;
    },
  });
  const lease = await kept;
  expect(lease.value).toEqual({ text: "complete" });
  expect(calls).toBe(1);
  expect(releases).toBe(0);
  lease.release();
  lease.release();
  expect(releases).toBe(1);
  const next = loads.acquire("same", new AbortController().signal, start);
  await Promise.resolve();
  finish({
    value: { text: "new" },
    release: () => {
      releases++;
    },
  });
  const nextLease = await next;
  expect(nextLease.value.text).toBe("new");
  expect(calls).toBe(2);
  nextLease.release();
  expect(releases).toBe(2);
});

test("a canceled queued load does not reserve capacity", async () => {
  const { HistoryLoadBudget } = await import("../../history-load.js");
  const budget = new HistoryLoadBudget(10);
  const release = await budget.acquire(10);
  const controller = new AbortController();
  const canceled = budget.acquire(10, controller.signal);
  controller.abort(new Error("closed load"));
  await expect(canceled).rejects.toThrow("closed load");
  release();
  (await budget.acquire(10))();
});

test("Mac memory admission uses page counts and refuses unknown capacity", async () => {
  const { parseMacMemory } = await import("../../../test-utils/mac-memory.js");
  const input =
    "Mach Virtual Memory Statistics: (page size of 16384 bytes)\nPages free: 100.\nPages inactive: 200.\nPages speculative: 999999.\nSystem-wide memory free percentage: 99%";
  expect(parseMacMemory(input).availableBytes).toBe(300 * 16384);
  expect(parseMacMemory(input.replace("16384", "4096")).availableBytes).toBe(300 * 4096);
  expect(() => parseMacMemory("System-wide memory free percentage: 99%")).toThrow(
    "Cannot read available Mac memory",
  );
});
