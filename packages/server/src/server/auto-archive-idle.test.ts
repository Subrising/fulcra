import { describe, expect, test, vi } from "vitest";

import type { StoredAgentRecord } from "./agent/agent-storage.js";
import {
  DONE_IDLE_MS,
  archiveHours,
  confirmedWorker,
  openLedgerTextOf,
  pickAutoArchive,
  runAutoArchivePass,
  type AutoArchiveCandidate,
  type AutoArchiveInput,
  type AutoArchiveOutcome,
} from "./auto-archive-idle.js";
import { parseOpenRows } from "./ledger-items.js";
import { createTestLogger } from "../test-utils/test-logger.js";

const NOW = Date.parse("2026-10-21T12:00:00.000Z");
const HOUR = 3_600_000;

function record(id: string, overrides: Partial<StoredAgentRecord> = {}): StoredAgentRecord {
  const at = new Date(NOW - 25 * HOUR).toISOString();
  return {
    id,
    provider: "claude",
    cwd: "/tmp",
    createdAt: at,
    updatedAt: at,
    labels: {},
    lastStatus: "closed",
    ...overrides,
  } as StoredAgentRecord;
}

function input(
  records: StoredAgentRecord[],
  extra: Partial<AutoArchiveInput> = {},
): AutoArchiveInput {
  return {
    records,
    now: NOW,
    closedAfterHours: 24,
    lifecycleOf: () => null,
    lastMessageOf: () => null,
    openLedgerText: "",
    ...extra,
  };
}

test("archive needs explicit opt-in and never shortens the 24 hour guard", () => {
  expect(archiveHours()).toBe(0);
  expect(archiveHours({ autoArchiveClosedAfterHours: 48 })).toBe(0);
  expect(archiveHours({ autoArchiveFinishedWorkers: true, autoArchiveClosedAfterHours: 1 })).toBe(
    24,
  );
  expect(archiveHours({ autoArchiveFinishedWorkers: true, autoArchiveClosedAfterHours: 0 })).toBe(
    0,
  );
});

test("only a delivered current turn to the worker's lead counts", () => {
  const worker = record("worker", {
    lastSettledTurnId: "current",
    labels: { "fulcra.reports-to": "parent" },
    finishNotice: {
      messageId: "m",
      owner: "native",
      turnId: "current",
      status: "delivered",
      reason: "finished",
      endedAt: NOW - 2 * HOUR,
      parentId: "parent",
    },
  });
  expect(confirmedWorker(worker)).toBe(true);
  for (const change of [
    { lastSettledTurnId: "new" },
    { resumeOnStartup: true },
    { internal: true },
    { lastUserMessageAt: new Date(NOW).toISOString() },
    { owner: {} },
    { labels: { "fulcra.reports-to": "other" } },
    { previousFinishNotices: [{ status: "pending" }] },
    { finishNotice: { ...worker.finishNotice, status: "pending" } },
    ...["prime", "planning", "owner", "lead", "orchestration"].map((role) => ({
      labels: { ...worker.labels, "fulcra.role": role },
    })),
    { labels: { ...worker.labels, "fulcra.seat": "main-assistant" } },
  ]) {
    expect(confirmedWorker({ ...worker, ...change } as StoredAgentRecord)).toBe(false);
  }
});

