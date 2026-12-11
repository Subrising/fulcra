import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { selectReferenceProjectedTimelinePage } from "./test-utils/timeline-page-reference.js";
import type { AgentTimelineItem } from "./agent-sdk-types.js";
import { InMemoryAgentTimelineStore } from "./agent-timeline-store.js";
import { formatSystemNotificationPrompt, projectAgentMessages } from "./agent-messages/index.js";
import { FileAgentTimelineStore } from "./file-agent-timeline-store.js";
import {
  mkdtempSync,
  rmSync,
  appendFileSync,
  existsSync,
  readdirSync,
  readFileSync,
  renameSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { z } from "zod";
import type { FileAgentTimelineStep } from "./file-agent-timeline-store.js";
import { TimelineIndexBuilder, getTimelineFileHistory } from "./timeline-turn-index.js";

describe("durable native timeline", () => {
  it("reads existing journals without creating missing history or hiding corruption", async () => {
    const dir = mkdtempSync(join(tmpdir(), "paseo-timeline-existing-"));
    try {
      const store = new FileAgentTimelineStore(dir);
      expect(await store.fetchExistingCommitted("missing")).toBeNull();
      expect(readdirSync(dir)).toEqual([]);
      await store.appendCommitted("agent", { type: "assistant_message", text: "persisted" });
      const page = await store.fetchCommitted("agent");
      const reopened = new FileAgentTimelineStore(dir);
      expect(await reopened.fetchExistingCommitted("agent")).toEqual(page);
      const file = readdirSync(dir).find((name) => name.endsWith(".jsonl"))!;
      writeFileSync(join(dir, file), "corrupt journal\n");
      await expect(
        new FileAgentTimelineStore(dir).fetchExistingCommitted("agent"),
      ).rejects.toThrow();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("orders concurrent writes, snapshots queued inputs and fences delete", async () => {
    const dir = mkdtempSync(join(tmpdir(), "paseo-timeline-queue-"));
    try {
      const store = new FileAgentTimelineStore(dir);
      const item = { type: "assistant_message" as const, text: "original", messageId: "one" };
      const first = store.appendCommitted("agent", item);
      item.text = "mutated";
      const writes = Array.from({ length: 20 }, (_, i) =>
        store.appendCommitted("agent", {
          type: "assistant_message",
          text: String(i),
          messageId: String(i),
        }),
      );
      expect((await Promise.all([first, ...writes])).map((row) => row.seq)).toEqual(
        Array.from({ length: 21 }, (_, i) => i + 1),
      );
      const reopened = new FileAgentTimelineStore(dir);
      expect((await reopened.getCommittedRows("agent"))[0].item).toMatchObject({
        text: "original",
      });
      const old = await store.fetchCommitted("agent");
      const beforeDelete = store.appendCommitted("agent", {
        type: "assistant_message",
        text: "discarded",
      });
      const deletion = store.deleteAgent("agent");
      const afterDelete = store.appendCommitted("agent", {
        type: "user_message",
        text: "new",
        clientMessageId: "new-id",
      });
      await Promise.all([beforeDelete, deletion, afterDelete]);
      const current = await new FileAgentTimelineStore(dir).fetchCommitted("agent");
      expect(current.epoch).not.toBe(old.epoch);
      expect(current.rows).toHaveLength(1);
      expect(current.rows[0]).toMatchObject({ seq: 1, item: { clientMessageId: "new-id" } });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("retains committed identity after the writer process is killed without cleanup", async () => {
    const dir = mkdtempSync(join(tmpdir(), "paseo-timeline-crash-"));
    try {
      const source = new URL("./file-agent-timeline-store.ts", import.meta.url).href;
      const child = spawnSync(process.execPath, [
        "--import",
        "tsx",
        "--input-type=module",
        "-e",
        `
        import {FileAgentTimelineStore} from ${JSON.stringify(source)};
        const store=new FileAgentTimelineStore(${JSON.stringify(dir)});
        await store.appendCommitted('saved',{type:'user_message',text:'retained',clientMessageId:'original'});
        process.kill(process.pid,'SIGKILL');
      `,
      ]);
      // The child's last statement is the self-kill, so anything other than a normal exit
      // proves it died before it could unwind. Windows has no signals: Node maps SIGKILL to
      // TerminateProcess, so the parent sees a null signal and a non-zero status instead.
      // The exit code TerminateProcess supplies is not part of any contract, so only its
      // non-zero-ness is asserted.
      if (process.platform === "win32") {
        expect(child.signal).toBeNull();
        expect(child.status).not.toBe(0);
      } else {
        expect(child.signal).toBe("SIGKILL");
      }
      const reopened = new FileAgentTimelineStore(dir);
      expect(await reopened.getCommittedRows("saved")).toMatchObject([
        { seq: 1, item: { clientMessageId: "original" } },
      ]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
  it("retains the cursor, client identity, provider enrichment and streamed output on reopen", async () => {
    const dir = mkdtempSync(join(tmpdir(), "paseo-timeline-"));
    try {
      const store = new FileAgentTimelineStore(dir);
      const first = await store.fetchCommitted("agent");
      const row = await store.appendCommitted(
        "agent",
        {
          type: "user_message",
          text: "same text",
          clientMessageId: "orca-control:first",
        },
        { turnId: "turn-1" },
      );
      await store.updateCommittedRow("agent", { ...row, providerMessageId: "provider-1" });
      await store.appendCommitted(
        "agent",
        { type: "assistant_message", text: "hello", messageId: "answer" },
        { turnId: "turn-1" },
      );
      await store.appendCommitted(
        "agent",
        { type: "assistant_message", text: " world", messageId: "answer" },
        { turnId: "turn-1" },
      );
      const reopened = new FileAgentTimelineStore(dir);
      const page = await reopened.fetchCommitted("agent", {
        direction: "after",
        cursor: { epoch: first.epoch, seq: 0 },
      });
      expect(page).toMatchObject({ epoch: first.epoch, reset: false, window: { maxSeq: 3 } });
      expect(page.rows[0]).toMatchObject({
        item: { clientMessageId: "orca-control:first" },
        providerMessageId: "provider-1",
        turnId: "turn-1",
      });
      expect(page.rows[1].item).toMatchObject({ text: "hello world" });
      expect(await reopened.getCommittedRows("agent")).toHaveLength(3);
      // file-agent-timeline-store opens journals with 0o600 inside a 0o700 directory. Those
      // are POSIX mode bits, and Windows does not implement them: Node honours only the
      // read-only bit there and stat reports 0o666, so asserting 0o600 would be asserting
      // something the platform never promised. On Windows the journal takes the ACL it
      // inherits from its parent directory — this does not check that, and nothing here
      // should be read as an owner-only guarantee on Windows.
      const journal = statSync(join(dir, readdirSync(dir)[0]));
      expect(journal.isFile()).toBe(true);
      if (process.platform !== "win32") {
        expect(journal.mode & 0o777).toBe(0o600);
      }
      await reopened.deleteAgent("agent");
      expect(
        (await reopened.fetchCommitted("agent", { cursor: { epoch: first.epoch, seq: 3 } }))
          .staleCursor,
      ).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("refuses torn journals and external appends without deleting evidence", async () => {
    const dir = mkdtempSync(join(tmpdir(), "paseo-timeline-"));
    try {
      const store = new FileAgentTimelineStore(dir);
      await store.appendCommitted("agent", { type: "assistant_message", text: "saved" });
      const file = join(dir, readdirSync(dir)[0]);
      appendFileSync(file, '{"rows":');
      const before = readFileSync(file);
      await expect(
        store.appendCommitted("agent", { type: "assistant_message", text: "must not append" }),
      ).rejects.toThrow();
      await expect(new FileAgentTimelineStore(dir).fetchCommitted("agent")).rejects.toThrow();
      expect(readFileSync(file)).toEqual(before);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("InMemoryAgentTimelineStore", () => {
<<<<<<< HEAD
  it("finds a submitted finish notice and an agent message by their message id (FU-657)", () => {
    const store = new InMemoryAgentTimelineStore();
    store.initialize("agent", { epoch: "current" });
    const [notice] = projectAgentMessages({
      type: "user_message",
      text: formatSystemNotificationPrompt("Worker finished"),
      clientMessageId: "paseo-notify:one",
    });
    expect(notice).toMatchObject({ type: "tool_call", name: "heartbeat" });
    store.append("agent", notice!, { turnId: "notice-turn" });
    store.append(
      "agent",
      {
        type: "tool_call",
        callId: "paseo-agent-message:send-one",
        name: "agent_message",
        status: "completed",
        error: null,
        detail: { type: "plain_text", text: "report", icon: "bot" },
      },
      { turnId: "send-turn" },
    );
    expect(store.getSubmittedUserMessage("agent", "paseo-notify:one")?.turnId).toBe("notice-turn");
    expect(store.getSubmittedUserMessage("agent", "send-one")?.turnId).toBe("send-turn");
    expect(store.getSubmittedUserMessage("agent", "other")).toBeNull();
=======
  it("keeps a streaming assistant message whole when a steering prompt is recorded mid-stream", () => {
    const store = new InMemoryAgentTimelineStore();
    store.initialize("agent-1");
    store.append("agent-1", {
      type: "assistant_message",
      text: "with the uncommit",
      messageId: "msg-1",
    });
    store.append("agent-1", { type: "user_message", text: "keep going" });
    store.append("agent-1", {
      type: "assistant_message",
      text: "ted changes.",
      messageId: "msg-1",
    });

    expect(store.getItems("agent-1")).toEqual([
      { type: "assistant_message", text: "with the uncommitted changes.", messageId: "msg-1" },
      { type: "user_message", text: "keep going" },
    ]);
  });

  it("keeps text written after a tool call below it when both share a message id", () => {
    const store = new InMemoryAgentTimelineStore();
    store.initialize("agent-1");
    store.append("agent-1", { type: "assistant_message", text: "Let me check.", messageId: "m1" });
    store.append("agent-1", {
      type: "tool_call",
      callId: "c1",
      name: "shell",
      status: "completed",
      detail: { type: "unknown", input: null, output: null },
      error: null,
    });
    store.append("agent-1", { type: "assistant_message", text: "Found it.", messageId: "m1" });

    expect(store.getItems("agent-1").map((item) => item.type)).toEqual([
      "assistant_message",
      "tool_call",
      "assistant_message",
    ]);
  });

  it("keeps chunks without a message id apart when a user message is recorded between them", () => {
    const store = new InMemoryAgentTimelineStore();
    store.initialize("agent-1");
    store.append("agent-1", { type: "assistant_message", text: "First." });
    store.append("agent-1", { type: "user_message", text: "keep going" });
    store.append("agent-1", { type: "assistant_message", text: "Second." });

    expect(store.getItems("agent-1")).toEqual([
      { type: "assistant_message", text: "First." },
      { type: "user_message", text: "keep going" },
      { type: "assistant_message", text: "Second." },
    ]);
>>>>>>> refs/remotes/upstream/tags/v0.18.2
  });

  it("resets stale forward cursors to complete available turns", () => {
    const store = new InMemoryAgentTimelineStore();
    store.initialize("agent", { epoch: "current" });
    for (let index = 0; index < 60; index++)
      store.append(
        "agent",
        {
          type: "tool_call",
          callId: `call-${index}`,
          name: "shell",
          status: "completed",
          error: null,
          detail: { type: "unknown", input: null, output: null },
        },
        { turnId: "run" },
      );
    const page = store.fetch("agent", {
      direction: "after",
      cursor: { epoch: "old", seq: 10 },
      limit: 40,
      wholeTurns: true,
    });
    expect(page.rows).toHaveLength(60);
    expect(page).toMatchObject({
      reset: true,
      staleCursor: true,
      startSeq: 1,
      endSeq: 60,
      hasOlder: false,
      hasNewer: false,
    });
  });

  it("clamps an overshooting before cursor into the bounded tail window", () => {
    const store = new InMemoryAgentTimelineStore();
    store.initialize("agent-1", {
      epoch: "epoch-1",
      nextSeq: 8,
      rows: [
        {
          seq: 5,
          timestamp: "2026-01-01T00:00:00.000Z",
          item: { type: "assistant_message", text: "five", messageId: "five" },
        },
        {
          seq: 6,
          timestamp: "2026-01-01T00:00:01.000Z",
          item: { type: "assistant_message", text: "six", messageId: "six" },
        },
        {
          seq: 7,
          timestamp: "2026-01-01T00:00:02.000Z",
          item: { type: "assistant_message", text: "seven", messageId: "seven" },
        },
      ],
    });

    const result = store.fetch("agent-1", {
      direction: "before",
      cursor: { epoch: "epoch-1", seq: 100 },
      limit: 2,
    });

    expect(result).toMatchObject({
      epoch: "epoch-1",
      direction: "before",
      reset: false,
      staleCursor: false,
      gap: false,
      window: { minSeq: 5, maxSeq: 7, nextSeq: 8 },
      hasOlder: true,
      hasNewer: false,
      rows: [
        {
          seq: 6,
          timestamp: "2026-01-01T00:00:01.000Z",
          item: { type: "assistant_message", text: "six", messageId: "six" },
        },
        {
          seq: 7,
          timestamp: "2026-01-01T00:00:02.000Z",
          item: { type: "assistant_message", text: "seven", messageId: "seven" },
        },
      ],
    });
  });

  it("returns a bounded reset window when an after cursor is behind retained history", () => {
    const store = new InMemoryAgentTimelineStore();
    store.initialize("agent-1", {
      epoch: "epoch-1",
      nextSeq: 8,
      rows: [
        {
          seq: 5,
          timestamp: "2026-01-01T00:00:00.000Z",
          item: { type: "assistant_message", text: "five", messageId: "five" },
        },
        {
          seq: 6,
          timestamp: "2026-01-01T00:00:01.000Z",
          item: { type: "assistant_message", text: "six", messageId: "six" },
        },
        {
          seq: 7,
          timestamp: "2026-01-01T00:00:02.000Z",
          item: { type: "assistant_message", text: "seven", messageId: "seven" },
        },
      ],
    });

    const result = store.fetch("agent-1", {
      direction: "after",
      cursor: { epoch: "epoch-1", seq: 1 },
      limit: 1,
    });

    expect(result).toMatchObject({
      epoch: "epoch-1",
      direction: "after",
      reset: true,
      staleCursor: false,
      gap: true,
      window: { minSeq: 5, maxSeq: 7, nextSeq: 8 },
      hasOlder: true,
      hasNewer: false,
      rows: [
        {
          seq: 7,
          timestamp: "2026-01-01T00:00:02.000Z",
          item: { type: "assistant_message", text: "seven", messageId: "seven" },
        },
      ],
    });
  });
});

describe("projected timeline retention", () => {
  it("retains one full tool state while streaming every source update", () => {
    const store = new InMemoryAgentTimelineStore();
    store.initialize("agent");
    for (let seq = 1; seq <= 2000; seq++) {
      const item = {
        type: "tool_call" as const,
        callId: "child",
        name: "task",
        status: "running" as const,
        error: null,
        detail: { type: "plain_text" as const, label: "Child", text: "x".repeat(seq * 128) },
      };
      expect(store.append("agent", item)).toMatchObject({ seq, item });
    }
    const result = store.fetch("agent", { limit: 0 });
    expect(result.rows).toHaveLength(1);
    expect(JSON.stringify(result.rows).length).toBeLessThan(260_000);
    expect(result.window.maxSeq).toBe(2000);
  });

  it("catches up a mid-message cursor with the complete projected message", () => {
    const store = new InMemoryAgentTimelineStore();
    store.initialize("agent", { epoch: "e" });
    store.append("agent", { type: "assistant_message", messageId: "m", text: "A" });
    store.append("agent", { type: "assistant_message", messageId: "m", text: "B" });
    expect(
      store.fetch("agent", { direction: "after", cursor: { epoch: "e", seq: 1 } }).rows,
    ).toMatchObject([
      {
        item: { text: "AB" },
        seqStart: 1,
        seqEnd: 2,
        sourceSeqRanges: [{ startSeq: 1, endSeq: 2 }],
      },
    ]);
  });

  it("serves a merged assistant message within the item budget", () => {
    const store = new InMemoryAgentTimelineStore();
    store.initialize("agent", { epoch: "e" });
    const chunk = "a".repeat(200 * 1024);
    for (let index = 0; index < 10; index++) {
      store.append("agent", { type: "assistant_message", messageId: "m", text: chunk });
    }
    const [row] = store.fetch("agent", { limit: 1 }).rows;
    expect(row).toMatchObject({ seqStart: 1, seqEnd: 10 });
    expect(row.item).toMatchObject({ type: "assistant_message", messageId: "m" });
    expect(Buffer.byteLength(JSON.stringify(row.item))).toBeLessThanOrEqual(256 * 1024);
    expect(store.getLastAssistantMessage("agent")).toHaveLength(10 * chunk.length);
  });
});

describe("projected sequence ownership", () => {
  it("preserves fetched coverage when another source chunk arrives", () => {
    const store = new InMemoryAgentTimelineStore();
    store.initialize("a");
    store.append("a", { type: "assistant_message", text: "A" });
    const before = store.fetch("a");
    store.append("a", { type: "assistant_message", text: "B" });
    expect(before.rows[0]).toMatchObject({
      item: { text: "A" },
      seqEnd: 1,
      sourceSeqRanges: [{ startSeq: 1, endSeq: 1 }],
    });
    expect(store.fetch("a").rows[0]).toMatchObject({
      item: { text: "AB" },
      seqEnd: 2,
      sourceSeqRanges: [{ startSeq: 1, endSeq: 2 }],
    });
  });
  it("preserves source positions when seeding a projected history whose last update is an earlier tool", () => {
    const store = new InMemoryAgentTimelineStore();
    store.initialize("a");
    const tool = {
      type: "tool_call" as const,
      callId: "t",
      name: "shell",
      error: null,
      detail: { type: "plain_text" as const, label: "work" },
    };
    store.append("a", { ...tool, status: "running" });
    store.append("a", { type: "assistant_message", text: "Answer" });
    store.append("a", { ...tool, status: "completed" });
    store.initialize("b", { rows: store.getRows("a") });
    expect(store.getLastItem("b")).toMatchObject({ type: "tool_call", status: "completed" });
    expect(store.getLastAssistantMessage("b")).toBe("Answer");
    expect(store.append("b", { type: "user_message", text: "next" }).seq).toBe(4);
    expect(store.getLastItem("b")).toEqual({ type: "user_message", text: "next" });
    expect(store.fetch("b").rows.map((row) => row.seqStart)).toEqual([1, 2, 4]);
  });
  it("returns the last projected assistant message without joining different messages", () => {
    const store = new InMemoryAgentTimelineStore();
    store.initialize("a");
    store.append("a", { type: "assistant_message", messageId: "first", text: "First" });
    store.append("a", { type: "assistant_message", messageId: "second", text: "Sec" });
    store.append("a", { type: "assistant_message", messageId: "second", text: "ond" });
    expect(store.getLastAssistantMessage("a")).toBe("Second");
  });
});

describe("turn metrics", () => {
  const metrics = [
    { label: "Model", value: "gpt-5.5" },
    { label: "Cache", value: "82%", tone: "ok" as const },
  ];
  const tool = {
    type: "tool_call" as const,
    callId: "t",
    name: "shell",
    error: null,
    detail: { type: "plain_text" as const, label: "work" },
  };
  function turnMetricsByRow(store: InMemoryAgentTimelineStore, agentId: string) {
    return store.fetch(agentId).rows.map((row) => row.turnMetrics ?? null);
  }

  it("puts a turn's metrics on its last assistant message, where its footer shows", () => {
    const store = new InMemoryAgentTimelineStore();
    store.initialize("a");
    store.append("a", { type: "user_message", text: "go" }, { turnId: "turn-1" });
    store.append("a", { type: "assistant_message", text: "First" }, { turnId: "turn-1" });
    store.append("a", { ...tool, status: "completed" }, { turnId: "turn-1" });
    store.append("a", { type: "assistant_message", text: "Done" }, { turnId: "turn-1" });
    store.append("a", { type: "reasoning", text: "wrap up" }, { turnId: "turn-1" });

    const stamped = store.stampTurnMetrics("a", metrics, { turnId: "turn-1" });

    expect(stamped).toMatchObject({ seq: 4, item: { text: "Done" }, turnMetrics: metrics });
    expect(turnMetricsByRow(store, "a")).toEqual([null, null, null, metrics, null]);
  });

  it("falls back to the turn's last row when it is a tool call and no message was written", () => {
    const store = new InMemoryAgentTimelineStore();
    store.initialize("a");
    store.append("a", { type: "user_message", text: "go" });
    store.append("a", { type: "reasoning", text: "thinking" });
    store.append("a", { ...tool, status: "completed" });

    store.stampTurnMetrics("a", metrics);

    expect(turnMetricsByRow(store, "a")).toEqual([null, null, metrics]);
  });

  it("leaves the previous turn alone when the completed turn has no footer row", () => {
    const store = new InMemoryAgentTimelineStore();
    store.initialize("a");
    store.append("a", { type: "user_message", text: "one" });
    store.append("a", { type: "assistant_message", text: "Answer one" });
    store.append("a", { type: "user_message", text: "two" });
    store.append("a", { type: "reasoning", text: "thinking" });

    expect(store.stampTurnMetrics("a", metrics)).toBeNull();
    expect(turnMetricsByRow(store, "a")).toEqual([null, null, null, null]);
  });

  it("finds the completed turn by id when a newer turn already has rows", () => {
    const store = new InMemoryAgentTimelineStore();
    store.initialize("a");
    store.append("a", { type: "user_message", text: "one" }, { turnId: "turn-1" });
    store.append("a", { type: "assistant_message", text: "Answer one" }, { turnId: "turn-1" });
    store.append("a", { type: "user_message", text: "two" }, { turnId: "turn-2" });
    store.append("a", { type: "assistant_message", text: "Answer two" }, { turnId: "turn-2" });

    store.stampTurnMetrics("a", metrics, { turnId: "turn-1" });

    expect(turnMetricsByRow(store, "a")).toEqual([null, metrics, null, null]);
  });

  it("stamps nothing for a turn that wrote no rows instead of the turn before it", () => {
    const store = new InMemoryAgentTimelineStore();
    store.initialize("a");
    store.append("a", { type: "user_message", text: "one" }, { turnId: "turn-1" });
    store.append("a", { type: "assistant_message", text: "Answer one" }, { turnId: "turn-1" });

    expect(store.stampTurnMetrics("a", metrics, { turnId: "turn-2" })).toBeNull();
    expect(turnMetricsByRow(store, "a")).toEqual([null, null]);
  });

  it("keeps the metrics when a late update lands on the stamped row", () => {
    const store = new InMemoryAgentTimelineStore();
    store.initialize("a");
    store.append("a", { type: "user_message", text: "go" }, { turnId: "turn-1" });
    store.append("a", { ...tool, status: "running" }, { turnId: "turn-1" });
    store.stampTurnMetrics("a", metrics, { turnId: "turn-1" });

    store.append("a", { ...tool, status: "completed" }, { turnId: "turn-1" });

    expect(store.fetch("a").rows[1]).toMatchObject({
      item: { status: "completed" },
      turnMetrics: metrics,
    });
  });

  it("keeps the stats on a message whose chunks the projection merges", () => {
    const store = new InMemoryAgentTimelineStore();
    const at = "2026-11-22T00:00:00.000Z";
    store.initialize("a", {
      rows: [
        { seq: 1, timestamp: at, item: { type: "user_message", text: "go" } },
        { seq: 2, timestamp: at, item: { type: "assistant_message", text: "Do" } },
        {
          seq: 3,
          timestamp: at,
          item: { type: "assistant_message", text: "ne" },
          turnMetrics: metrics,
        },
      ],
    });

    const rows = store.fetch("a").rows;

    expect(rows).toHaveLength(2);
    expect(rows[1]).toMatchObject({ item: { text: "Done" }, turnMetrics: metrics });
  });

  it("keeps the stats on a steered message whose chunks carry a message id", () => {
    const store = new InMemoryAgentTimelineStore();
    const at = "2026-11-22T00:00:00.000Z";
    store.initialize("a", {
      rows: [
        { seq: 1, timestamp: at, item: { type: "user_message", text: "go" } },
        { seq: 2, timestamp: at, item: { type: "assistant_message", text: "Do", messageId: "m1" } },
        { seq: 3, timestamp: at, item: { type: "assistant_message", text: "n", messageId: "m1" } },
        { seq: 4, timestamp: at, item: { type: "user_message", text: "keep going" } },
        {
          seq: 5,
          timestamp: at,
          item: { type: "assistant_message", text: "e", messageId: "m1" },
          turnMetrics: metrics,
        },
      ],
    });

    const rows = store.fetch("a").rows;

    expect(rows.map((row) => row.item)).toEqual([
      { type: "user_message", text: "go" },
      { type: "assistant_message", text: "Done", messageId: "m1" },
      { type: "user_message", text: "keep going" },
    ]);
    expect(rows[1]).toMatchObject({ turnMetrics: metrics });
  });

  it("keeps the stats on a tool card whose updates the projection merges", () => {
    const store = new InMemoryAgentTimelineStore();
    const at = "2026-11-22T00:00:00.000Z";
    store.initialize("a", {
      rows: [
        { seq: 1, timestamp: at, item: { type: "user_message", text: "go" } },
        { seq: 2, timestamp: at, item: { ...tool, status: "running" } },
        { seq: 3, timestamp: at, item: { ...tool, status: "completed" }, turnMetrics: metrics },
      ],
    });

    const rows = store.fetch("a").rows;

    expect(rows).toHaveLength(2);
    expect(rows[1]).toMatchObject({ item: { status: "completed" }, turnMetrics: metrics });
  });

  it("restores stamped rows when a timeline is seeded from stored rows", () => {
    const store = new InMemoryAgentTimelineStore();
    store.initialize("live");
    store.append("live", { type: "user_message", text: "go" });
    store.append("live", { type: "assistant_message", text: "Done" });
    store.stampTurnMetrics("live", metrics);

    store.initialize("projected", { rows: store.getRows("live") });
    store.initialize("canonical", {
      rows: [
        {
          seq: 1,
          timestamp: "2026-11-22T00:00:00.000Z",
          item: { type: "user_message", text: "go" },
        },
        {
          seq: 2,
          timestamp: "2026-11-22T00:00:01.000Z",
          item: { type: "assistant_message", text: "Done" },
          turnMetrics: metrics,
        },
      ],
    });

    expect(turnMetricsByRow(store, "projected")).toEqual([null, metrics]);
    expect(turnMetricsByRow(store, "canonical")).toEqual([null, metrics]);
  });
});

it("includes transitive tool updates in a contiguous projected tail", () => {
  const store = new InMemoryAgentTimelineStore();
  store.initialize("a");
  const tool = (callId: string, status: "running" | "completed") => ({
    type: "tool_call" as const,
    callId,
    name: "shell",
    status,
    error: null,
    detail: { type: "plain_text" as const, label: "work" },
  });
  store.append("a", tool("first", "running"));
  store.append("a", tool("second", "running"));
  store.append("a", { type: "user_message", text: "Continue" });
  store.append("a", tool("first", "completed"));
  store.append("a", { type: "assistant_message", text: "Answer" });
  store.append("a", tool("second", "completed"));
  const tail = store.fetch("a", { limit: 1 });
  expect(tail.rows.map((row) => row.seqStart)).toEqual([1, 2, 3, 5]);
  expect(tail).toMatchObject({ startSeq: 1, endSeq: 6, hasOlder: false });
});

describe("durable timeline segments, index and retention", () => {
  const hash = (id: string) => createHash("sha256").update(id).digest("hex");
  const reply = (text: string) => ({
    type: "assistant_message" as const,
    text,
    messageId: `message-${text}`,
  });
  const segmentsOf = (dir: string, id: string) =>
    readdirSync(dir)
      .filter((name) => name.startsWith(hash(id)) && name.endsWith(".jsonl"))
      .sort();

  it("rolls to a new segment at the cap and reads every segment back in order", async () => {
    const dir = mkdtempSync(join(tmpdir(), "paseo-timeline-rotation-"));
    const cap = 700;
    try {
      const store = new FileAgentTimelineStore(dir, { segmentMaxBytes: cap });
      for (let i = 1; i <= 12; i += 1) {
        const row = await store.appendCommitted("agent", reply(`${i} ${"x".repeat(80)}`), {
          turnId: i <= 6 ? "turn-1" : "turn-2",
        });
        expect(row.seq).toBe(i);
      }
      const segments = segmentsOf(dir, "agent");
      expect(segments.length).toBeGreaterThan(2);
      expect(segments).toContain(`${hash("agent")}.1.jsonl`);
      for (const name of segments) expect(statSync(join(dir, name)).size).toBeLessThanOrEqual(cap);

      // An update after rotation lands in the newest segment and wins on reopen.
      const [first] = await store.getCommittedRows("agent");
      await store.updateCommittedRow("agent", { ...first!, providerMessageId: "enriched" });
      const { epoch } = await store.fetchCommitted("agent");

      const reopened = new FileAgentTimelineStore(dir, { segmentMaxBytes: cap });
      const page = await reopened.fetchCommitted("agent", {
        direction: "after",
        cursor: { epoch, seq: 0 },
        limit: 0,
      });
      expect(page.epoch).toBe(epoch);
      expect(page.rows.map((row) => row.seqStart)).toEqual(
        Array.from({ length: 12 }, (_, i) => i + 1),
      );
      expect(page.rows[0]).toMatchObject({ providerMessageId: "enriched" });
      expect((await reopened.appendCommitted("agent", reply("after reopen"))).seq).toBe(13);
      expect(
        (await reopened.getTimelineIndex("agent"))?.index.turns.map((turn) => [
          turn.turnId,
          turn.seqStart,
          turn.seqEnd,
        ]),
      ).toEqual([
        ["turn-1", 1, 6],
        ["turn-2", 7, 13],
      ]);

      // A record that cannot fit even an empty segment is refused and the journal stays usable.
      await expect(reopened.appendCommitted("agent", reply("y".repeat(cap * 2)))).rejects.toThrow(
        /segment size/,
      );
      expect((await reopened.appendCommitted("agent", reply("still writable"))).seq).toBe(14);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("reads a journal written before segments and indexes existed", async () => {
    const dir = mkdtempSync(join(tmpdir(), "paseo-timeline-upgrade-"));
    try {
      const epoch = randomUUID();
      writeFileSync(
        join(dir, `${hash("legacy")}.jsonl`),
        [
          { version: 1, agentId: "legacy", epoch },
          {
            op: "append",
            rows: [
              {
                seq: 1,
                timestamp: "2026-01-01T00:00:00.000Z",
                item: { type: "user_message", text: "hello", clientMessageId: "c1" },
                turnId: "turn-1",
              },
            ],
          },
        ]
          .map((line) => JSON.stringify(line) + "\n")
          .join(""),
        { mode: 0o600 },
      );
      const store = new FileAgentTimelineStore(dir);
      expect(await store.getTimelineIndex("legacy")).toMatchObject({
        epoch,
        index: { turns: [{ turnId: "turn-1", seqStart: 1, seqEnd: 1 }] },
      });
      expect((await store.appendCommitted("legacy", reply("next"))).seq).toBe(2);
      expect(segmentsOf(dir, "legacy")).toEqual([`${hash("legacy")}.jsonl`]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("answers from a current index sidecar and rebuilds a stale one", async () => {
    const dir = mkdtempSync(join(tmpdir(), "paseo-timeline-sidecar-"));
    try {
      const store = new FileAgentTimelineStore(dir);
      await store.setIndexCwd("agent", "/work/repo");
      await store.appendCommitted("agent", reply("one"), { turnId: "turn-1" });
      await store.flushIndex("agent");
      const sidecarPath = join(dir, "index", `${hash("agent")}.json`);
      const sidecar = JSON.parse(readFileSync(sidecarPath, "utf8"));
      expect(sidecar.cwd).toBe("/work/repo");
      const reader = async () => {
        const fresh = new FileAgentTimelineStore(dir);
        await fresh.setIndexCwd("agent", "/work/repo");
        return fresh.getTimelineIndex("agent");
      };
      // Edit the sidecar to prove an unloaded journal is answered from it.
      sidecar.index.turns[0].turnId = "from-sidecar";
      writeFileSync(sidecarPath, JSON.stringify(sidecar));
      expect((await reader())?.index.turns[0]?.turnId).toBe("from-sidecar");
      // A sidecar built for another placement is never trusted.
      expect((await new FileAgentTimelineStore(dir).getTimelineIndex("agent"))?.cwd).toBeNull();

      // Once the journal grows the sidecar no longer matches and the index comes from the rows.
      await store.appendCommitted("agent", reply("two"), { turnId: "turn-1" });
      expect(await reader()).toMatchObject({
        cwd: "/work/repo",
        index: { turns: [{ turnId: "turn-1", seqStart: 1, seqEnd: 2 }] },
      });

      // Asking about an agent with no history creates nothing.
      expect(await store.getTimelineIndex("nobody")).toBeNull();
      expect(segmentsOf(dir, "nobody")).toEqual([]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("retains a deleted agent's segments and index until an explicit purge", async () => {
    const dir = mkdtempSync(join(tmpdir(), "paseo-timeline-retain-"));
    try {
      const store = new FileAgentTimelineStore(dir, { segmentMaxBytes: 500 });
      for (let i = 1; i <= 6; i += 1)
        await store.appendCommitted("agent", reply(`${i} ${"x".repeat(80)}`), { turnId: "turn-1" });
      expect(segmentsOf(dir, "agent").length).toBeGreaterThan(1);

      await store.retainAgent("agent");
      const retained = join(dir, "retained", hash("agent"));
      expect(segmentsOf(dir, "agent")).toEqual([]);
      expect(existsSync(join(retained, `${hash("agent")}.jsonl`))).toBe(true);
      expect(existsSync(join(retained, `${hash("agent")}.1.jsonl`))).toBe(true);
      expect(existsSync(join(retained, "index", `${hash("agent")}.json`))).toBe(true);
      // Until the delete finishes, the agent's history is the retained copy and nothing new starts.
      expect(await store.getCommittedRows("agent")).toHaveLength(6);
      await expect(store.appendCommitted("agent", reply("too soon"))).rejects.toThrow(
        /part way through being deleted/,
      );
      await store.retainAgent("agent");
      expect(
        readdirSync(join(dir, "retained")).filter((name) => name.includes(".superseded-")),
      ).toEqual([]);
      expect(await store.commitRetention("agent")).toEqual({ committed: true });
      expect(await store.getTimelineIndex("agent")).toBeNull();
      expect(
        (await store.getTimelineIndex("agent", { retained: true }))?.index.turns,
      ).toMatchObject([{ turnId: "turn-1", seqStart: 1, seqEnd: 6 }]);
      expect((await store.fetchRetained("agent", { limit: 0 }))?.rows).toHaveLength(6);

      // The same id used again and deleted again keeps both histories; reads use the newest.
      await store.appendCommitted("agent", reply("second life"));
      await store.retainAgent("agent");
      await store.commitRetention("agent");
      expect(
        readdirSync(join(dir, "retained")).filter((name) => name.startsWith(hash("agent"))),
      ).toHaveLength(2);
      expect((await store.fetchRetained("agent", { limit: 0 }))?.rows).toHaveLength(1);

      // Removing the live journal, as a reload does, leaves retained history alone.
      await store.deleteAgent("agent");
      expect(await store.getTimelineIndex("agent", { retained: true })).not.toBeNull();

      expect(await store.purgeAgent("agent")).toEqual({ purged: true });
      expect(readdirSync(join(dir, "retained"))).toEqual([]);
      expect(await store.getTimelineIndex("agent", { retained: true })).toBeNull();
      expect(await store.fetchRetained("agent")).toBeNull();
      expect(await store.purgeAgent("agent")).toEqual({ purged: false });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("durable timeline crash recovery", () => {
  const hash = (id: string) => createHash("sha256").update(id).digest("hex");
  const reply = (text: string) => ({
    type: "assistant_message" as const,
    text,
    messageId: `message-${text}`,
  });
  const padded = (label: string) => reply(`${label} ${"x".repeat(80)}`);
  // The strict version-1 header a daemon from before segments parses.
  const OldHeader = z
    .object({ version: z.literal(1), agentId: z.string(), epoch: z.uuid() })
    .strict();
  const firstLine = (file: string) => JSON.parse(readFileSync(file, "utf8").split("\n")[0]!);

  class Crash extends Error {}
  function crashingAt(target: string) {
    return (step: FileAgentTimelineStep) => {
      if (step === target) throw new Crash(`crash at ${step}`);
    };
  }
  const texts = (rows: Array<{ item: { type: string } & object }>) =>
    rows.map((row) => ("text" in row.item ? String(row.item.text).split(" ")[0] : row.item.type));

  it.each([
    "journal-marked-rolled",
    "segment-temp-created",
    "segment-header-written",
    "segment-synced",
    "segment-published",
  ])("keeps every row readable after a crash at %s while rolling over", async (step) => {
    const dir = mkdtempSync(join(tmpdir(), "paseo-timeline-rollcrash-"));
    try {
      const writer = new FileAgentTimelineStore(dir);
      const written = 3;
      for (let i = 1; i <= written; i += 1)
        await writer.appendCommitted("agent", padded(String(i)));
      // A cap just above the first segment forces the next append to roll over.
      const cap = statSync(join(dir, `${hash("agent")}.jsonl`)).size + 50;
      expect(readdirSync(dir).filter((name) => name.endsWith(".jsonl"))).toHaveLength(1);

      const crashing = new FileAgentTimelineStore(dir, {
        segmentMaxBytes: cap,
        onStep: crashingAt(step),
      });
      await expect(crashing.appendCommitted("agent", padded("lost"))).rejects.toThrow(Crash);

      // Restart: everything acknowledged is readable and the sequence continues.
      const restarted = new FileAgentTimelineStore(dir, { segmentMaxBytes: cap });
      const rows = await restarted.getCommittedRows("agent");
      expect(rows.map((row) => row.seq)).toEqual(Array.from({ length: written }, (_, i) => i + 1));
      expect((await restarted.appendCommitted("agent", padded("next"))).seq).toBe(written + 1);
      expect(readdirSync(dir).filter((name) => name.endsWith(".tmp"))).toEqual([]);
      expect(texts(await restarted.getCommittedRows("agent")).at(-1)).toBe("next");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("marks a rolled journal so a daemon from before segments refuses it", async () => {
    const dir = mkdtempSync(join(tmpdir(), "paseo-timeline-marker-"));
    try {
      const store = new FileAgentTimelineStore(dir, { segmentMaxBytes: 500 });
      await store.appendCommitted("single", reply("one"));
      expect(OldHeader.safeParse(firstLine(join(dir, `${hash("single")}.jsonl`))).success).toBe(
        true,
      );
      for (let i = 1; i <= 8; i += 1) await store.appendCommitted("rolled", padded(String(i)));
      const first = firstLine(join(dir, `${hash("rolled")}.jsonl`));
      expect(first.version).toBe(2);
      expect(OldHeader.safeParse(first).success).toBe(false);
      expect(firstLine(join(dir, `${hash("rolled")}.1.jsonl`)).version).toBe(2);
      // The marker is a one-byte, same-length change: the journal still reads in full.
      const reopened = new FileAgentTimelineStore(dir, { segmentMaxBytes: 500 });
      expect(await reopened.getCommittedRows("rolled")).toHaveLength(8);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  const retentionSteps = [
    "retention-intent-written",
    "retention-segment-staged-0",
    "retention-segment-staged-1",
    "retention-segment-staged-2",
    "retention-index-staged",
    "retention-metadata-written",
    "retention-previous-superseded",
    "retention-published",
    "retention-pending-recorded",
  ];
  const recoveries = ["startup recovery", "retrying the delete", "reading retained history"];

  it.each(retentionSteps.flatMap((step) => recoveries.map((recovery) => [step, recovery])))(
    "keeps every acknowledged row after a crash at %s, recovered by %s",
    async (step, recovery) => {
      const dir = mkdtempSync(join(tmpdir(), "paseo-timeline-retaincrash-"));
      const cap = 500;
      const open = (onStep?: (step: FileAgentTimelineStep) => void) =>
        new FileAgentTimelineStore(dir, { segmentMaxBytes: cap, ...(onStep ? { onStep } : {}) });
      try {
        // A first life of the same agent id, already retained.
        const first = open();
        await first.appendCommitted("agent", reply("first-life"));
        await first.retainAgent("agent", { cwd: "/work/repo", provider: "codex" });
        await first.commitRetention("agent");

        const writer = open();
        const acknowledged: number[] = [];
        for (let i = 1; i <= 9; i += 1)
          acknowledged.push((await writer.appendCommitted("agent", padded(`row${i}`))).seq);
        await writer.flushIndex("agent");
        expect(
          readdirSync(dir).filter((name) => name.startsWith(hash("agent"))).length,
        ).toBeGreaterThanOrEqual(3);

        await expect(
          open(crashingAt(step)).retainAgent("agent", { cwd: "/work/repo", provider: "claude" }),
        ).rejects.toThrow(Crash);

        const restarted = open();
        if (recovery === "startup recovery")
          expect(await restarted.recoverInterruptedRetention()).toEqual(["agent"]);
        if (recovery === "retrying the delete")
          await restarted.retainAgent("agent", { cwd: "/work/repo", provider: "claude" });

        const retained = await restarted.fetchRetained("agent", { limit: 0 });
        expect(retained?.rows.map((row) => row.seqStart)).toEqual(acknowledged);
        // Pending delete: a live read resolves to the retained copy and never starts a new journal.
        expect((await restarted.getCommittedRows("agent")).map((row) => row.seq)).toEqual(
          acknowledged,
        );
        expect(readdirSync(dir).filter((name) => name.startsWith(hash("agent")))).toEqual([]);
        await restarted.retainAgent("agent", { cwd: "/work/repo", provider: "claude" });
        expect(await restarted.commitRetention("agent")).toEqual({ committed: true });
        expect(await restarted.getTimelineIndex("agent")).toBeNull();
        expect(await restarted.getRetainedPlacement("agent")).toEqual({
          cwd: "/work/repo",
          provider: "claude",
        });
        const root = join(dir, "retained");
        expect(readdirSync(root).sort()).toEqual([
          hash("agent"),
          expect.stringMatching(new RegExp(`^${hash("agent")}\\.superseded-`)),
        ]);
        // The previous retained copy survives, whole.
        const superseded = readdirSync(root).find((name) => name.includes(".superseded-"))!;
        const previous = new FileAgentTimelineStore(join(root, superseded), {
          createIfMissing: false,
        });
        expect(texts(await previous.getCommittedRows("agent"))).toEqual(["first-life"]);
        expect(await restarted.recoverInterruptedRetention()).toEqual([]);
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    },
  );

  it("rebuilds retained file history from durable placement when the sidecar is lost", async () => {
    const dir = mkdtempSync(join(tmpdir(), "paseo-timeline-placement-"));
    try {
      const store = new FileAgentTimelineStore(dir);
      await store.setIndexCwd("agent", "/work/repo");
      // Claude reports absolute paths, Codex paths already relative to the cwd.
      await store.appendCommitted(
        "agent",
        {
          type: "tool_call",
          callId: "claude-read",
          name: "Read",
          status: "completed",
          error: null,
          detail: { type: "read", filePath: "/work/repo/src/a.ts" },
        },
        { turnId: "turn-1" },
      );
      await store.appendCommitted(
        "agent",
        {
          type: "tool_call",
          callId: "codex-edit",
          name: "apply_patch",
          status: "completed",
          error: null,
          detail: { type: "edit", filePath: "src/a.ts", unifiedDiff: "@@ -1 +1 @@\n-a\n+b\n" },
        },
        { turnId: "turn-1" },
      );
      await store.retainAgent("agent", { cwd: "/work/repo", provider: "claude" });
      const sidecar = join(dir, "retained", hash("agent"), "index", `${hash("agent")}.json`);
      const expected = [
        { seq: 1, turnId: "turn-1", kind: "read", timestamp: expect.any(String) },
        { seq: 2, turnId: "turn-1", kind: "edit", timestamp: expect.any(String) },
      ];

      for (const damage of ["deleted", "corrupted"]) {
        if (damage === "deleted") rmSync(sidecar, { force: true });
        else writeFileSync(sidecar, "{ not json");
        const reopened = new FileAgentTimelineStore(dir);
        const snapshot = await reopened.getTimelineIndex("agent", { retained: true });
        expect(snapshot?.cwd).toBe("/work/repo");
        expect(getTimelineFileHistory(snapshot!.index, "src/a.ts", snapshot!.cwd).touches).toEqual(
          expected,
        );
        expect(
          getTimelineFileHistory(snapshot!.index, "/work/repo/src/a.ts", snapshot!.cwd).touches,
        ).toEqual(expected);
      }
      // The index itself never carries the host-local placement.
      const rebuilt = TimelineIndexBuilder.fromRows([], "/work/repo").toData();
      expect(JSON.stringify(rebuilt)).not.toContain("/work/repo");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("durable timeline pending delete", () => {
  const hash = (id: string) => createHash("sha256").update(id).digest("hex");
  const padded = (label: string) => ({
    type: "assistant_message" as const,
    text: `${label} ${"x".repeat(80)}`,
    messageId: `m-${label}`,
  });

  // R-J5a-R2-1: a failed delete, then a live read, then the retry. Before the fix the read minted an
  // empty journal and the retry published it over the recovered history.
  it("keeps the history when an agent is read between a failed delete and its retry", async () => {
    const dir = mkdtempSync(join(tmpdir(), "paseo-timeline-pending-"));
    const open = (onStep?: (step: FileAgentTimelineStep) => void) =>
      new FileAgentTimelineStore(dir, { segmentMaxBytes: 500, ...(onStep ? { onStep } : {}) });
    try {
      const writer = open();
      const acknowledged: number[] = [];
      for (let i = 1; i <= 4; i += 1)
        acknowledged.push(
          (await writer.appendCommitted("agent", padded(`r${i}`), { turnId: "turn-1" })).seq,
        );
      await expect(
        open((step) => {
          if (step === "retention-segment-staged-1") throw new Error("disk failed");
        }).retainAgent("agent", { cwd: "/work/repo" }),
      ).rejects.toThrow("disk failed");

      // Restart with the registry record still present: the agent is read before anyone retries.
      const reopened = open();
      const live = await reopened.fetchCommitted("agent", { limit: 0 });
      expect(live.rows.map((row) => row.seqStart)).toEqual(acknowledged);
      // An unloaded, still-registered agent uses this read path after a failed delete.
      expect(
        (await reopened.fetchExistingCommitted("agent", { limit: 0 }))?.rows.map(
          (row) => row.seqStart,
        ),
      ).toEqual(acknowledged);
      expect(
        (
          await reopened.fetchCommitted("agent", {
            limit: 0,
            turn: (await reopened.getTimelineIndex("agent"))!.index.turns[0]!,
          })
        ).rows,
      ).toHaveLength(4);
      expect(readdirSync(dir).filter((name) => name.startsWith(hash("agent")))).toEqual([]);
      await expect(reopened.appendCommitted("agent", padded("new"))).rejects.toThrow(
        /part way through being deleted/,
      );
      expect(await reopened.listPendingDeletes()).toEqual(["agent"]);

      // The retry recognises the finished retention and never supersedes it.
      await reopened.retainAgent("agent", { cwd: "/work/repo" });
      await reopened.commitRetention("agent");
      expect(
        readdirSync(join(dir, "retained")).filter((name) => name.includes(".superseded-")),
      ).toEqual([]);
      expect(
        (await reopened.fetchRetained("agent", { limit: 0 }))?.rows.map((row) => row.seqStart),
      ).toEqual(acknowledged);
      expect(await reopened.listPendingDeletes()).toEqual([]);
      // With the delete finished, the id may start afresh without touching the retained history.
      expect((await reopened.appendCommitted("agent", padded("next life"))).seq).toBe(1);
      expect((await open().fetchRetained("agent", { limit: 0 }))?.rows).toHaveLength(4);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("durable timeline after a downgrade", () => {
  const hash = (id: string) => createHash("sha256").update(id).digest("hex");
  const padded = (label: string) => ({
    type: "assistant_message" as const,
    text: `${label} ${"x".repeat(80)}`,
    messageId: `m-${label}`,
  });

  // R2-2: an older daemon's reseed deletes only <hash>.jsonl and writes a fresh version-1 segment 0, leaving this
  // store's later segments behind. The new store sets them aside instead of faulting the agent.
  it("reads what an older daemon reseeded and sets the replaced later segments aside", async () => {
    const dir = mkdtempSync(join(tmpdir(), "paseo-timeline-reseed-"));
    try {
      const rolled = new FileAgentTimelineStore(dir, { segmentMaxBytes: 500 });
      for (let i = 1; i <= 6; i += 1) await rolled.appendCommitted("agent", padded(`old${i}`));
      const later = readdirSync(dir).filter(
        (name) => name.startsWith(hash("agent")) && name !== `${hash("agent")}.jsonl`,
      );
      expect(later.length).toBeGreaterThan(0);

      // The older daemon's exact file operations: remove segment 0, write a new version-1 journal, append.
      rmSync(join(dir, `${hash("agent")}.jsonl`));
      writeFileSync(
        join(dir, `${hash("agent")}.jsonl`),
        [
          { version: 1, agentId: "agent", epoch: randomUUID() },
          {
            op: "append",
            rows: [
              {
                seq: 1,
                timestamp: "2026-09-25T00:00:00.000Z",
                item: { type: "user_message", text: "after downgrade", clientMessageId: "c" },
              },
            ],
          },
        ]
          .map((line) => JSON.stringify(line) + "\n")
          .join(""),
        { mode: 0o600 },
      );

      const upgraded = new FileAgentTimelineStore(dir, { segmentMaxBytes: 500 });
      const rows = await upgraded.getCommittedRows("agent");
      expect(rows.map((row) => (row.item.type === "user_message" ? row.item.text : null))).toEqual([
        "after downgrade",
      ]);
      expect((await upgraded.appendCommitted("agent", padded("next"))).seq).toBe(2);
      // The replaced history is kept, renamed so no reader mistakes it for part of this journal.
      const orphaned = readdirSync(dir).filter((name) => name.includes(".orphaned-"));
      expect(orphaned).toHaveLength(later.length);
      const origins = orphaned.map((name) => name.slice(0, name.indexOf(".orphaned-")));
      expect(origins.toSorted()).toEqual(later.toSorted());
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  // R-F-B1: the set-aside renames one later segment at a time. A crash part way leaves segment 0 and a gap; the
  // restart must finish the set-aside rather than fault on the gap.
  it("finishes a reseed set-aside that was interrupted after any rename", async () => {
    const reseed = [
      { version: 1, agentId: "agent", epoch: randomUUID() },
      {
        op: "append",
        rows: [
          {
            seq: 1,
            timestamp: "2026-09-25T00:00:00.000Z",
            item: { type: "user_message", text: "after downgrade", clientMessageId: "c" },
          },
        ],
      },
    ]
      .map((line) => JSON.stringify(line) + "\n")
      .join("");
    const segment = (number: number) => `${hash("agent")}.${number}.jsonl`;
    let checked = 0;
    for (let renamed = 1; ; renamed += 1) {
      const dir = mkdtempSync(join(tmpdir(), "paseo-timeline-reseed-interrupted-"));
      try {
        const rolled = new FileAgentTimelineStore(dir, { segmentMaxBytes: 500 });
        for (let i = 1; i <= 8; i += 1) await rolled.appendCommitted("agent", padded(`old${i}`));
        const later = readdirSync(dir).filter((name) => /\.[0-9]+\.jsonl$/.test(name));
        if (renamed >= later.length) break;
        rmSync(join(dir, `${hash("agent")}.jsonl`));
        writeFileSync(join(dir, `${hash("agent")}.jsonl`), reseed, { mode: 0o600 });
        // The crash: the first `renamed` later segments are already aside, the rest are not.
        for (let number = 1; number <= renamed; number += 1)
          renameSync(
            join(dir, segment(number)),
            join(dir, `${segment(number)}.orphaned-interrupted`),
          );

        const restarted = new FileAgentTimelineStore(dir, { segmentMaxBytes: 500 });
        const rows = await restarted.getCommittedRows("agent");
        expect(
          rows.map((row) => (row.item.type === "user_message" ? row.item.text : null)),
        ).toEqual(["after downgrade"]);
        expect((await restarted.appendCommitted("agent", padded("next"))).seq).toBe(2);
        const orphaned = readdirSync(dir).filter((name) => name.includes(".orphaned-"));
        const origins = orphaned.map((name) => name.slice(0, name.indexOf(".orphaned-")));
        expect(origins.toSorted()).toEqual(later.toSorted());
        checked += 1;
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    }
    expect(checked).toBeGreaterThan(1);
  });

  it("still refuses a rolled journal whose later segment belongs to another journal", async () => {
    const dir = mkdtempSync(join(tmpdir(), "paseo-timeline-mismatch-"));
    try {
      const rolled = new FileAgentTimelineStore(dir, { segmentMaxBytes: 500 });
      for (let i = 1; i <= 6; i += 1) await rolled.appendCommitted("agent", padded(`r${i}`));
      // Segment 0 is version 2 here, so a foreign later segment is corruption, not a reseed.
      writeFileSync(
        join(dir, `${hash("agent")}.1.jsonl`),
        JSON.stringify({ version: 2, agentId: "agent", epoch: randomUUID() }) + "\n",
      );
      await expect(
        new FileAgentTimelineStore(dir, { segmentMaxBytes: 500 }).getCommittedRows("agent"),
      ).rejects.toThrow(/identity changed/);
      expect(readdirSync(dir).filter((name) => name.includes(".orphaned-"))).toEqual([]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("journal pages without retained payloads", () => {
  it("matches every page, update, index and retained read across metadata eviction", async () => {
    const { JournalHistoryCache } = await import("./history-load.js");
    const directory = mkdtempSync(join(tmpdir(), "timeline-pages-"));
    const cache = new JournalHistoryCache(1);
    const disk = new FileAgentTimelineStore(directory, {
      historyCache: cache,
      segmentMaxBytes: 4096,
    });
    const memory = new InMemoryAgentTimelineStore();
    const timestamp = "2026-10-17T00:00:00.000Z";
    const items: import("./agent-sdk-types.js").AgentTimelineItem[] = [
      { type: "user_message", text: "start", clientMessageId: "client-one" },
      {
        type: "tool_call",
        name: "Read",
        callId: "call",
        status: "running",
        error: null,
        detail: { type: "read", filePath: "source.ts" },
      },
      { type: "assistant_message", text: "one ", messageId: "answer" },
      { type: "reasoning", text: "think " },
      { type: "reasoning", text: "again" },
      {
        type: "tool_call",
        name: "Read",
        callId: "call",
        status: "completed",
        error: null,
        detail: { type: "read", filePath: "source.ts", content: "payload" },
      },
      { type: "assistant_message", text: "two ", messageId: "answer-two" },
      { type: "assistant_message", text: "three", messageId: "answer-two" },
      {
        type: "plugin",
        id: "card",
        pluginId: "test",
        kind: "card",
        version: 1,
        data: { body: "old" },
      },
      { type: "user_message", text: "next" },
      {
        type: "plugin",
        id: "card",
        pluginId: "test",
        kind: "card",
        version: 1,
        data: { body: "new" },
      },
    ];
    try {
      for (const item of items) await disk.appendCommitted("agent", item, { timestamp });
      await disk.flushIndex("agent");
      const rows = await disk.getCommittedRows("agent");
      const tail = await disk.fetchCommitted("agent");
      memory.initialize("agent", { epoch: tail.epoch, rows });
      for (const direction of ["tail", "before", "after"] as const) {
        for (let seq = 0; seq <= items.length + 1; seq++) {
          for (const limit of [0, 1, 2, 5]) {
            const options = { direction, cursor: { epoch: tail.epoch, seq }, limit };
            expect(await disk.fetchCommitted("agent", options)).toEqual(
              memory.fetch("agent", options),
            );
          }
        }
      }
      expect(await disk.getLastAssistantMessage("agent")).toBe(
        memory.getLastAssistantMessage("agent"),
      );
      expect(await disk.getLastItem("agent")).toEqual(memory.getLastItem("agent"));
      const updated = {
        ...rows[0],
        item: { type: "user_message" as const, text: "updated", clientMessageId: "client-one" },
      };
      await disk.updateCommittedRow("agent", updated);
      await disk.flushIndex("agent");
      expect((await disk.getCommittedRows("agent"))[0]).toEqual(updated);
      const index = await disk.getTimelineIndex("agent");
      expect(index?.index).toEqual(
        TimelineIndexBuilder.fromRows([updated, ...rows.slice(1)], null).toData(),
      );
      const page = await disk.fetchCommitted("agent", { limit: 2 });
      await disk.retainAgent("agent", { cwd: directory });
      expect(await disk.fetchRetained("agent", { limit: 2 })).toEqual(page);
      expect(await disk.fetchCommitted("agent", { limit: 2 })).toEqual(page);
      await Promise.resolve();
      expect(cache.bytes).toBeLessThanOrEqual(1);
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });
});

describe("live journal residency and read scheduling", () => {
  it("keeps an oversized live entry resident for 50 appends and five page reads", async () => {
    const { JournalHistoryCache } = await import("./history-load.js");
    const directory = mkdtempSync(join(tmpdir(), "timeline-resident-"));
    const cache = new JournalHistoryCache(1);
    let reads = 0;
    const disk = new FileAgentTimelineStore(directory, {
      historyCache: cache,
      onStep: (step) => {
        if (step === "history-segment-opened") reads++;
      },
    });
    const release = disk.pinAgent("live");
    try {
      for (let seq = 0; seq < 50; seq++)
        await disk.appendCommitted("live", { type: "user_message", text: `row ${seq}` });
      await disk.flushIndex("live");
      expect(reads).toBe(1);
      for (let page = 0; page < 5; page++)
        expect((await disk.fetchCommitted("live", { limit: 5 })).rows).toHaveLength(5);
      // The first page opens one segment, not one file per source row. The same page again comes
      // from the row cache. The index never reloads.
      expect(reads).toBe(2);
      expect(cache.bytes).toBeGreaterThan(1);
      release();
      await Promise.resolve();
      expect(cache.bytes).toBeLessThanOrEqual(1);
    } finally {
      release();
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it("streams a full journal once and retries a transient read failure", async () => {
    const directory = mkdtempSync(join(tmpdir(), "timeline-read-retry-"));
    try {
      const writer = new FileAgentTimelineStore(directory);
      for (let seq = 0; seq < 20; seq++)
        await writer.appendCommitted("agent", { type: "user_message", text: String(seq) });
      await writer.flushIndex("agent");
      let reads = 0;
      let fail = true;
      const reader = new FileAgentTimelineStore(directory, {
        onStep: (step) => {
          if (step !== "history-segment-opened") return;
          reads++;
          if (fail) {
            fail = false;
            throw Object.assign(new Error("temporary read failure"), { code: "EIO" });
          }
        },
      });
      await expect(reader.getCommittedRows("agent")).rejects.toThrow("temporary read failure");
      expect(await reader.getCommittedRows("agent")).toHaveLength(20);
      expect(reads).toBe(3); // One failed open, one index replay, one full streaming read.
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it("serves live appends and small pages while a large replay owns its allowance", async () => {
    const { historyLoadBudget } = await import("./history-load.js");
    const directory = mkdtempSync(join(tmpdir(), "timeline-interactive-"));
    const store = new FileAgentTimelineStore(directory);
    let release: (() => void) | undefined;
    try {
      await store.appendCommitted("live", { type: "user_message", text: "before" });
      release = await historyLoadBudget.acquire(Number.MAX_SAFE_INTEGER);
      await store.appendCommitted("live", { type: "assistant_message", text: "during replay" });
      expect((await store.fetchCommitted("live", { limit: 1 })).rows[0].item).toMatchObject({
        text: "during replay",
      });
      expect(await store.getLastAssistantMessage("live")).toBe("during replay");
      await store.flushIndex("live");
    } finally {
      release?.();
      rmSync(directory, { recursive: true, force: true });
    }
  });
});

test("discarding a retained store releases its metadata charge", async () => {
  const { JournalHistoryCache } = await import("./history-load.js");
  const directory = mkdtempSync(join(tmpdir(), "timeline-retained-charge-"));
  const cache = new JournalHistoryCache(1024 * 1024);
  const store = new FileAgentTimelineStore(directory, { historyCache: cache });
  try {
    await store.appendCommitted("agent", { type: "user_message", text: "retained" });
    await store.retainAgent("agent");
    await store.commitRetention("agent");
    expect((await store.fetchRetained("agent"))?.rows[0].item).toMatchObject({ text: "retained" });
    expect(cache.bytes).toBeGreaterThan(0);
    expect(await store.purgeAgent("agent")).toEqual({ purged: true });
    expect(cache.bytes).toBe(0);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("an unloaded journal does not retain decoded payloads in its metadata cache", () => {
  const directory = mkdtempSync(join(tmpdir(), "timeline-payload-memory-"));
  const agentId = "payload-memory";
  const file = join(directory, createHash("sha256").update(agentId).digest("hex") + ".jsonl");
  try {
    writeFileSync(file, JSON.stringify({ version: 1, agentId, epoch: randomUUID() }) + "\n");
    const payload = "x".repeat(256 * 1024);
    for (let seq = 1; seq <= 500; seq++)
      appendFileSync(
        file,
        JSON.stringify({
          op: "append",
          rows: [
            {
              seq,
              timestamp: "2026-10-17T00:00:00.000Z",
              item: { type: "user_message", text: `${seq}${payload}` },
            },
          ],
        }) + "\n",
      );
    const source = new URL("./file-agent-timeline-store.ts", import.meta.url).href;
    const child = spawnSync(
      process.execPath,
      [
        "--expose-gc",
        "--import",
        "tsx",
        "--input-type=module",
        "-e",
        `
      import {FileAgentTimelineStore} from ${JSON.stringify(source)};
      const store = new FileAgentTimelineStore(${JSON.stringify(directory)});
      await new Promise(setImmediate); global.gc(); global.gc();
      const before = process.memoryUsage();
      const seq = await store.getLatestCommittedSeq(${JSON.stringify(agentId)});
      await new Promise(setImmediate); global.gc(); global.gc();
      const after = process.memoryUsage();
      console.log(JSON.stringify({seq, retained: after.heapUsed - before.heapUsed + Math.max(0, after.external - before.external)}));
    `,
      ],
      { encoding: "utf8" },
    );
    expect(child.status, child.stderr).toBe(0);
    const result = z
      .object({ seq: z.number(), retained: z.number() })
      .parse(JSON.parse(child.stdout));
    expect(result.seq).toBe(500);
    // The input exceeds 125 MiB. Metadata must not keep its message strings alive.
    expect(result.retained).toBeLessThan(16 * 1024 * 1024);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("commits and replays a large projected seed without repeated rebuilds", async () => {
  const directory = mkdtempSync(join(tmpdir(), "timeline-projected-seed-"));
  const count = 30_000;
  try {
    const rows = Array.from({ length: count }, (_, index) => ({
      seq: index + 1,
      timestamp: "2026-10-17T00:00:00.000Z",
      item: { type: "user_message" as const, text: `row ${index + 1}` },
      seqStart: index + 1,
      seqEnd: index + 1,
      sourceSeqRanges: [{ startSeq: index + 1, endSeq: index + 1 }],
      collapsed: [],
    }));
    const writer = new FileAgentTimelineStore(directory);
    await writer.bulkInsert("agent", rows);
    await writer.flushIndex("agent");
    const reopened = new FileAgentTimelineStore(directory);
    expect(await reopened.getLatestCommittedSeq("agent")).toBe(count);
    expect(
      (await reopened.fetchCommitted("agent", { limit: 3 })).rows.map((row) => row.item),
    ).toEqual(rows.slice(-3).map((row) => row.item));
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("a page integrity failure fences later writes to that journal", async () => {
  const directory = mkdtempSync(join(tmpdir(), "timeline-read-fence-"));
  const store = new FileAgentTimelineStore(directory);
  try {
    await store.appendCommitted("agent", { type: "user_message", text: "seed" });
    await store.flushIndex("agent");
    const file = join(directory, readdirSync(directory).find((name) => name.endsWith(".jsonl"))!);
    const original = readFileSync(file, "utf8");
    const corrupted = original.replace('"op":"append"', '"op":"broken"');
    expect(corrupted.length).toBe(original.length);
    writeFileSync(file, corrupted);
    await expect(store.fetchCommitted("agent")).rejects.toThrow();
    await expect(
      store.appendCommitted("agent", { type: "user_message", text: "must not append" }),
    ).rejects.toThrow();
    expect(readFileSync(file, "utf8")).toBe(corrupted);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("a page above one MiB completes while the replay lane is occupied", async () => {
  const { historyLoadBudget } = await import("./history-load.js");
  const directory = mkdtempSync(join(tmpdir(), "timeline-large-page-priority-"));
  const store = new FileAgentTimelineStore(directory);
  let release: (() => void) | undefined;
  try {
    const output = "x".repeat(64 * 1024);
    for (let index = 0; index < 20; index++)
      await store.appendCommitted("agent", {
        type: "tool_call",
        callId: `call-${index}`,
        name: "Bash",
        status: "completed",
        error: null,
        detail: { type: "shell", command: "synthetic", output },
      });
    await store.flushIndex("agent");
    release = await historyLoadBudget.acquire(Number.MAX_SAFE_INTEGER);
    const page = await store.fetchCommitted("agent", { limit: 20 });
    expect(page.rows).toHaveLength(20);
    expect(JSON.stringify(page.rows).length).toBeGreaterThan(1024 * 1024);
  } finally {
    release?.();
    rmSync(directory, { recursive: true, force: true });
  }
});

async function measureTimelineTail(wholeTurns: boolean) {
  const fixture = fileURLToPath(
    new URL("./test-utils/timeline-responsiveness.ts", import.meta.url),
  );
  const { stdout, stderr } = await promisify(execFile)(
    process.execPath,
    ["--expose-gc", "--import", "tsx", fixture, String(wholeTurns)],
    { timeout: 15_000 },
  );
  process.stderr.write(stderr);
  return JSON.parse(stdout) as {
    result: ReturnType<InMemoryAgentTimelineStore["fetch"]>;
    blockingMs: number;
  };
}

it("excludes unrelated test-runner CPU from the timeline fetch budget", async () => {
  let unrelatedWork: ReturnType<typeof setImmediate>;
  const burnCpu = () => {
    const threadCpuUsage: (previous?: NodeJS.CpuUsage) => NodeJS.CpuUsage = Reflect.get(
      process,
      "threadCpuUsage",
    );
    const start = threadCpuUsage();
    let elapsed: NodeJS.CpuUsage;
    do {
      elapsed = threadCpuUsage(start);
    } while (elapsed.user + elapsed.system < 80_000);
    unrelatedWork = setImmediate(burnCpu);
  };
  unrelatedWork = setImmediate(burnCpu);
  try {
    const { result: tail, blockingMs } = await measureTimelineTail(false);
    expect(tail.rows).toHaveLength(200);
    expect(tail.startSeq).toBe(99_801);
    expect(tail.endSeq).toBe(100_000);
    expect(blockingMs).toBeLessThan(50);
  } finally {
    clearImmediate(unrelatedWork);
  }
});

it.each([false, true])(
  "serves tail 200 from 100,000 retained rows without stalling the loop (wholeTurns=%s)",
  async (wholeTurns) => {
    const { result: tail, blockingMs } = await measureTimelineTail(wholeTurns);
    expect(tail.rows).toHaveLength(200);
    expect(tail.startSeq).toBe(99_801);
    expect(tail.endSeq).toBe(100_000);
    expect(blockingMs).toBeLessThan(50);
  },
);

it("matches the previous reprojecting selector on seeded randomized timelines", () => {
  let seed = 0x76aabbcc;
  const random = (bound: number) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor((seed / 0x1_0000_0000) * bound);
  };
  for (let scenario = 0; scenario < 100; scenario++) {
    const store = new InMemoryAgentTimelineStore();
    store.initialize("a", { epoch: "e" });
    for (let seq = 1; seq <= 100; seq++) {
      const identity = String(random(8));
      const text = String(seq);
      const items: AgentTimelineItem[] = [
        { type: "user_message", text },
        { type: "assistant_message", text },
        { type: "assistant_message", text, messageId: identity },
        { type: "reasoning", text },
        {
          type: "tool_call",
          callId: identity,
          name: "shell",
          status: "running",
          error: null,
          detail: { type: "plain_text", label: text },
        },
        {
          type: "plugin",
          id: identity,
          pluginId: "test",
          kind: "state",
          version: 1,
          data: { text },
        },
      ];
      store.append("a", items[random(items.length)], { turnId: String(random(3)) });
    }
    // Include rehydration of already-projected rows, with non-monotonic seqEnd.
    store.initialize("b", { rows: store.getRows("a"), epoch: "e" });
    for (const agentId of ["a", "b"]) {
      assertSelectionMatchesReference(store, agentId);
      store.append(agentId, { type: "assistant_message", text: "later" });
      assertSelectionMatchesReference(store, agentId);
    }
  }
});

function assertSelectionMatchesReference(store: InMemoryAgentTimelineStore, agentId: string): void {
  for (const direction of ["tail", "before", "after"] as const) {
    for (const limit of [0, 1, 7, 200]) {
      for (const cursorSeq of [0, 1, 25, 50, 99, 100, 150]) {
        const actual = store.fetch(agentId, {
          direction,
          limit,
          cursor: { epoch: "e", seq: cursorSeq },
        });
        const expected = selectReferenceProjectedTimelinePage({
          rows: store.getRows(agentId),
          bounds: actual.window,
          direction,
          limit,
          cursorSeq,
        });
        expect({
          ...expected,
          entries: undefined,
          rows: expected.entries.map((entry) => Object.assign({ seq: entry.seqEnd }, entry)),
        }).toEqual({
          entries: undefined,
          rows: actual.rows,
          startSeq: actual.startSeq,
          endSeq: actual.endSeq,
          hasOlder: actual.hasOlder,
          hasNewer: actual.hasNewer,
        });
      }
    }
  }
}

it("continues a scroll across appends and lifecycle collapse without losing source coverage", () => {
  const store = new InMemoryAgentTimelineStore();
  store.initialize("a", { epoch: "e" });
  const tool: AgentTimelineItem = {
    type: "tool_call",
    callId: "t",
    name: "shell",
    status: "running",
    error: null,
    detail: { type: "plain_text", label: "work" },
  };
  store.append("a", tool);
  for (let seq = 2; seq <= 5; seq++) store.append("a", { type: "user_message", text: String(seq) });
  const first = store.fetch("a", { direction: "after", cursor: { epoch: "e", seq: 0 }, limit: 2 });
  expect(first.endSeq).toBe(2);
  store.append("a", { ...tool, status: "completed" });
  store.append("a", { type: "assistant_message", text: "Done" });
  expect(first.rows[0].item).toMatchObject({ status: "running" });
  const second = store.fetch("a", {
    direction: "after",
    cursor: { epoch: "e", seq: first.endSeq! },
    limit: 2,
  });
  expect(second.rows.map((row) => row.seqStart)).toEqual([3, 4]);
  expect(second.endSeq).toBe(4);
  const third = store.fetch("a", {
    direction: "after",
    cursor: { epoch: "e", seq: second.endSeq! },
    limit: 2,
  });
  expect(third.rows.map((row) => row.seqStart)).toEqual([1, 5]);
  expect(third.rows[0].item).toMatchObject({ status: "completed" });
  expect(third.endSeq).toBe(6);
  const last = store.fetch("a", {
    direction: "after",
    cursor: { epoch: "e", seq: third.endSeq! },
    limit: 2,
  });
  expect(last.rows.map((row) => row.item)).toEqual([{ type: "assistant_message", text: "Done" }]);
  expect(last.endSeq).toBe(7);
  expect(last.hasNewer).toBe(false);
});
