import { mkdirSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { addAccount, readAccountsAsync, update } from "@getpaseo/server/fulcra-accounts";
import { createTempDirSync } from "../../test-utils/temp-dir.js";
import { startAccountRefusal } from "./account-refusal.js";

const PLAN =
  "Claude Code can't use your Claude subscription, usually because your plan has ended or a payment is past due · Pay or renew at https://claude.ai/settings/billing (if you just paid, try again shortly)";

async function setup(spare: boolean) {
  const home = createTempDirSync("refusal-");
  const root = path.join(home, "command-centre");
  mkdirSync(root);
  const first = await addAccount(root, { name: "Work", provider: "claude" });
  if (spare) await addAccount(root, { name: "Personal", provider: "claude" });
  await update(root, (s) => {
    s.assignments["agent-1"] = {
      accountId: first.id,
      provider: "claude",
      at: new Date().toISOString(),
      ended: false,
    };
    return null;
  });
  let emit: (event: unknown) => void = () => {};
  const state = { running: false, account: first.id as string, last: null as string | null };
  const reload = vi.fn(async () => ({}));
  const work: { id: string; kind: string; description: string }[] = [];
  startAccountRefusal({
    home,
    logger: { warn: vi.fn() },
    agentManager: {
      subscribe: (callback: (event: never) => void) => {
        emit = callback as (event: unknown) => void;
        return () => {};
      },
      getAgent: () => ({ pendingPermissions: new Map() }),
      listProviderSubagents: async () => [],
      getLastAssistantMessage: async () => state.last,
      matchesDispatchAccount: (_id: string, wanted: string) => wanted === state.account,
      hasInFlightRun: () => state.running,
      reloadAgentSession: reload,
      listAgentBackgroundWork: () => work,
    } as never,
  });
  const stored = async () =>
    (await readAccountsAsync(root)).accounts.find((a) => a.id === first.id)!;
  const stream = (event: object) => emit({ type: "agent_stream", agentId: "agent-1", event });
  return {
    stored,
    stream,
    reload,
    work,
    state,
    idle: () => emit({ type: "agent_state", agent: { id: "agent-1" } }),
  };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 100));

describe("account refusal", () => {
  afterEach(() => vi.restoreAllMocks());

  it("takes a refused plan out of the pool and opens the idle session again", async () => {
    const t = await setup(true);
    t.stream({ type: "turn_failed", provider: "claude", error: PLAN });
    await vi.waitFor(() => expect(t.reload).toHaveBeenCalledWith("agent-1"));
    const account = await t.stored();
    expect(account.revoked?.reason).toMatch(/plan has ended/);
    expect(account.limitedUntil ?? null).toBeNull();
  });

  it("does not open the session again while background work runs", async () => {
    const t = await setup(true);
    t.work.push({ id: "bash-1", kind: "shell", description: "made-up" });
    t.stream({ type: "turn_failed", provider: "claude", error: PLAN });
    await vi.waitFor(async () => expect((await t.stored()).revoked?.reason).toMatch(/plan/));
    await settle();
    expect(t.reload).not.toHaveBeenCalled();
    t.work.length = 0;
    t.idle();
    await vi.waitFor(() => expect(t.reload).toHaveBeenCalledWith("agent-1"));
  });

  it("never takes the text of an answer as proof about an account", async () => {
    const t = await setup(true);
    t.state.last = PLAN;
    t.stream({ type: "turn_completed", provider: "claude", turnId: "t1" });
    await settle();
    expect((await t.stored()).revoked ?? null).toBeNull();
    expect(t.reload).not.toHaveBeenCalled();
  });

  it("takes a revoked token out of the pool too", async () => {
    const t = await setup(true);
    t.stream({
      type: "turn_failed",
      provider: "claude",
      error: "Failed to authenticate: OAuth token revoked.",
    });
    await vi.waitFor(() => expect(t.reload).toHaveBeenCalledTimes(1));
  });

  it("waits until the turn is over before it opens the session again", async () => {
    const t = await setup(true);
    t.state.running = true;
    t.stream({ type: "turn_failed", provider: "claude", error: PLAN });
    await vi.waitFor(async () => expect((await t.stored()).revoked).toBeTruthy());
    await settle();
    expect(t.reload).not.toHaveBeenCalled();
    t.state.running = false;
    t.idle();
    t.idle();
    await vi.waitFor(() => expect(t.reload).toHaveBeenCalledTimes(1));
  });

  it("marks the account and keeps the session when no other account is ready", async () => {
    const t = await setup(false);
    t.stream({ type: "turn_failed", provider: "claude", error: PLAN });
    await vi.waitFor(async () => expect((await t.stored()).revoked).toBeTruthy());
    await settle();
    expect(t.reload).not.toHaveBeenCalled();
  });

  it("leaves the account alone for other failures and for another running account", async () => {
    const t = await setup(true);
    t.stream({ type: "turn_failed", provider: "claude", error: "You've hit your weekly limit" });
    t.stream({ type: "turn_failed", provider: "claude", error: `The worker said: ${PLAN}` });
    t.stream({ type: "turn_completed", provider: "claude" });
    t.state.account = "another";
    t.stream({ type: "turn_failed", provider: "claude", error: PLAN });
    await settle();
    expect((await t.stored()).revoked ?? null).toBeNull();
    expect(t.reload).not.toHaveBeenCalled();
  });
});