describe("pickAutoArchive closed sessions", () => {
  test("a closed session idle for 24 h is due", () => {
    expect(pickAutoArchive(input([record("a")]))).toEqual([
      { id: "a", reason: "closed-idle", lastUserMessageAt: null },
    ]);
  });
  test("a closed session idle for less than 24 h is not due", () => {
    const recent = record("a", { updatedAt: new Date(NOW - 2 * HOUR).toISOString() });
    expect(pickAutoArchive(input([recent]))).toEqual([]);
  });
  test("an unloaded idle session left by a restart is closed and due after 24 h (FU-498)", () => {
    const reopened = record("a", { lastStatus: "idle" });
    const cutOff = record("b", {
      lastStatus: "idle",
      interruptedTurn: { previousStatus: "running", detectedAt: "x", bootId: "y" },
    } as Partial<StoredAgentRecord>);
    expect(pickAutoArchive(input([reopened, cutOff]))).toEqual([
      { id: "a", reason: "closed-idle", lastUserMessageAt: null },
    ]);
    expect(pickAutoArchive(input([reopened], { lifecycleOf: () => "idle" }))).toEqual([]);
  });
  test("0 hours turns the closed rule off", () => {
    expect(pickAutoArchive(input([record("a")], { closedAfterHours: 0 }))).toEqual([]);
  });
  test.each([
    ["lead role", { "fulcra.role": "lead" }],
    ["owner role", { "fulcra.role": "owner" }],
    ["main assistant seat", { "fulcra.seat": "main-assistant" }],
    ["hold label", { "fulcra.hold": "done" }],
  ])("never archives a %s", (_name, labels) => {
    expect(pickAutoArchive(input([record("a", { labels })]))).toEqual([]);
  });
  test("never archives a session named by an open ledger row", () => {
    const text = openLedgerTextOf([
      { project: "p", id: "FU-1", owner: "abcdef12-0000", status: "OPEN" },
    ]);
    const kept = record("abcdef12-1111-2222-3333-444444444444");
    expect(pickAutoArchive(input([kept], { openLedgerText: text }))).toEqual([]);
  });
  test("never archives a session with a live process", () => {
    expect(pickAutoArchive(input([record("a")], { lifecycleOf: () => "idle" }))).toEqual([]);
  });
});

describe("pickAutoArchive protections", () => {
  test("never archives a session with any seat label", () => {
    expect(
      pickAutoArchive(input([record("a", { labels: { "fulcra.seat": "reviewer" } })])),
    ).toEqual([]);
  });
  test("never archives a session that another session reports to", () => {
    const lead = record("lead-id");
    const worker = record("w", { labels: { "fulcra.reports-to": "lead-id@server-1" } });
    expect(pickAutoArchive(input([lead, worker])).map((c) => c.id)).toEqual(["w"]);
  });
  test("never archives a worker with a pending host-link notice", () => {
    expect(pickAutoArchive(input([record("a")], { protectedIds: new Set(["a"]) }))).toEqual([]);
  });
  test("a closed session whose finish notice has not reached the lead is kept", () => {
    const notice = {
      parentId: "p",
      owner: "report-up",
      status: "pending",
      messageId: "m",
    } as const;
    expect(pickAutoArchive(input([record("a", { finishNotice: notice })]))).toEqual([]);
    const delivered = { ...notice, status: "delivered" } as const;
    expect(pickAutoArchive(input([record("a", { finishNotice: delivered })]))).toHaveLength(1);
  });
});

describe("pickAutoArchive finished workers", () => {
  const delivered = (endedAt: number) =>
    ({ parentId: "p", owner: "report-up", status: "delivered", messageId: "m", endedAt }) as const;
  const worker = (overrides: Partial<StoredAgentRecord> = {}) =>
    record("w", {
      lastStatus: "idle",
      updatedAt: new Date(NOW - DONE_IDLE_MS - 1000).toISOString(),
      finishNotice: delivered(NOW - DONE_IDLE_MS - 2000),
      ...overrides,
    });
  const idle = { lifecycleOf: () => "idle", lastMessageOf: () => "DONE all merged" };

  test("a DONE worker whose lead got the notice is due after 30 minutes", () => {
    expect(pickAutoArchive(input([worker()], idle))).toEqual([
      { id: "w", reason: "done-idle", lastUserMessageAt: null },
    ]);
  });
  test("it waits when the idle time is under 30 minutes", () => {
    const fresh = worker({ updatedAt: new Date(NOW - 60_000).toISOString() });
    expect(pickAutoArchive(input([fresh], idle))).toEqual([]);
  });
  test("it waits when the lead has not received the notice", () => {
    const pending = worker({ finishNotice: { ...delivered(0), status: "pending" } });
    expect(pickAutoArchive(input([pending], idle))).toEqual([]);
  });
  test("it waits when the lead sent new work after the finish", () => {
    const more = worker({ lastUserMessageAt: new Date(NOW - 1000).toISOString() });
    expect(pickAutoArchive(input([more], idle))).toEqual([]);
  });
  test("it waits when the last message is not DONE", () => {
    const blocked = { ...idle, lastMessageOf: () => "BLOCKED no key" };
    expect(pickAutoArchive(input([worker()], blocked))).toEqual([]);
  });
  test("a lead is never archived this way", () => {
    const lead = worker({ labels: { "fulcra.role": "lead" } });
    expect(pickAutoArchive(input([lead], idle))).toEqual([]);
  });
});

