import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createTempDirSync, removeTempDirSync } from "../../test-utils/temp-dir.js";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  HANDOFF_MS,
  INTERRUPTED_RESUME_PROMPT,
  INTERRUPTED_SETTLE_MS,
  LimitResumeService,
  MAX_CHAIN,
  NETWORK_BACKOFF_MS,
  NETWORK_RESUME_PROMPT,
  RESUME_PROMPT,
  STAGGER_MS,
  limitResumeFilePath,
  type LimitResumeAgent,
  type LimitResumeEvent,
} from "./service.js";

const T0 = Date.parse("2026-10-03T10:00:00Z");
const failed = (agentId: string, error: string, turnId = "t1"): LimitResumeEvent => ({
  type: "agent_stream",
  agentId,
  event: { type: "turn_failed", error, turnId },
});
const completed = (agentId: string, turnId = "t1"): LimitResumeEvent => ({
  type: "agent_stream",
  agentId,
  event: { type: "turn_completed", turnId },
});
const userMessage = (agentId: string): LimitResumeEvent => ({
  type: "agent_stream",
  agentId,
  event: { type: "timeline", item: { type: "user_message" } },
});
const started = (agentId: string): LimitResumeEvent => ({
  type: "agent_stream",
  agentId,
  event: { type: "turn_started" },
});