describe("FU-752 protection", () => {
  const delivered = (endedAt: number) =>
    ({ parentId: "p", owner: "report-up", status: "delivered", messageId: "m", endedAt }) as const;
  const doneWorker = () =>
    record("9e44c406-aaaa-bbbb-cccc-dddddddddddd", {
      lastStatus: "idle",
      updatedAt: new Date(NOW - DONE_IDLE_MS - 1000).toISOString(),
      finishNotice: delivered(NOW - DONE_IDLE_MS - 2000),
    });
  const base = (extra: object = {}) => ({
    logger: createTestLogger(),
    loadedRecords: () => [doneWorker()],
    lifecycleOf: () => "idle",
    lastMessageOf: () => "DONE merged",
    readOpenLedgerRows: async () => [],
    closedAfterHours: () => 24,
    now: () => NOW,
    ...extra,
  });

  test("a done-idle worker is archived when nothing protects it", async () => {
    const archive = vi.fn().mockResolvedValue("archived");
    expect(await runAutoArchivePass({ ...base(), archive })).toBe(doneWorker().id);
  });
  test("a done-idle worker with a pending heartbeat is not archived", async () => {
    const archive = vi.fn().mockResolvedValue("archived");
    const scheduledAgentIds = async () => new Set([doneWorker().id]);
    expect(await runAutoArchivePass({ ...base({ scheduledAgentIds }), archive })).toBeNull();
    expect(archive).not.toHaveBeenCalled();
  });
  test("a worker named only in the item text of an open row of another project is not archived", async () => {
    const archive = vi.fn().mockResolvedValue("archived");
    const readOpenLedgerRows = async () => [
      {
        project: "cmg",
        id: "CMG-3",
        owner: "CMG lead",
        status: "IN PROGRESS",
        sessionRefs: ["9e44c406"],
      },
    ];
    expect(await runAutoArchivePass({ ...base({ readOpenLedgerRows }), archive })).toBeNull();
  });
});

describe("parseOpenRows session refs", () => {
  test("collects full and short session ids from the whole row, and skips closed rows", () => {
    const text = [
      "| CMG-3 | wait for 9E44C406 to finish | build | CMG lead | IN PROGRESS | a7c883e5-1111-2222-3333-444444444444 | x |",
      "| CMG-4 | old 11111111 | build | lead | DONE | | |",
    ].join("\n");
    const rows = parseOpenRows("cmg", text);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.sessionRefs).toEqual(["9e44c406", "a7c883e5-1111-2222-3333-444444444444"]);
    expect(openLedgerTextOf(rows)).toContain("9e44c406");
  });
});

describe("runAutoArchivePass", () => {
  const deps = (
    archive: (candidate: AutoArchiveCandidate) => Promise<AutoArchiveOutcome>,
    records: StoredAgentRecord[],
  ) => ({
    logger: createTestLogger(),
    loadedRecords: () => records,
    lifecycleOf: () => null,
    lastMessageOf: () => null,
    readOpenLedgerRows: async () => [],
    closedAfterHours: () => 24,
    archive,
    now: () => NOW,
  });

  test("archive guard skips protected sessions quietly", async () => {
    const { ArchiveRefusal } = await import("./agent/archive-guard.js");
    const scan = deps(async () => {
      throw new ArchiveRefusal(["lead"]);
    }, [record("a")]);
    const warnings = vi.spyOn(scan.logger, "warn");
    await runAutoArchivePass(scan);
    await runAutoArchivePass(scan);
    expect(warnings).not.toHaveBeenCalled();
  });
  test("archives one session per pass, the longest idle first", async () => {
    const archive = vi.fn().mockResolvedValue("archived");
    const older = record("old", { updatedAt: new Date(NOW - 80 * HOUR).toISOString() });
    expect(await runAutoArchivePass(deps(archive, [record("new"), older]))).toBe("old");
    expect(archive).toHaveBeenCalledTimes(1);
  });
  test("a failed archive is logged and returns null", async () => {
    const failing = async (): Promise<AutoArchiveOutcome> => {
      throw new Error("Archive refused");
    };
    expect(await runAutoArchivePass(deps(failing, [record("a")]))).toBeNull();
  });
  test("a refused session does not stop the next candidate, and is not retried until it changes", async () => {
    const refused = new Map<string, string>();
    const stuck = record("stuck", { updatedAt: new Date(NOW - 90 * HOUR).toISOString() });
    const next = record("next", { updatedAt: new Date(NOW - 40 * HOUR).toISOString() });
    const archive = vi.fn(async ({ id }: AutoArchiveCandidate): Promise<AutoArchiveOutcome> => {
      if (id === "stuck") throw new Error("Archive refused: live workers");
      return "archived";
    });
    expect(await runAutoArchivePass({ ...deps(archive, [stuck, next]), refused })).toBe("next");
    archive.mockClear();
    expect(await runAutoArchivePass({ ...deps(archive, [stuck, next]), refused })).toBe("next");
    expect(archive).toHaveBeenCalledTimes(1);
    const changed = { ...stuck, updatedAt: new Date(NOW - 50 * HOUR).toISOString() };
    archive.mockClear();
    await runAutoArchivePass({ ...deps(archive, [changed]), refused });
    expect(archive).toHaveBeenCalledWith(expect.objectContaining({ id: "stuck" }));
  });
  test("a busy session is skipped without being marked refused", async () => {
    const refused = new Map<string, string>();
    const busy = vi.fn(async (): Promise<AutoArchiveOutcome> => "skipped");
    expect(await runAutoArchivePass({ ...deps(busy, [record("a")]), refused })).toBeNull();
    expect(refused.size).toBe(0);
  });
});
test("archive guard logs a missing ledger directory once across idle scans", async () => {
  const { watchFinishedWorkers } = await import("./auto-archive-idle.js");

  const logger = createTestLogger();
  const warn = vi.spyOn(logger, "warn");
  const root = process.cwd() + "/absent-guard-ledger";
  vi.stubEnv("FULCRA_LEDGER_DIR", root);
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
  const timer = vi.spyOn(globalThis, "setInterval");
  const archiveIdleWorker = vi.fn().mockResolvedValue("archived");
  const endedAt = Date.now() - 48 * HOUR;
  const candidate = record("worker", {
    labels: { "fulcra.reports-to": "p" },
    lastStatus: "idle",
    updatedAt: new Date(endedAt).toISOString(),
    lastSettledTurnId: "turn",
    finishNotice: {
      parentId: "p",
      owner: "report-up",
      status: "delivered",
      messageId: "m",
      reason: "finished",
      turnId: "turn",
      endedAt,
      armedAt: endedAt,
    },
  });
  const stop = watchFinishedWorkers({
    logger,
    manager: {
      archiveIdleWorker,
      getLastAssistantMessage: async () => "DONE merged",
      getAgent: () => null,
    } as unknown as Parameters<typeof watchFinishedWorkers>[0]["manager"],
    storage: { listActive: async () => [candidate] } as unknown as Parameters<
      typeof watchFinishedWorkers
    >[0]["storage"],
    hours: 24,
    protectedIds: async () => new Set(),
  });
  try {
    const scan = timer.mock.calls[0]![0] as () => Promise<void>;
    await scan();
    await scan();
    expect(archiveIdleWorker).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledExactlyOnceWith(expect.stringContaining(root));
    vi.stubEnv("FULCRA_LEDGER_DIR", process.cwd() + "/package.json");
    await scan();
    await scan();
    expect(warn).toHaveBeenCalledTimes(2);
    expect(warn).toHaveBeenLastCalledWith(expect.stringContaining("Cannot list project ledgers"));
    expect(archiveIdleWorker).not.toHaveBeenCalled();
  } finally {
    stop();
    timer.mockRestore();
    vi.useRealTimers();
    vi.unstubAllEnvs();
  }
});