describe("LimitResumeService", () => {
  let home: string;
  let enabled: boolean;
  let agents: Map<string, LimitResumeAgent>;
  let lastMessage: Map<string, string | null>;
  let sent: Array<{ agentId: string; prompt: string; at: number }>;
  let markers: Map<string, string | null>;
  let onMarker: ((id: string, at: string | null) => Promise<void> | void) | null;
  let getAgentDelay: Promise<void> | null;
  /** Sessions not loaded yet: like a fresh daemon, getAgent reads only the stored record until a resume loads them. */
  let unloaded: Set<string>;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(T0);
    home = createTempDirSync("limit-resume-");
    enabled = true;
    agents = new Map();
    lastMessage = new Map();
    sent = [];
    markers = new Map();
    onMarker = null;
    getAgentDelay = null;
    unloaded = new Set();
  });
  afterEach(() => {
    vi.useRealTimers();
    removeTempDirSync(home);
  });

  const skip = vi.fn();
  const make = (
    usageOnly = false,
    onNetworkStop?: (id: string, key: string, kind: "legacy" | "failed" | "finished") => void,
  ) =>
    new LimitResumeService({
      usageOnly,
      onNetworkStop,
      onSkip: skip,
      paseoHome: home,
      isEnabled: () => enabled,
      captureBinding: (id) => agents.get(id)?.binding ?? null,
      getAgent: async (id, forResume) => {
        if (getAgentDelay) await getAgentDelay;
        const agent = agents.get(id);
        if (!agent) return null;
        if (forResume) unloaded.delete(id);
        if (!unloaded.has(id)) return agent;
        const stored: LimitResumeAgent = {
          labels: agent.labels,
          archived: agent.archived,
          busy: false,
          unscopedResumeAllowed: false,
          binding: null,
          stored: true,
        };
        return stored;
      },
      getLastAssistantMessage: async (id) => lastMessage.get(id) ?? null,
      setMarker: async (id, at) => {
        markers.set(id, at);
        await onMarker?.(id, at);
      },
      sendResume: async (agentId, prompt, stillWanted, consume) => {
        if (!stillWanted()) return;
        consume();
        sent.push({ agentId, prompt, at: Date.now() });
      },
      onError: (e) => {
        throw e;
      },
      random: () => 0,
    });
  const idle = (): LimitResumeAgent => ({
    labels: {},
    archived: false,
    busy: false,
    unscopedResumeAllowed: true,
    binding: `v1:${"a".repeat(64)}`,
  });
  const resetIn = (ms: number) => `usage limit reached|${Math.floor((Date.now() + ms) / 1000)}`;
  const queued = () =>
    (JSON.parse(readFileSync(limitResumeFilePath(home), "utf8")) as { entries: unknown[] }).entries;

  it("resumes a limit-stopped session after the reset plus the controller's window, and only once", async () => {
    agents.set("a", idle());
    const svc = make();
    svc.start();
    await svc.onAgentEvent(failed("a", resetIn(60 * 60_000)));
    const due = T0 + 3_600_000 + HANDOFF_MS;
    expect(markers.get("a")).toBe(new Date(due).toISOString());

    await vi.advanceTimersByTimeAsync(3_600_000 + HANDOFF_MS - 1_000);
    expect(sent).toEqual([]);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(sent).toEqual([{ agentId: "a", prompt: RESUME_PROMPT, at: due }]);
    expect(markers.get("a")).toBeNull();

    await vi.advanceTimersByTimeAsync(3 * 3_600_000);
    expect(sent).toHaveLength(1);
  });

  describe("detection", () => {
    it("queues the Claude CLI's failed-turn wording with its named zone", async () => {
      agents.set("a", idle());
      const svc = make();
      svc.start();
      await svc.onAgentEvent(
        failed("a", "You've hit your session limit · resets 12:50am (Australia/Brisbane)"),
      );
      // 12:50am Brisbane (UTC+10) is 14:50Z; the clock now is 10:00Z the same day.
      expect(svc.pendingResumeAt("a")).toBe(Date.parse("2026-10-03T14:50:00Z") + HANDOFF_MS);
    });

    it("queues a turn that completed on the CLI's limit line (weekly dated form too)", async () => {
      agents.set("a", idle());
      const svc = make();
      svc.start();
      lastMessage.set(
        "a",
        "You've hit your weekly limit · resets Oct 6 at 8am (Australia/Brisbane)",
      );
      await svc.onAgentEvent(completed("a"));
      expect(svc.pendingResumeAt("a")).toBe(Date.parse("2026-10-05T22:00:00Z") + HANDOFF_MS);
    });

    it("reads Codex's stated reset instead of falling back to a 15 minute retry", async () => {
      agents.set("a", idle());
      const svc = make();
      svc.start();
      const stated = new Date(T0 + 5 * 3_600_000);
      const text = `Usage limit reached. Try again at ${stated.toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
      })}.`;
      await svc.onAgentEvent(failed("a", text));
      const at = svc.pendingResumeAt("a") ?? 0;
      // Within the minute resolution of the printed time, nowhere near 15 minutes.
      expect(Math.abs(at - (T0 + 5 * 3_600_000 + HANDOFF_MS))).toBeLessThan(60_000);
    });

    it("ignores prose that merely mentions a limit, and failures that are not limits", async () => {
      agents.set("a", idle());
      const svc = make();
      svc.start();
      lastMessage.set("a", "Done. Note the API usage limit reached|1760000000 string in the docs.");
      await svc.onAgentEvent(completed("a"));
      lastMessage.set("a", "I wrote the rate limiter.\nYou've hit your session limit · resets 3pm");
      await svc.onAgentEvent(completed("a", "t2"));
      await svc.onAgentEvent(failed("a", "Tool crashed", "t3"));
      expect(svc.pendingResumeAt("a")).toBeNull();
    });
  });

  describe("races", () => {
    it("keeps one entry and sends one resume when the same stop is delivered twice at once", async () => {
      agents.set("a", idle());
      const svc = make();
      svc.start();
      const event = failed("a", resetIn(60_000), "same-turn");
      await Promise.all([svc.onAgentEvent(event), svc.onAgentEvent(event)]);
      expect(queued()).toHaveLength(1);
      await vi.advanceTimersByTimeAsync(10 * 60_000);
      expect(sent).toHaveLength(1);
    });

    it("drops a stop whose admission was overtaken by a newer turn", async () => {
      agents.set("a", idle());
      const svc = make();
      svc.start();
      let release: () => void = () => {};
      getAgentDelay = new Promise((resolve) => (release = resolve));
      const admission = svc.onAgentEvent(failed("a", resetIn(60_000)));
      await vi.advanceTimersByTimeAsync(0);
      // The epoch moves synchronously; the cancel itself queues behind the admission, which is still waiting.
      const newerTurn = svc.onAgentEvent(started("a"));
      release();
      await Promise.all([admission, newerTurn]);
      await vi.advanceTimersByTimeAsync(10 * 60_000);
      expect(svc.pendingResumeAt("a")).toBeNull();
      expect(sent).toEqual([]);
    });

    it("does not send when the toggle is turned off while agent lookup awaits", async () => {
      agents.set("a", idle());
      const svc = make();
      svc.start();
      await svc.onAgentEvent(failed("a", resetIn(60_000)));
      let release = () => {};
      getAgentDelay = new Promise<void>((resolve) => (release = resolve));
      vi.advanceTimersByTime(60_000 + HANDOFF_MS);
      await Promise.resolve();
      enabled = false;
      release();
      await vi.advanceTimersByTimeAsync(1_000);
      expect(sent).toEqual([]);
    });

    it("does not send when a user turn started and finished after the stop", async () => {
      agents.set("a", idle());
      const svc = make();
      svc.start();
      await svc.onAgentEvent(failed("a", resetIn(60_000)));
      await svc.onAgentEvent(started("a"));
      await svc.onAgentEvent(completed("a", "t-user"));
      await vi.advanceTimersByTimeAsync(10 * 60_000);
      expect(sent).toEqual([]);
    });
  });

  describe("one recovery owner", () => {
    it("leaves controller-owned stops to the controller", async () => {
      agents.set("a", { ...idle(), unscopedResumeAllowed: false });
      const svc = make();
      svc.start();
      await svc.onAgentEvent(failed("a", resetIn(60 * 60_000)));
      expect(svc.pendingResumeAt("a")).toBeNull();
      await vi.advanceTimersByTimeAsync(4_000_000);
      expect(sent).toEqual([]);
      expect(markers.has("a")).toBe(false);
    });
    it("rechecks ownership at reset without a competing-owner delay", async () => {
      agents.set("a", idle());
      const svc = make();
      svc.start();
      await svc.onAgentEvent(failed("a", resetIn(60 * 60_000)));
      expect(svc.pendingResumeAt("a")).toBe(T0 + 3_600_000);
      await vi.advanceTimersByTimeAsync(3_599_000);
      expect(sent).toEqual([]);
      agents.get("a")!.unscopedResumeAllowed = false;
      await vi.advanceTimersByTimeAsync(2_000);
      expect(sent).toEqual([]);
      expect(svc.pendingResumeAt("a")).toBeNull();
      expect(markers.get("a")).toBeNull();
    });
  });

  it("does not queue or resume when the toggle is off", async () => {
    agents.set("a", idle());
    enabled = false;
    const svc = make();
    svc.start();
    await svc.onAgentEvent(failed("a", resetIn(60_000)));
    await vi.advanceTimersByTimeAsync(10 * 60_000);
    expect(sent).toEqual([]);

    enabled = true;
    await svc.onAgentEvent(failed("a", resetIn(60_000), "t2"));
    enabled = false;
    await vi.advanceTimersByTimeAsync(10 * 60_000);
    expect(sent).toEqual([]);
    expect(svc.pendingResumeAt("a")).toBeNull();
  });

  it("honours the per-session opt-out, archived and busy sessions", async () => {
    agents.set("opt", { ...idle(), labels: { "fulcra.limit-resume": "off" } });
    agents.set("busy", idle());
    const svc = make();
    svc.start();
    await svc.onAgentEvent(failed("opt", resetIn(60_000)));
    await svc.onAgentEvent(failed("busy", resetIn(60_000)));
    agents.set("busy", { ...idle(), busy: true });
    await vi.advanceTimersByTimeAsync(10 * 60_000);
    expect(sent).toEqual([]);
  });

  it("audit 06 usage recovery does not own network failures or running records", async () => {
    agents.set("a", idle());
    const svc = make(true);
    svc.start();
    await svc.onAgentEvent(started("a"));
    const file = limitResumeFilePath(home);
    if (existsSync(file)) expect(JSON.parse(readFileSync(file, "utf8")).running?.a).toBeUndefined();
    await svc.onAgentEvent(failed("a", "ECONNRESET", "net"));
    expect(svc.pendingResumeAt("a")).toBeNull();
    await vi.advanceTimersByTimeAsync(3600000);
    expect(sent).toHaveLength(0);
    svc.stop();
  });
  it("audit 06 never replay an old network retry through the usage queue", async () => {
    agents.set("a", idle());
    const old = make();
    old.start();
    await old.onAgentEvent(failed("a", "ECONNRESET", "net"));
    expect(old.pendingResumeAt("a")).not.toBeNull();
    old.stop();
    const notify = vi.fn();
    const current = make(true, notify);
    current.start();
    await vi.advanceTimersByTimeAsync(3600000);
    current.stop();
    expect(sent).toHaveLength(0);
    expect(current.pendingResumeAt("a")).toBeNull();
    expect(notify).toHaveBeenCalledTimes(1);
    expect(notify).toHaveBeenCalledWith("a", "a:net", "legacy");
  });
  it("audit 06 disabling quota resume keeps live network warnings", async () => {
    const { startLimitResume } = await import("./start.js");
    const notify = vi.fn();
    const subscribe = vi.fn(() => () => {});
    vi.stubEnv("FULCRA_LIMIT_RESUME", undefined);
    try {
      const svc = startLimitResume({
        agentManager: { subscribe, getLimitResumeBinding: () => null },
        agentStorage: {},
        logger: { warn: vi.fn() },
        paseoHome: home,
        enabled: false,
        onNetworkStop: notify,
      } as unknown as Parameters<typeof startLimitResume>[0]);
      try {
        // One subscription for usage recovery and one that takes a refused account out of the pool.
        expect(subscribe).toHaveBeenCalledTimes(2);
        await svc.onAgentEvent(failed("a", "ECONNRESET", "n"));
        expect(notify).toHaveBeenCalledWith("a", "a:n", "failed");
        expect(svc.pendingResumeAt("a")).toBeNull();
      } finally {
        svc.stop();
      }
    } finally {
      vi.unstubAllEnvs();
    }
  });
  it("audit 06 route a network stop to its lead without continuing the worker", async () => {
    const notify = vi.fn();
    agents.set("a", idle());
    const svc = make(true, notify);
    svc.start();
    await svc.onAgentEvent(failed("a", "ECONNRESET", "net"));
    expect(notify).toHaveBeenCalledWith("a", "a:net", "failed");
    lastMessage.set("a", "API Error: ECONNRESET");
    await svc.onAgentEvent(completed("a", "stop"));
    expect(notify).toHaveBeenCalledWith("a", "a:stop", "finished");
    expect(sent).toHaveLength(0);
    svc.stop();
  });
  it("audit 10 a backoff retry does not claim a confirmed quota reset", async () => {
    agents.set("a", idle());
    const svc = make(true);
    svc.start();
    await svc.onAgentEvent(failed("a", "usage limit reached", "stop"));
    const due = svc.pendingResumeAt("a");
    expect(due).toBeGreaterThan(T0);
    await vi.advanceTimersByTimeAsync(due! - T0 + 1);
    svc.stop();
    expect(sent).toHaveLength(1);
    expect(sent[0]?.prompt).not.toMatch(/has reset/i);
    expect(sent[0]?.prompt).toMatch(/retry/i);
  });
  it.each(["fast_mode", "ultracode", "plan_mode"])(
    "C2 resume %s only for the identical pooled session",
    async (key) => {
      const { fingerprintLimitResumeBinding } = await import("./binding.js");
      const provider = key === "plan_mode" ? "codex" : "claude";
      const bind = (account: string) =>
        fingerprintLimitResumeBinding(
          { provider, cwd: ".", providerOptions: { [key]: true } },
          {
            provider,
            cwd: ".",
            account,
            sessionId: "session",
            lastUserMessageAt: null,
            appendSystemPrompt: "",
          },
        );
      const svc = make(true);
      agents.set("a", { ...idle(), binding: bind("pool-a") });
      svc.start();
      await svc.onAgentEvent(failed("a", "usage limit reached", "first"));
      await vi.advanceTimersByTimeAsync(svc.pendingResumeAt("a")! - Date.now() + 1);
      expect(sent).toHaveLength(1);
      await svc.onAgentEvent(failed("a", "usage limit reached", "next"));
      agents.set("a", { ...idle(), binding: bind("pool-b") });
      await vi.advanceTimersByTimeAsync(svc.pendingResumeAt("a")! - Date.now() + 1);
      expect(sent).toHaveLength(1);
      svc.stop();
    },
  );
  it("C6 exhausted restarts signal one identified refusal", async () => {
    skip.mockClear();
    agents.set("a", idle());
    const svc = make(true);
    svc.start();
    for (let i = 0; i <= MAX_CHAIN; i++) {
      await svc.onAgentEvent(failed("a", "usage limit reached", "t" + i));
      const due = svc.pendingResumeAt("a");
      if (due) await vi.advanceTimersByTimeAsync(due - Date.now() + 1);
    }
    expect(sent).toHaveLength(MAX_CHAIN);
    expect(skip).toHaveBeenCalledWith("a", expect.stringMatching(/exhausted/), "a:t4");
    svc.stop();
  });
  it("C6 a refused usage resume supplies its receipt to the lead path", async () => {
    skip.mockClear();
    agents.set("a", idle());
    const svc = make(true);
    svc.start();
    await svc.onAgentEvent(failed("a", "usage limit reached", "stop"));
    agents.set("a", { ...idle(), binding: "v1:" + "b".repeat(64) });
    await vi.advanceTimersByTimeAsync(svc.pendingResumeAt("a")! - Date.now() + 1);
    expect(sent).toHaveLength(0);
    expect(skip).toHaveBeenCalledWith("a", expect.stringMatching(/binding/), "a:stop");
    svc.stop();
  });
  it("falls back to 15, 30, 60 minute backoff and gives up after MAX_CHAIN limit events", async () => {
    agents.set("a", idle());
    const svc = make();
    svc.start();
    const waits: number[] = [];
    for (let i = 0; i < MAX_CHAIN + 1; i += 1) {
      const before = Date.now();
      await svc.onAgentEvent(failed("a", "usage limit reached", `t${i}`));
      const at = svc.pendingResumeAt("a");
      if (at === null) break;
      waits.push((at - before - HANDOFF_MS) / 60_000);
      await vi.advanceTimersByTimeAsync(at - before + 1);
    }
    expect(waits).toEqual([15, 30, 60, 60]);
    expect(sent).toHaveLength(MAX_CHAIN);
  });

  it("survives a restart: a new service picks the queue up from disk", async () => {
    agents.set("a", idle());
    const first = make();
    first.start();
    await first.onAgentEvent(failed("a", resetIn(60 * 60_000)));
    first.stop();

    const second = make();
    second.start();
    expect(second.pendingResumeAt("a")).toBe(T0 + 3_600_000 + HANDOFF_MS);
    await vi.advanceTimersByTimeAsync(3_600_000 + HANDOFF_MS + 1_000);
    expect(sent.map((s) => s.agentId)).toEqual(["a"]);
  });

  it("does not send an in-flight resume after shutdown", async () => {
    agents.set("a", idle());
    const svc = make();
    svc.start();
    await svc.onAgentEvent(failed("a", resetIn(60_000)));
    let release = () => {};
    getAgentDelay = new Promise<void>((resolve) => (release = resolve));
    // Begin the timer callback without waiting for its deliberately blocked agent lookup.
    vi.advanceTimersByTime(60_000 + HANDOFF_MS);
    await Promise.resolve();
    await Promise.resolve();
    svc.stop();
    release();
    await vi.advanceTimersByTimeAsync(0);
    expect(sent).toEqual([]);
    expect(queued()).toHaveLength(1);
    getAgentDelay = null;
    const restarted = make();
    restarted.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(sent).toHaveLength(1);
    restarted.stop();
  });

  it("does not admit a stop after shutdown, including a pending lookup", async () => {
    agents.set("a", idle());
    const svc = make();
    svc.start();
    let release = () => {};
    getAgentDelay = new Promise<void>((resolve) => (release = resolve));
    const pending = svc.onAgentEvent(failed("a", resetIn(60_000)));
    await Promise.resolve();
    svc.stop();
    release();
    await pending;
    await svc.onAgentEvent(failed("a", resetIn(60_000), "later"));
    expect(svc.pendingResumeAt("a")).toBeNull();
    expect(markers.size).toBe(0);
  });

  it("ineligible stops do not promise a future auto-resume", async () => {
    agents.set("a", { ...idle(), unscopedResumeAllowed: false });
    const svc = make();
    svc.start();
    await svc.onAgentEvent(failed("a", resetIn(60_000)));
    expect(svc.pendingResumeAt("a")).toBeNull();
    expect(markers.get("a")).toBeUndefined();
    await vi.advanceTimersByTimeAsync(60_000 + HANDOFF_MS + 1_000);
    expect(sent).toEqual([]);
    svc.stop();
  });

  it("legacy false/unknown binding never gains fallback or leaves a future promise on restart", async () => {
    agents.set("a", idle());
    const first = make();
    first.start();
    await first.onAgentEvent(failed("a", resetIn(60_000)));
    first.stop();
    const file = limitResumeFilePath(home);
    const data = JSON.parse(readFileSync(file, "utf8"));
    data.entries[0].unscoped = false;
    delete data.entries[0].binding;
    writeFileSync(file, JSON.stringify(data));
    const second = make();
    second.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(second.pendingResumeAt("a")).toBeNull();
    expect(markers.get("a")).toBeNull();
    await vi.advanceTimersByTimeAsync(60_000 + HANDOFF_MS + 1_000);
    expect(sent).toEqual([]);
    second.stop();
  });

  it("captures original binding before async admission, never upgrades to a later model observation", async () => {
    agents.set("a", idle());
    const svc = make();
    svc.start();
    let release = () => {};
    getAgentDelay = new Promise<void>((yes) => (release = yes));
    const admission = svc.onAgentEvent(failed("a", resetIn(60_000)));
    agents.set("a", { ...idle(), binding: `v1:${"b".repeat(64)}` });
    release();
    await admission;
    expect(svc.pendingResumeAt("a")).toBeNull();
    expect(markers.get("a")).toBeUndefined();
    svc.stop();
  });

  it("staggers many sessions that reset at the same moment", async () => {
    const ids = Array.from({ length: 5 }, (_, i) => `s${i}`);
    const svc = make();
    svc.start();
    for (const id of ids) {
      agents.set(id, idle());
      await svc.onAgentEvent(failed(id, resetIn(60_000)));
    }
    await vi.advanceTimersByTimeAsync(60_000 + HANDOFF_MS + 1);
    await vi.advanceTimersByTimeAsync(10 * STAGGER_MS);
    expect(sent).toHaveLength(5);
    for (let i = 1; i < sent.length; i += 1) {
      expect(sent[i].at - sent[i - 1].at).toBeGreaterThanOrEqual(STAGGER_MS);
    }
  });
  it("bounds transient-network continuations at30s,2m,10m and retains the queue across restart", async () => {
    agents.set("a", idle());
    let svc = make();
    svc.start();
    await svc.onAgentEvent(failed("a", "getaddrinfo ENOTFOUND api.anthropic.com", "network-0"));
    expect(svc.pendingResumeAt("a")).toBe(T0 + NETWORK_BACKOFF_MS[0]!);
    svc.stop();
    svc = make();
    svc.start();
    for (let i = 0; i < NETWORK_BACKOFF_MS.length; i++) {
      await vi.advanceTimersByTimeAsync(NETWORK_BACKOFF_MS[i]!);
      expect(sent).toHaveLength(i + 1);
      expect(sent[i]!.prompt).toBe(NETWORK_RESUME_PROMPT);
      await svc.onAgentEvent(started("a"));
      await svc.onAgentEvent(failed("a", "ETIMEDOUT", `network-${i + 1}`));
    }
    expect(queued()).toEqual([]);
    svc.stop();
  });
  it("respects the same toggle and never retries permanent network-looking failures", async () => {
    agents.set("a", idle());
    const svc = make();
    svc.start();
    await svc.onAgentEvent(failed("a", "Permission denied ETIMEDOUT"));
    expect(svc.pendingResumeAt("a")).toBeNull();
    await svc.onAgentEvent(failed("a", "ECONNRESET", "network-1"));
    enabled = false;
    await vi.advanceTimersByTimeAsync(30_000);
    expect(sent).toEqual([]);
    svc.stop();
  });

  describe("lookup failures at the due time", () => {
    /** A service whose resume-time lookup throws like ensureUnarchivedAgentLoaded does. */
    const makeThrowing = (message: string) => {
      const lookups: number[] = [];
      const skips: Array<{ agentId: string; reason: string }> = [];
      const errors: unknown[] = [];
      const svc = new LimitResumeService({
        paseoHome: home,
        isEnabled: () => enabled,
        captureBinding: (id) => agents.get(id)?.binding ?? null,
        getAgent: async (id, forResume) => {
          if (forResume) {
            lookups.push(Date.now());
            throw new Error(message);
          }
          return agents.get(id) ?? null;
        },
        getLastAssistantMessage: async () => null,
        setMarker: async (id, at) => {
          markers.set(id, at);
        },
        sendResume: async (agentId, prompt, stillWanted, consume) => {
          if (!stillWanted()) return;
          consume();
          sent.push({ agentId, prompt, at: Date.now() });
        },
        onError: (e) => errors.push(e),
        onSkip: (agentId, reason) => skips.push({ agentId, reason }),
        random: () => 0,
      });
      return { svc, lookups, skips, errors };
    };

    it("drops a session that was archived after it was queued: one attempt, then never again", async () => {
      agents.set("a", idle());
      const { svc, lookups, skips } = makeThrowing("Agent is archived: a");
      svc.start();
      await svc.onAgentEvent(failed("a", resetIn(60 * 60_000)));
      await vi.advanceTimersByTimeAsync(3_600_000 + HANDOFF_MS + 1_000);
      expect(lookups).toHaveLength(1);
      expect(skips).toEqual([{ agentId: "a", reason: "archived" }]);
      expect(queued()).toEqual([]);
      expect(markers.get("a")).toBeNull();
      await vi.advanceTimersByTimeAsync(60 * STAGGER_MS);
      expect(lookups).toHaveLength(1);
      expect(sent).toEqual([]);
      svc.stop();
    });

    it("drops a session that no longer exists: one attempt, then never again", async () => {
      agents.set("a", idle());
      const { svc, lookups, skips } = makeThrowing("Agent not found: a");
      svc.start();
      await svc.onAgentEvent(failed("a", resetIn(60 * 60_000)));
      await vi.advanceTimersByTimeAsync(3_600_000 + HANDOFF_MS + 1_000);
      await vi.advanceTimersByTimeAsync(60 * STAGGER_MS);
      expect(lookups).toHaveLength(1);
      expect(skips).toEqual([{ agentId: "a", reason: "session not found" }]);
      expect(queued()).toEqual([]);
      svc.stop();
    });

    it("retries an unknown lookup error with growing delays, then gives up", async () => {
      agents.set("a", idle());
      const { svc, lookups, skips, errors } = makeThrowing("provider timed out");
      svc.start();
      await svc.onAgentEvent(failed("a", resetIn(60 * 60_000)));
      await vi.advanceTimersByTimeAsync(3_600_000 + HANDOFF_MS + 1_000);
      expect(lookups).toHaveLength(1);
      // Not a retry every STAGGER_MS: the next attempt waits for the first backoff step.
      await vi.advanceTimersByTimeAsync(STAGGER_MS * 2);
      expect(lookups).toHaveLength(1);
      await vi.advanceTimersByTimeAsync(24 * 3_600_000);
      expect(lookups.length).toBeGreaterThan(1);
      expect(lookups.length).toBeLessThanOrEqual(4);
      expect(errors.length).toBe(lookups.length);
      expect(skips).toEqual([{ agentId: "a", reason: "lookup failed repeatedly" }]);
      expect(queued()).toEqual([]);
      svc.stop();
    });
  });

  describe("interrupted by a daemon restart", () => {
    const running = () =>
      (JSON.parse(readFileSync(limitResumeFilePath(home), "utf8")) as { running: object }).running;
    /** One turn runs on the first daemon, which then stops mid-turn; the second daemon boots later. */
    const interruptedRestart = async () => {
      const first = make();
      first.start();
      await first.onAgentEvent(started("a"));
      const recorded = first.onAgentEvent(userMessage("a"));
      await vi.advanceTimersByTimeAsync(1);
      await recorded;
      first.stop();
      await vi.advanceTimersByTimeAsync(5_000);
      const second = make();
      second.start();
      return second;
    };

    it("keeps the running turn's binding on disk and drops it when the turn ends", async () => {
      agents.set("a", idle());
      const svc = make();
      svc.start();
      await svc.onAgentEvent(started("a"));
      expect(Object.keys(running())).toEqual(["a"]);
      await svc.onAgentEvent(completed("a"));
      expect(running()).toEqual({});
    });

    it("reload clears a stale running mark and fences a delayed timeline snapshot", async () => {
      agents.set("a", idle());
      const svc = make();
      svc.start();
      await svc.onAgentEvent(started("a"));
      const late = svc.onAgentEvent(userMessage("a"));
      await svc.onAgentEvent({ type: "agent_reloaded", agentId: "a" });
      await vi.advanceTimersByTimeAsync(1);
      await late;
      expect(running()).toEqual({});
      svc.stop();
    });

    it("resumes an interrupted session once, after the settle delay, with the restart prompt", async () => {
      agents.set("a", idle());
      const svc = await interruptedRestart();
      await svc.enqueueInterrupted("boot-2");
      const due = Date.now() + INTERRUPTED_SETTLE_MS;
      expect(markers.get("a")).toBe(new Date(due).toISOString());
      expect(running()).toEqual({});

      await vi.advanceTimersByTimeAsync(INTERRUPTED_SETTLE_MS - 1_000);
      expect(sent).toEqual([]);
      await vi.advanceTimersByTimeAsync(2_000);
      expect(sent).toEqual([{ agentId: "a", prompt: INTERRUPTED_RESUME_PROMPT, at: due }]);
      expect(markers.get("a")).toBeNull();

      await svc.enqueueInterrupted("boot-2");
      await vi.advanceTimersByTimeAsync(INTERRUPTED_SETTLE_MS * 4);
      expect(sent).toHaveLength(1);
    });

    it("queues a session that is not loaded at boot and resumes it once when it loads", async () => {
      agents.set("a", idle());
      const svc = await interruptedRestart();
      unloaded.add("a");
      await svc.enqueueInterrupted("boot-2");
      expect(queued()).toHaveLength(1);
      await vi.advanceTimersByTimeAsync(INTERRUPTED_SETTLE_MS + 1_000);
      expect(sent).toHaveLength(1);
      expect(sent[0]?.prompt).toBe(INTERRUPTED_RESUME_PROMPT);
      await svc.enqueueInterrupted("boot-2");
      await vi.advanceTimersByTimeAsync(INTERRUPTED_SETTLE_MS * 4);
      expect(sent).toHaveLength(1);
    });

    it("refuses a session that is not loaded at boot when its owner is a trusted plugin", async () => {
      agents.set("a", idle());
      const svc = await interruptedRestart();
      agents.set("a", { ...idle(), unscopedResumeAllowed: false });
      unloaded.add("a");
      await svc.enqueueInterrupted("boot-2");
      expect(queued()).toHaveLength(1);
      await vi.advanceTimersByTimeAsync(INTERRUPTED_SETTLE_MS + 1_000);
      expect(sent).toEqual([]);
      expect(queued()).toEqual([]);
      expect(markers.get("a")).toBeNull();
    });

    it("never resumes a session whose binding changed while the daemon was down", async () => {
      agents.set("a", idle());
      const svc = await interruptedRestart();
      await svc.enqueueInterrupted("boot-2");
      agents.set("a", { ...idle(), binding: `v1:${"b".repeat(64)}` });
      await vi.advanceTimersByTimeAsync(INTERRUPTED_SETTLE_MS + 2_000);
      expect(sent).toEqual([]);
      expect(markers.get("a")).toBeNull();
    });

    it("does not queue a session without a record, an opted-out session, or when auto-resume is off", async () => {
      agents.set("a", idle());
      const svc = await interruptedRestart();
      enabled = false;
      await svc.enqueueInterrupted("boot-2");
      expect(queued()).toEqual([]);

      enabled = true;
      agents.set("c", { ...idle(), labels: { "fulcra.limit-resume": "off" } });
      const again = make();
      again.start();
      await again.onAgentEvent(started("c"));
      again.stop();
      await vi.advanceTimersByTimeAsync(1_000);
      const third = make();
      third.start();
      await third.enqueueInterrupted("boot-3");
      expect(queued()).toEqual([]);
      await vi.advanceTimersByTimeAsync(INTERRUPTED_SETTLE_MS * 4);
      expect(sent).toEqual([]);
    });

    it("keeps a record written after this boot started and does not queue it", async () => {
      agents.set("a", idle());
      const svc = make();
      svc.start();
      await svc.onAgentEvent(started("a"));
      await svc.enqueueInterrupted("boot-1");
      expect(queued()).toEqual([]);
      expect(Object.keys(running())).toEqual(["a"]);
    });

    it("reads a queue file written before running turns were recorded", async () => {
      agents.set("a", idle());
      mkdirSync(path.dirname(limitResumeFilePath(home)), { recursive: true });
      const binding = idle().binding!;
      const entry = { agentId: "a", limitId: "a:t1", detectedAt: T0, resumeAt: T0 + 60_000 };
      writeFileSync(
        limitResumeFilePath(home),
        JSON.stringify({
          v: 1,
          entries: [{ ...entry, attempt: 0, epoch: 0, source: "reset", unscoped: true, binding }],
          recent: {},
        }),
      );
      const svc = make();
      svc.start();
      expect(svc.pendingResumeAt("a")).toBe(T0 + 60_000);
      await svc.onAgentEvent(completed("b"));
      await vi.advanceTimersByTimeAsync(61_000);
      expect(sent).toHaveLength(1);
      expect(sent[0]?.prompt).toBe(RESUME_PROMPT);
    });
  });
});
