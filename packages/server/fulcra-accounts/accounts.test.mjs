/* oxlint-disable no-shadow -- Account code as it runs in 0.2.48, not rewritten only for lint. Each finding was read: no lost await, swallowed error or wrong comparison. Exception for this file only. */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import {
  update,
  addAccount,
  setAccount,
  setPolicy,
  setRotateOnLimit,
  assign,
  rotate as rotateAccount,
  readAccounts,
  publicView,
  accountOf,
  choose,
  prepareCodexHome,
  codexHome,
  SHARED,
  createKeychain,
  sessionOpenHook,
  rotationFor,
  sessionEnded,
  removeAccount,
  setDefaultAccount,
  switchSession,
  sessionAccounts,
  readUsage,
  readAccountsAsync,
  readUsageAsync,
  markAccountLimited,
  paidWhileFree,
  pendingRiskNotices,
  markRiskNoticeSent,
  withStoreLock,
  lockHeld,
} from "./accounts.mjs";
import { markAccountRevoked, accountStatus } from "./accounts.mjs";

import { isRefusedAccountLine, accountStatusText } from "./accounts.mjs";

// FU-898: the exact last answer of the sessions on 22 and 25 Dec 2026.
const PLAN_ENDED =
  "Claude Code can't use your Claude subscription, usually because your plan has ended or a payment is past due · Pay or renew at https://claude.ai/settings/billing (if you just paid, try again shortly)";
const FORBIDDEN =
  'API Error: 403 {"type":"error","error":{"type":"permission_error","message":"OAuth authentication is currently not allowed for this organization.","details":{"error_code":"oauth_not_allowed_for_organization"}}}';

test("a refused plan or a revoked token is an account that is down", () => {
  for (const line of [
    PLAN_ENDED,
    PLAN_ENDED.replace("can't", "can’t"),
    `  ${PLAN_ENDED}\n`,
    FORBIDDEN,
    `Failed to authenticate. ${FORBIDDEN}`,
    "API Error: 401 · Please run /login",
    "Failed to authenticate: OAuth token revoked.",
  ])
    assert.equal(isRefusedAccountLine(line), true, line.slice(0, 60));
});

test("other refusals and prose are not read as a refused account", () => {
  for (const line of [
    "Failed to resume session: This session is in Code Mode (experimental), which isn't available right now: Claude Code couldn't read your organization's settings or policy (starting Claude Code again may help).",
    'API Error: 403 {"type":"error","error":{"type":"permission_error","message":"Your organization does not have access to this model."}}',
    "API Error: 403 <html>Request blocked</html>",
    `The worker said: ${PLAN_ENDED}`,
    `${PLAN_ENDED}\nI told the lead.`,
    "The API returned 403 oauth_not_allowed_for_organization, so I switched the account.",
    "You've hit your weekly limit · resets 2am (Australia/Brisbane)",
    "Claude Code can't use your Claude subscription " + "x".repeat(400),
    null,
  ])
    assert.equal(isRefusedAccountLine(line), false, String(line).slice(0, 60));
});

test("a revoked account is shown as not usable, with the real cause", () => {
  const text = (reason) => accountStatusText({ state: "revoked", reason });
  const plan = "not usable: its plan ended or a payment is due";
  assert.equal(text(PLAN_ENDED), plan);
  assert.equal(
    text("Account check: HTTP 403 permission_error oauth_not_allowed_for_organization"),
    plan,
  );
  assert.equal(
    text("Failed to authenticate: OAuth token revoked."),
    "not usable: token revoked, add its token again",
  );
  assert.equal(accountStatusText({ state: "ok" }), "ok");
});

// Pool state tests inject a fresh confirmation.
const rotate = (root, session, provider, options = {}, now) =>
  rotateAccount(
    root,
    session,
    provider,
    {
      ...options,
      confirmLimit: async ({ accountId }) => ({
        accountId,
        resetAt: options.resetAt,
        kind: options.kind ?? "session",
      }),
    },
    now,
  );

const T0 = Date.parse("2026-10-01T00:00:00Z");
const scratch = () => fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "fulcra-accounts-")));
test("a stored Claude stop alone cannot rotate an account or start a provider", async () => {
  const root = scratch();
  await addAccount(root, { provider: "claude", name: "Primary" }, T0);
  await assign(root, "session", "claude", T0);
  const before = readAccounts(root);
  assert.equal(await rotateAccount(root, "session", "claude", { stopId: "old" }, T0), null);
  assert.deepEqual(readAccounts(root), before);
});
const S = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

test("a new launch takes an account by priority, keeps it on resume, and the pool is empty until an account is added", async () => {
  const root = scratch();
  assert.equal(await assign(root, S(1), "claude", T0), null); // no pool: the launch is left as it was
  const a = await addAccount(root, { provider: "claude", name: "Work" }, T0),
    b = await addAccount(root, { provider: "claude", name: "Personal" }, T0 + 1);
  assert.equal((await assign(root, S(1), "claude", T0)).account.id, a.id);
  assert.equal((await assign(root, S(2), "claude", T0)).account.id, a.id);
  assert.equal((await assign(root, S(1), "claude", T0 + 5)).account.id, a.id); // resume keeps its account
  await setAccount(root, a.id, { enabled: false });
  assert.equal((await assign(root, S(3), "claude", T0)).account.id, b.id);
  assert.equal(await assign(root, S(4), "codex", T0), null); // other provider: no pool
});
test("spread policy balances live sessions across accounts", async () => {
  const root = scratch();
  const a = await addAccount(root, { provider: "codex", name: "A" }, T0),
    b = await addAccount(root, { provider: "codex", name: "B" }, T0 + 1);
  for (const x of [a, b]) await setAccount(root, x.id, { auth: "ok" });
  await setPolicy(root, "spread");
  const got = [];
  for (let i = 1; i <= 4; i++) got.push((await assign(root, S(i), "codex", T0)).account.name);
  assert.deepEqual(got.sort(), ["A", "A", "B", "B"]);
  // Two sessions end on one account: the next launch goes there.
  const s = readAccounts(root),
    onA = Object.entries(s.assignments)
      .filter(([, x]) => x.accountId === a.id)
      .map(([id]) => id);
  for (const id of onA) await sessionEnded(root, id);
  assert.equal(choose(readAccounts(root), "codex", T0).name, "A");
});
const writeUsage = (root, accounts) =>
  fs.writeFileSync(path.join(root, "accounts", "usage.json"), JSON.stringify({ v: 1, accounts }));
const week = (pct, resetsAtMs = T0 + 3 * 86400000) => ({
  provider: "claude",
  weeklyUsedPct: pct,
  weeklyResetsAt: new Date(resetsAtMs).toISOString(),
});
test("a new session stays off an account at 90% of its weekly limit while another is below; a session keeps its own account", async () => {
  const root = scratch();
  const work = await addAccount(root, { provider: "claude", name: "Work" }, T0),
    personal = await addAccount(root, { provider: "claude", name: "Personal" }, T0 + 1);
  await setPolicy(root, "spread");
  assert.equal((await assign(root, S(1), "claude", T0)).account.id, work.id); // no usage file: the policy decides
  writeUsage(root, { [work.id]: week(40), [personal.id]: week(91) });
  // Spread would pick Personal (no sessions), but it is past 90%: Work, though it is busier.
  assert.equal((await assign(root, S(2), "claude", T0)).account.id, work.id);
  assert.equal((await assign(root, S(3), "claude", T0)).account.id, work.id);
  // A session on Personal keeps it while Personal is under the cap (a resume never moves it for another reason).
  writeUsage(root, { [work.id]: week(40), [personal.id]: week(20) });
  assert.equal((await assign(root, S(4), "claude", T0)).account.id, personal.id);
  // FU-585: past the cap, its next launch or resume moves it to the account with room.
  writeUsage(root, { [work.id]: week(40), [personal.id]: week(95) });
  assert.equal((await assign(root, S(4), "claude", T0 + 5)).account.id, work.id);
  assert.equal(readAccounts(root).rotations.at(-1).reason, "launch");
  // The default account is held back too while another is below the cap.
  await setDefaultAccount(root, "claude", personal.id);
  assert.equal((await assign(root, S(5), "claude", T0)).account.id, work.id);
  // Both past 90%: the one with the most left. This is not a switch; S(6) is new.
  writeUsage(root, { [work.id]: week(97), [personal.id]: week(92) });
  assert.equal((await assign(root, S(6), "claude", T0)).account.id, personal.id);
  // A figure past its weekly reset no longer counts: that week started over.
  writeUsage(root, { [work.id]: week(40), [personal.id]: week(99, T0 - 1) });
  assert.deepEqual(readUsage(root, T0), { [work.id]: 40 });
  assert.equal((await assign(root, S(7), "claude", T0)).account.id, personal.id); // default, back under the cap
});
test("C5 one account move event on a verified pooled launch", async () => {
  const root = scratch(),
    notices = [];
  const a = await addAccount(root, { provider: "claude", name: "One" }, T0);
  const b = await addAccount(root, { provider: "claude", name: "Two" }, T0 + 1);
  await setAccount(root, a.id, { priority: 1 });
  await setAccount(root, b.id, { priority: 2 });
  const launch = sessionOpenHook({
    root: () => root,
    keychain: { get: async () => ["sk", "ant", "oat01", "x".repeat(40)].join("-") },
    now: () => T0,
    onMove: (e) => notices.push(e),
  });
  const run = () =>
    launch({ request: { agentId: S(1), provider: "claude", purpose: "interactive", env: {} } });
  await run();
  assert.equal(notices.length, 0);
  writeUsage(root, { [a.id]: week(90), [b.id]: week(5) });
  await run();
  await run();
  assert.equal(notices.length, 1);
  assert.deepEqual(Object.keys(notices[0]).sort(), ["eventId", "session"]);
  assert.equal(notices[0].session, S(1));
});
test("FU-585: a held account over the weekly cap moves to a free one with room; it stays when none has room", async () => {
  const root = scratch();
  const work = await addAccount(root, { provider: "claude", name: "Work" }, T0),
    personal = await addAccount(root, { provider: "claude", name: "Personal" }, T0 + 1);
  await setAccount(root, personal.id, { priority: 1 });
  await setAccount(root, work.id, { priority: 2 });
  assert.equal((await assign(root, S(1), "claude", T0)).account.id, personal.id);
  // The held account is at exactly 90%: moved. The target has room.
  writeUsage(root, { [work.id]: week(10), [personal.id]: week(90) });
  assert.equal((await assign(root, S(1), "claude", T0 + 1)).account.id, work.id);
  assert.equal(readAccounts(root).assignments[S(1)].accountId, work.id);
  // Every account over the cap: the session stays on its own account (nothing to move to).
  writeUsage(root, { [work.id]: week(96), [personal.id]: week(99) });
  assert.equal((await assign(root, S(1), "claude", T0 + 2)).account.id, work.id);
  // Under the cap: stays.
  writeUsage(root, { [work.id]: week(50), [personal.id]: week(10) });
  assert.equal((await assign(root, S(1), "claude", T0 + 3)).account.id, work.id);
  // The only other account is limited: no move, the session stays on its capped account.
  writeUsage(root, { [work.id]: week(95), [personal.id]: week(10) });
  await setAccount(root, personal.id, { enabled: false });
  assert.equal((await assign(root, S(1), "claude", T0 + 4)).account.id, work.id);
});
test("the launch hook applies the weekly cap to a new pooled launch", async () => {
  const root = scratch();
  const work = await addAccount(root, { provider: "claude", name: "Work" }, T0),
    personal = await addAccount(root, { provider: "claude", name: "Personal" }, T0 + 1);
  writeUsage(root, { [work.id]: week(93), [personal.id]: week(10) });
  const keychain = { get: async () => "sk-ant-oat01-" + "x".repeat(40) };
  const hook = sessionOpenHook({ root: () => root, keychain, now: () => T0 });
  const out = await hook({ request: { agentId: S(1), provider: "claude", env: {} } });
  assert.equal(out.env.FULCRA_ACCOUNT_ID, personal.id); // priority would pick Work
});
test("a usage limit marks the account limited until its reset, moves the session, and new sessions avoid it; all limited -> the earliest reset", async () => {
  const root = scratch();
  await setRotateOnLimit(root, true); // moving between accounts is the owner's opt-in
  const a = await addAccount(root, { provider: "claude", name: "A" }, T0),
    _b = await addAccount(root, { provider: "claude", name: "B" }, T0 + 1);
  assert.equal((await assign(root, S(1), "claude", T0)).account.id, a.id);
  const reset = new Date(T0 + 3600000).toISOString();
  const r = await rotate(
    root,
    S(1),
    "claude",
    { resetAt: reset, note: "session limit", stopId: "stop-1" },
    T0 + 10,
  );
  assert.deepEqual([r.fromName, r.toName, r.resetAt], ["A", "B", reset]);
  assert.equal(accountOf(readAccounts(root), S(1)).name, "B");
  assert.equal((await assign(root, S(2), "claude", T0 + 20)).account.name, "B"); // a new session avoids A
  assert.equal(rotationFor(root, "stop-1").toName, "B");
  const r2 = await rotate(
    root,
    S(1),
    "claude",
    { resetAt: new Date(T0 + 7200000).toISOString() },
    T0 + 30,
  );
  assert.equal(r2.to, null);
  assert.equal(r2.earliestReset, reset);
  const v = publicView(readAccounts(root), T0 + 40);
  assert.equal(v.allLimited.claude, reset);
  assert.equal(v.accounts.find((x) => x.name === "A").status.state, "limited");
  const again = await assign(root, S(3), "claude", T0 + 40);
  assert.equal(again.allLimited, true);
  assert.equal(again.account.name, "A"); // earliest reset
  assert.equal((await assign(root, S(4), "claude", T0 + 3600001 + 1)).account.name, "A"); // after A's reset it is back
});
test("by default a usage limit holds the session on its account until the reset; old stores read as off", async () => {
  const root = scratch();
  const a = await addAccount(root, { provider: "claude", name: "A" }, T0);
  const b0 = await addAccount(root, { provider: "claude", name: "B" }, T0 + 1);
  await subscriptions(root, a, b0);
  assert.equal(readAccounts(root).rotateOnLimit, false);
  assert.equal((await assign(root, S(1), "claude", T0)).account.id, a.id);
  const reset = new Date(T0 + 3600000).toISOString();
  // FU-430: the limit marks A and moves nobody; the session moves at the start of its own next turn, to the free B.
  const r = await rotate(root, S(1), "claude", { resetAt: reset }, T0 + 10);
  assert.equal(r.to, null);
  assert.equal(accountOf(readAccounts(root), S(1)).id, a.id);
  const turn = await assign(root, S(1), "claude", T0 + 20);
  assert.equal(turn.account.name, "B");
  // With every account limited the session is held on its account and waits for the reset.
  await markAccountLimited(root, b0.id, { resetAt: reset }, T0 + 25);
  const relaunch = await assign(root, S(1), "claude", T0 + 30);
  assert.equal(relaunch.account.name, "B");
  assert.equal(relaunch.allLimited, true);
  assert.equal(relaunch.earliestReset, reset);
  // A store written before the setting existed reads as off.
  const file = path.join(root, "accounts", "accounts.json");
  const stored = JSON.parse(fs.readFileSync(file, "utf8"));
  delete stored.rotateOnLimit;
  fs.writeFileSync(file, JSON.stringify(stored));
  assert.equal(readAccounts(root).rotateOnLimit, false);
  assert.equal(publicView(readAccounts(root), T0).rotateOnLimit, false);
});
test("the public view carries no credential and no path", async () => {
  const root = scratch();
  await addAccount(root, { provider: "claude", name: "A" }, T0);
  const text = JSON.stringify(publicView(readAccounts(root), T0));
  assert.equal(/token|secret|auth\.json|\/Users\/|\/private\//i.test(text), false, text);
  assert.equal(fs.statSync(path.join(root, "accounts/accounts.json")).mode & 0o777, 0o600);
  assert.equal(fs.statSync(path.join(root, "accounts")).mode & 0o777, 0o700);
});
test("a Codex account home: its own auth, everything else linked to the shared base", async () => {
  const root = scratch(),
    base = path.join(scratch(), "codex-base");
  const a = await addAccount(root, { provider: "codex", name: "A" }, T0);
  const home = prepareCodexHome(root, a.id, base);
  assert.equal(home, codexHome(root, a.id));
  for (const n of SHARED) assert.equal(fs.readlinkSync(path.join(home, n)), path.join(base, n));
  assert.match(
    fs.readFileSync(path.join(home, "config.toml"), "utf8"),
    /cli_auth_credentials_store = "file"/,
  );
  assert.equal(fs.statSync(home).mode & 0o777, 0o700);
  fs.writeFileSync(path.join(base, "sessions", "rollout-x.jsonl"), "{}");
  assert.ok(fs.existsSync(path.join(home, "sessions", "rollout-x.jsonl"))); // a thread written on any account is seen by all
  prepareCodexHome(root, a.id, base); // idempotent
});
test("the launch hook: a pooled Claude launch gets the token for this launch only; a missing token moves to the next account; no pool leaves the launch alone", async () => {
  const root = scratch();
  const tokens = new Map();
  const keychain = { get: async (id) => tokens.get(id) ?? null };
  const hook = sessionOpenHook({ root: () => root, keychain, now: () => T0 });
  const req = (id, provider = "claude", purpose = "interactive") => ({
    request: {
      agentId: id,
      provider,
      cwd: "/x",
      workspaceId: null,
      reason: "create",
      purpose,
      env: { KEEP: "1" },
    },
  });
  assert.deepEqual((await hook(req(S(1)))).env, { KEEP: "1" });
  const a = await addAccount(root, { provider: "claude", name: "A" }, T0),
    b = await addAccount(root, { provider: "claude", name: "B" }, T0 + 1);
  tokens.set(b.id, "sk-ant-oat01-" + "x".repeat(40));
  const out = await hook(req(S(2)));
  assert.equal(out.env.CLAUDE_CODE_OAUTH_TOKEN, tokens.get(b.id));
  assert.equal(out.env.ANTHROPIC_API_KEY, "");
  assert.equal(out.env.KEEP, "1");
  assert.equal(out.env.FULCRA_ACCOUNT_ID, b.id);
  assert.equal(out.env.FULCRA_ACCOUNT_NAME, "B");
  assert.equal(
    readAccounts(root).accounts.find((x) => x.id === a.id).auth,
    "ok",
    "missing Keychain material is not token expiry",
  );
  assert.equal(JSON.stringify(readAccounts(root)).includes(tokens.get(b.id)), false); // never stored in the account store
  assert.deepEqual((await hook(req(S(3), "claude", "history"))).env, { KEEP: "1" }); // a history read is not a launch
});
const mac = process.platform === "darwin" ? test : test.skip;

// B6: the Keychain path is exercised against fake-security.fixture.mjs (0600 files in a scratch dir) -- never the real
// `security`, which would create a keychain and add it to the user's keychain search list.
function fakeSecurity(dir) {
  const bin = path.join(dir, "security");
  fs.writeFileSync(
    bin,
    `#!/bin/sh\nexec "${process.execPath}" "${path.join(import.meta.dirname, "fake-security.fixture.mjs")}" "$@"\n`,
    { mode: 0o700 },
  );
  return bin;
}
mac(
  "keychain: a token goes in through stdin only (never argv) and comes back; a bad token is refused; no real keychain is touched",
  async () => {
    const dir = scratch(),
      kc = path.join(dir, "kc"),
      k = createKeychain({ keychain: kc, security: fakeSecurity(dir) }),
      id = S(9),
      tok = "sk-ant-oat01-" + "a".repeat(60);
    await k.put(id, tok);
    assert.equal(await k.get(id), tok);
    await assert.rejects(() => k.put(id, "short"), /claude setup-token/);
    await k.remove(id);
    assert.equal(await k.get(id), null);
    const argv = fs.readFileSync(path.join(kc, "argv.log"), "utf8");
    assert.equal(argv.includes(tok), false, "the token never reaches argv");
    assert.ok(
      argv.split("\n").some((l) => l === '["-i"]'),
      "put goes through `security -i` (stdin)",
    );
  },
);
mac("B5: a failed keychain call carries no stderr (put sends the token on stdin)", async () => {
  const dir = scratch(),
    bin = path.join(dir, "security");
  fs.writeFileSync(bin, "#!/bin/sh\ncat >&2; exit 1\n", { mode: 0o700 }); // echoes whatever it was sent to stderr
  const tok = "sk-ant-oat01-" + "b".repeat(60);
  const err = await createKeychain({ keychain: path.join(dir, "kc"), security: bin })
    .put(S(10), tok)
    .then(
      () => null,
      (e) => e,
    );
  assert.ok(err);
  assert.equal(Object.hasOwn(err, "stderr"), false);
  assert.equal(JSON.stringify(err, Object.getOwnPropertyNames(err)).includes(tok), false);
});
// Only fake subprocesses: no device Keychain or account/provider configuration.
for (const behavior of ["interactive-refusal", "missing", "mismatch", "read-error", "whitespace"]) {
  mac(`keychain verified put: ${behavior} never reports success or leaks diagnostics`, async () => {
    const dir = scratch(),
      bin = path.join(dir, "security"),
      tok = "sk-ant-oat01-" + "c".repeat(60);
    const program = `#!/usr/bin/env node
const behavior = ${JSON.stringify(behavior)};
if (process.argv[2] === "-i") {
  let input = "";
  process.stdin.setEncoding("utf8");
  process.stdin.on("data", x => input += x);
  process.stdin.on("end", () => {
    if (behavior === "interactive-refusal") process.stderr.write("security> SecKeychainItemCreateFromContent: User interaction is not allowed. " + input);
  });
} else {
  if (behavior === "missing") process.exit(44);
  if (behavior === "read-error") { process.stderr.write(${JSON.stringify(tok)}); process.exit(1); }
  if (behavior === "mismatch") process.stdout.write("sk-ant-oat01-" + "d".repeat(60) + "\\n");
  if (behavior === "whitespace") process.stdout.write(" " + ${JSON.stringify(tok)} + "\\n");
}
`;
    fs.writeFileSync(bin, program, { mode: 0o700 });
    const err = await createKeychain({ keychain: path.join(dir, "kc"), security: bin })
      .put(S(11), tok)
      .then(
        () => null,
        (e) => e,
      );
    assert.ok(err, "unverified write must reject");
    let expected = "Account Keychain: readback-mismatch";
    if (behavior === "interactive-refusal") expected = "Account Keychain: operation-failed";
    if (["missing", "read-error"].includes(behavior))
      expected = "Account Keychain: readback-failed";
    assert.equal(err.message, expected);
    assert.equal(Object.hasOwn(err, "stderr"), false);
    assert.equal(Object.hasOwn(err, "cause"), false);
    assert.equal(JSON.stringify(err, Object.getOwnPropertyNames(err)).includes(tok), false);
  });
}
mac(
  "keychain verified put: interactive prompts alone permit exact fixture readback and replacement",
  async () => {
    const dir = scratch(),
      bin = path.join(dir, "security"),
      fixture = path.join(import.meta.dirname, "fake-security.fixture.mjs");
    fs.writeFileSync(
      bin,
      `#!/bin/sh\nif [ "$1" = "-i" ]; then printf 'security> security> ' >&2; fi\nexec "${process.execPath}" "${fixture}" "$@"\n`,
      { mode: 0o700 },
    );
    const kc = path.join(dir, "kc"),
      k = createKeychain({ keychain: kc, security: bin });
    await k.put(S(12), "sk-ant-oat01-" + "e".repeat(60));
    await k.put(S(12), "sk-ant-oat01-" + "f".repeat(60));
    assert.equal(await k.get(S(12)), "sk-ant-oat01-" + "f".repeat(60));
    const calls = fs
      .readFileSync(path.join(kc, "argv.log"), "utf8")
      .split("\n")
      .filter(Boolean)
      .map(JSON.parse);
    assert.equal(
      calls.filter((args) => args[0] === "find-generic-password").length,
      3,
      "both writes require readback",
    );
    assert.equal(
      calls.some((args) => args[0] === "delete-generic-password"),
      false,
    );
  },
);
test("B4: a human-held session is not moved at the limit (the account is still marked limited); its next launch moves and is recorded", async () => {
  const root = scratch();
  await setRotateOnLimit(root, true); // moving between accounts is the owner's opt-in
  const a = await addAccount(root, { provider: "claude", name: "A" }, T0),
    b = await addAccount(root, { provider: "claude", name: "B" }, T0 + 1);
  await assign(root, S(20), "claude", T0);
  const r = await rotate(
    root,
    S(20),
    "claude",
    { resetAt: new Date(T0 + 3600000).toISOString(), stopId: "x", reassign: false },
    T0,
  );
  assert.equal(r.to, null);
  assert.equal(r.held, true);
  let s = readAccounts(root);
  assert.equal(s.assignments[S(20)].accountId, a.id, "still on its account");
  assert.equal(publicView(s, T0).accounts.find((x) => x.id === a.id).status.state, "limited");
  assert.equal((await assign(root, S(20), "claude", T0 + 1000)).account.id, b.id);
  s = readAccounts(root);
  assert.deepEqual(
    s.rotations.at(-1) && [
      s.rotations.at(-1).reason,
      s.rotations.at(-1).from,
      s.rotations.at(-1).to,
    ],
    ["launch", a.id, b.id],
  );
});

// ---- W1: manual switch and the default account for new sessions
test("the default account takes every new session of its provider while it is ready; otherwise the pool order does", async () => {
  const root = scratch();
  const a = await addAccount(root, { provider: "claude", name: "Work" }, T0),
    b = await addAccount(root, { provider: "claude", name: "Personal" }, T0 + 1);
  await setDefaultAccount(root, "claude", b.id);
  assert.equal((await assign(root, S(1), "claude", T0)).account.id, b.id); // default beats priority order
  assert.equal((await assign(root, S(2), "claude", T0)).account.id, b.id);
  await rotate(root, S(2), "claude", { resetAt: new Date(T0 + 3600000).toISOString() }, T0 + 5);
  assert.equal((await assign(root, S(3), "claude", T0 + 10)).account.id, a.id); // default limited: pool order
  assert.equal(publicView(readAccounts(root), T0).defaultAccounts.claude, b.id);
  await assert.rejects(() => setDefaultAccount(root, "codex", a.id), /No such Codex account/);
  await setDefaultAccount(root, "claude", null);
  assert.equal(publicView(readAccounts(root), T0).defaultAccounts.claude, null);
  await setDefaultAccount(root, "claude", b.id);
  await removeAccount(root, b.id);
  assert.equal(readAccounts(root).defaults.claude, null); // removing it clears the default
});
test("a switch moves only that session, is recorded, and a new launch of it takes the chosen account", async () => {
  const root = scratch();
  const a = await addAccount(root, { provider: "claude", name: "Work" }, T0),
    b = await addAccount(root, { provider: "claude", name: "Personal" }, T0 + 1);
  await assign(root, S(1), "claude", T0);
  await assign(root, S(2), "claude", T0);
  const r = await switchSession(
    root,
    { sessionId: S(1), provider: "claude", account: "personal" },
    {},
    T0 + 5,
  );
  assert.equal(r.ok, true);
  assert.match(r.message, /Personal/);
  assert.equal(accountOf(readAccounts(root), S(1)).id, b.id);
  assert.equal(accountOf(readAccounts(root), S(2)).id, a.id); // the other session stays
  assert.equal((await assign(root, S(1), "claude", T0 + 6)).account.id, b.id); // its relaunch keeps the choice
  const last = publicView(readAccounts(root), T0 + 7).rotations.at(-1);
  assert.deepEqual([last.from, last.to, last.reason], ["Work", "Personal", "manual"]);
  assert.equal(
    (await switchSession(root, { sessionId: S(1), provider: "claude", account: b.id }, {}, T0 + 8))
      .message,
    "This session already uses Personal.",
  );
});
test("a switch refuses plainly: a limited, turned-off, signed-out, unknown or other-provider account", async () => {
  const root = scratch();
  const a = await addAccount(root, { provider: "claude", name: "Work" }, T0),
    b = await addAccount(root, { provider: "claude", name: "Personal" }, T0 + 1);
  const c = await addAccount(root, { provider: "codex", name: "Cx" }, T0 + 2);
  await assign(root, S(1), "claude", T0);
  await assign(root, S(2), "claude", T0);
  await rotate(root, S(2), "claude", { resetAt: "2026-10-01T05:00:00.000Z" }, T0 + 1); // Work is limited now
  const sw = (account) =>
    switchSession(root, { sessionId: S(1), provider: "claude", account }, {}, T0 + 2);
  await switchSession(root, { sessionId: S(1), provider: "claude", account: b.id }, {}, T0 + 2);
  assert.match((await sw(a.id)).message, /^Work is limited until /);
  await setAccount(root, a.id, { clearLimit: true, enabled: false });
  assert.equal((await sw("Work")).message, "Work is turned off.");
  await setAccount(root, a.id, { enabled: true, auth: "expired" });
  assert.equal(
    (await sw("Work")).message,
    "Work is signed out. Add its token again in Settings › Accounts & models.",
  );
  const none = "No Claude account has that name. Type /account to list them.";
  assert.equal((await sw("Nope")).message, none);
  assert.equal((await sw(c.id)).message, none);
  // R1 W1-1: what was typed is never echoed -- it could be a token pasted after /account.
  const pasted = await sw("sk-ant-oat01-" + "x".repeat(60));
  assert.equal(pasted.message, none);
  assert.equal(JSON.stringify(pasted).includes("sk-ant-"), false);
  for (const r of [await sw(a.id)]) assert.equal(r.ok, false);
  assert.equal(accountOf(readAccounts(root), S(1)).id, b.id); // nothing moved
});
test("a switch hands over to the takeover seam, which owns the move: nothing is written before or instead of it (R1 W1-3)", async () => {
  const root = scratch();
  const a = await addAccount(root, { provider: "claude", name: "Work" }, T0),
    b = await addAccount(root, { provider: "claude", name: "Personal" }, T0 + 1);
  await assign(root, S(1), "claude", T0);
  const before = readAccounts(root).rotations.length,
    calls = [];
  // A stand-in for W2's fenced takeover: while it runs, the store still says Work (a launch in that window takes Work,
  // matching the running process); it writes the assignment and the one history record itself.
  const w2 = async (id, acc, o) => {
    calls.push([id, acc, o]);
    assert.equal(accountOf(readAccounts(root), id).id, a.id);
    await switchSession(root, { sessionId: id, provider: "claude", account: acc.id }, {}, T0 + 2); // the interim direct write, as W2 would
    return { ok: true, message: 'Switched to account "Personal".' };
  };
  const ok = await switchSession(
    root,
    { sessionId: S(1), provider: "claude", account: "Personal" },
    { takeOver: w2 },
    T0 + 1,
  );
  assert.deepEqual(calls, [
    [S(1), { id: b.id, name: "Personal", provider: "claude" }, { reason: "manual" }],
  ]);
  assert.deepEqual([ok.ok, ok.message], [true, 'Switched to account "Personal".']);
  assert.equal(accountOf(readAccounts(root), S(1)).id, b.id);
  assert.equal(readAccounts(root).rotations.length, before + 1); // one record per move (W2's)
  const n = readAccounts(root).rotations.length;
  const no = await switchSession(
    root,
    { sessionId: S(1), provider: "claude", account: "Work" },
    { takeOver: async () => ({ ok: false, message: "A turn is running. Stop it first." }) },
    T0 + 3,
  );
  assert.deepEqual([no.ok, no.message], [false, "A turn is running. Stop it first."]);
  assert.equal(accountOf(readAccounts(root), S(1)).id, b.id); // never moved
  const boom = await switchSession(
    root,
    { sessionId: S(1), provider: "claude", account: "Work" },
    {
      takeOver: async () => {
        throw Error("token sk-ant-oat01-" + "z".repeat(40) + " at /Users/x");
      },
    },
    T0 + 4,
  );
  assert.deepEqual(
    [boom.ok, boom.message],
    [false, "The session could not switch to Work. It stays on Personal."],
  ); // no echo
  assert.equal(accountOf(readAccounts(root), S(1)).id, b.id);
  assert.equal(readAccounts(root).rotations.length, n); // no record of a move that did not happen
  assert.equal(readAccounts(root).accounts.find((x) => x.id === a.id).limitedUntil, null); // a manual switch never marks an account limited
});
test("a takeover without reply text reports an account switch", async () => {
  const root = scratch();
  await addAccount(root, { provider: "claude", name: "Work" }, T0);
  await addAccount(root, { provider: "claude", name: "Personal" }, T0 + 1);
  await assign(root, S(1), "claude", T0);
  const result = await switchSession(
    root,
    { sessionId: S(1), provider: "claude", account: "Personal" },
    { takeOver: async () => ({ ok: true }) },
    T0 + 1,
  );
  assert.equal(result.message, 'Switched to account "Personal".');
});
test("a rename keeps names unique per provider (R1 W1-6): /account <name> must pick exactly one", async () => {
  const root = scratch();
  const a = await addAccount(root, { provider: "claude", name: "Work" }, T0),
    b = await addAccount(root, { provider: "claude", name: "Personal" }, T0 + 1);
  await addAccount(root, { provider: "codex", name: "Home" }, T0 + 2);
  await assert.rejects(
    () => setAccount(root, b.id, { name: " work " }),
    /An account with that name exists/,
  );
  assert.equal((await setAccount(root, a.id, { name: "WORK" })).name, "WORK"); // its own name, another case
  assert.equal((await setAccount(root, b.id, { name: "Home" })).name, "Home"); // another provider's name is fine
});
test("the session picker lists only that provider’s accounts with their state, the current one and the default", async () => {
  const root = scratch();
  const a = await addAccount(root, { provider: "claude", name: "Work" }, T0),
    b = await addAccount(root, { provider: "claude", name: "Personal" }, T0 + 1);
  await addAccount(root, { provider: "codex", name: "Cx" }, T0 + 2);
  await assign(root, S(1), "claude", T0);
  await assign(root, S(2), "claude", T0);
  await rotate(root, S(2), "claude", { resetAt: "2026-10-01T05:00:00.000Z" }, T0 + 1);
  await setDefaultAccount(root, "claude", b.id);
  const v = sessionAccounts(readAccounts(root), S(1), "claude", T0 + 2);
  assert.equal(v.provider, "claude");
  assert.equal(v.current, a.id);
  assert.deepEqual(
    v.accounts.map((x) => [x.name, x.status.state, x.isDefault]),
    [
      ["Work", "limited", false],
      ["Personal", "ok", true],
    ],
  );
  assert.equal(sessionAccounts(readAccounts(root), S(9), "codex", T0).accounts.length, 1);
  assert.equal(sessionAccounts(readAccounts(root), S(9), "codex", T0).current, null);
});
test("credential grep: a switch and its launch put the token in the environment only -- the launch request changes nowhere else, and it is not in the store, a reply, a view or a log", async () => {
  // The provider's argv is built by the product from its own config, never from this request; that argv is checked
  // against a stub CLI in the product (claude-launch-credential.test.ts). Here: the hook may change `env` only.
  const root = scratch(),
    token = "sk-ant-oat01-" + "Q".repeat(48),
    logged = [];
  const orig = { log: console.log, error: console.error, warn: console.warn };
  for (const k of Object.keys(orig)) console[k] = (...x) => logged.push(x.map(String).join(" "));
  try {
    await addAccount(root, { provider: "claude", name: "Work" }, T0);
    const b = await addAccount(root, { provider: "claude", name: "Personal" }, T0 + 1);
    const hook = sessionOpenHook({
      root: () => root,
      keychain: { get: async () => token },
      now: () => T0,
    });
    const req = {
      agentId: S(1),
      provider: "claude",
      cwd: "/x",
      workspaceId: null,
      reason: "create",
      purpose: "interactive",
      env: { KEEP: "1" },
    };
    await hook({ request: req });
    const r = await switchSession(
      root,
      { sessionId: S(1), provider: "claude", account: "Personal" },
      {},
      T0 + 1,
    );
    const out = await hook({ request: { ...req, reason: "resume" } });
    assert.equal(out.env.CLAUDE_CODE_OAUTH_TOKEN, token);
    assert.equal(out.env.FULCRA_ACCOUNT_ID, b.id);
    const { env: _out, ...rest } = out,
      { env: _in, ...asked } = { ...req, reason: "resume" };
    assert.deepEqual(rest, asked); // only env changes
    assert.deepEqual(Object.keys(out).sort(), Object.keys(req).sort()); // no field added (no args)
    const everywhere = [
      fs.readFileSync(path.join(root, "accounts/accounts.json"), "utf8"),
      JSON.stringify(r),
      JSON.stringify(publicView(readAccounts(root), T0)),
      JSON.stringify(sessionAccounts(readAccounts(root), S(1), "claude", T0)),
      logged.join("\n"),
    ].join("\n");
    assert.equal(everywhere.includes(token), false);
    assert.equal(everywhere.includes("sk-ant-"), false);
  } finally {
    Object.assign(console, orig);
  }
});

// Source-only admission fixtures: no real provider, credential store or native process.
const admissionFailure = (e) =>
  e instanceof Error && e.message === "The pooled account launch could not be admitted";
async function admissionFixture(t, provider, count, good = []) {
  const root = scratch();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const accounts = [];
  for (let i = 0; i < count; i++) {
    const a = await addAccount(root, { provider, name: `Fixture ${i + 1}` }, T0 + i);
    await setAccount(root, a.id, { auth: "ok" });
    accounts.push(a);
    if (provider === "codex" && good.includes(i)) {
      const home = codexHome(root, a.id);
      fs.mkdirSync(home, { recursive: true });
      fs.writeFileSync(path.join(home, "auth.json"), "{}");
    }
  }
  const reads = [];
  const keychain = {
    get: async (id) => {
      reads.push(id);
      return good.includes(accounts.findIndex((a) => a.id === id)) ? "fixture-credential" : null;
    },
  };
  const request = {
    agentId: S(901),
    provider,
    purpose: "interactive",
    reason: "resume",
    env: { KEEP: "yes" },
  };
  const hook = sessionOpenHook({
    root: () => root,
    keychain,
    now: () => T0 + 100,
    env: { HOME: root, CODEX_HOME: root },
  });
  return { root, accounts, reads, request, hook, keychain };
}
test("with moving off, a limited account gives way to a free subscription account at launch (FU-430)", async (t) => {
  const f = await admissionFixture(t, "claude", 2, [1]);
  await subscriptions(f.root, ...f.accounts);
  await assign(f.root, f.request.agentId, "claude", T0);
  await rotate(
    f.root,
    f.request.agentId,
    "claude",
    { resetAt: new Date(T0 + 3600000).toISOString() },
    T0 + 1,
  );
  const out = await f.hook({ request: f.request });
  assert.equal(out.env.FULCRA_ACCOUNT_ID, f.accounts[1].id);
  assert.equal(accountOf(readAccounts(f.root), f.request.agentId).id, f.accounts[1].id);
});
for (const provider of ["claude", "codex"]) {
  test(`admission ${provider}: eight unavailable credentials do not hide the ninth usable account`, async (t) => {
    const f = await admissionFixture(t, provider, 9, [8]);
    const out = await f.hook({ request: f.request });
    assert.equal(out.env.FULCRA_ACCOUNT_ID, f.accounts[8].id);
    assert.equal(out.env.KEEP, "yes");
    // Since 6ebc34f40 (8 Oct) a missing Claude credential is not a provider rejection: the account stays retryable
    // (auth ok) and the read is tried once more. Codex still marks signing-in.
    assert.equal(
      Object.values(readAccounts(f.root).accounts).filter((a) => a.auth !== "ok").length,
      provider === "claude" ? 0 : 8,
    );
    if (provider === "claude") assert.equal(new Set(f.reads).size, 9);
  });
  test(`admission ${provider}: all 32 unavailable credentials refuse without native fallback`, async (t) => {
    const f = await admissionFixture(t, provider, 32);
    await assert.rejects(f.hook({ request: f.request }), admissionFailure);
    // Since 6ebc34f40 (8 Oct) a missing Claude credential is not a provider rejection: the account stays retryable
    // (auth ok) and the read is tried once more. Codex still marks signing-in.
    assert.equal(
      readAccounts(f.root).accounts.filter((a) => a.auth !== "ok").length,
      provider === "claude" ? 0 : 32,
    );
    if (provider === "claude") assert.equal(new Set(f.reads).size, 32);
  });
  test(`admission ${provider}: history-unknown empty and disabled pools preserve native opt-out`, async (t) => {
    for (const count of [0, 1]) {
      const f = await admissionFixture(t, provider, count);
      if (count) await setAccount(f.root, f.accounts[0].id, { enabled: false });
      assert.equal(await f.hook({ request: f.request }), f.request);
      assert.equal(f.reads.length, 0);
    }
  });
  test(`admission ${provider}: retained ended assignment refuses an empty or disabled pool`, async (t) => {
    for (const removed of [false, true]) {
      const f = await admissionFixture(t, provider, 1, [0]);
      await assign(f.root, f.request.agentId, provider, T0);
      await sessionEnded(f.root, f.request.agentId);
      if (removed) await removeAccount(f.root, f.accounts[0].id);
      else await setAccount(f.root, f.accounts[0].id, { enabled: false });
      await assert.rejects(f.hook({ request: f.request }), admissionFailure);
    }
  });
  test(`admission ${provider}: enabled but signed-out pool refuses`, async (t) => {
    const f = await admissionFixture(t, provider, 1);
    await setAccount(f.root, f.accounts[0].id, { auth: "expired" });
    await assert.rejects(f.hook({ request: f.request }), admissionFailure);
  });
  test(`admission ${provider}: explicit intent never rotates to another credential`, async (t) => {
    const f = await admissionFixture(t, provider, 2, [1]);
    await update(f.root, (s) => {
      s.assignments[f.request.agentId] = {
        accountId: f.accounts[0].id,
        provider,
        at: new Date(T0).toISOString(),
        ended: false,
        takeover: "fixture-intent",
      };
    });
    await assert.rejects(f.hook({ request: f.request }), admissionFailure);
    assert.equal(readAccounts(f.root).assignments[f.request.agentId].accountId, f.accounts[0].id);
  });
}
for (const change of [
  "disable",
  "remove",
  "auth",
  "assignment",
  "intent",
  "revoke-intent",
  "disable-pool",
]) {
  test(`admission Claude: post-credential ${change} refuses stale environment publication`, async (t) => {
    const f = await admissionFixture(t, "claude", 2, [0, 1]);
    if (change === "revoke-intent")
      await update(f.root, (s) => {
        s.assignments[f.request.agentId] = {
          accountId: f.accounts[0].id,
          provider: "claude",
          at: new Date(T0).toISOString(),
          ended: false,
          takeover: "fixture-intent",
        };
      });
    let entered, release;
    const opened = new Promise((r) => {
      entered = r;
    });
    const credential = new Promise((r) => {
      release = r;
    });
    f.keychain.get = async () => {
      entered();
      return credential;
    };
    const pending = f.hook({ request: f.request });
    await opened;
    if (change === "remove") await removeAccount(f.root, f.accounts[0].id);
    else if (change === "disable" || change === "auth")
      await setAccount(
        f.root,
        f.accounts[0].id,
        change === "disable" ? { enabled: false } : { auth: "expired" },
      );
    else
      await update(f.root, (s) => {
        if (change === "disable-pool") for (const a of s.accounts) a.enabled = false;
        if (change === "assignment") s.assignments[f.request.agentId].accountId = f.accounts[1].id;
        if (change === "intent") s.assignments[f.request.agentId].takeover = "replacement-intent";
        if (change === "revoke-intent") delete s.assignments[f.request.agentId].takeover;
      });
    release("fixture-credential");
    await assert.rejects(pending, admissionFailure);
  });
}
test("admission explicit intent success retains its target and intent", async (t) => {
  const f = await admissionFixture(t, "claude", 2, [0, 1]);
  await update(f.root, (s) => {
    s.assignments[f.request.agentId] = {
      accountId: f.accounts[1].id,
      provider: "claude",
      takeover: "fixture-intent",
      ended: false,
    };
  });
  const out = await f.hook({ request: f.request });
  assert.equal(out.env.FULCRA_ACCOUNT_ID, f.accounts[1].id);
  assert.equal(readAccounts(f.root).assignments[f.request.agentId].takeover, "fixture-intent");
});
test("admission credential and unreadable-store errors are finite and sanitized", async (t) => {
  const f = await admissionFixture(t, "claude", 1, [0]);
  f.keychain.get = async () => {
    throw Error("private fixture diagnostic");
  };
  await assert.rejects(f.hook({ request: f.request }), admissionFailure);
  fs.writeFileSync(path.join(f.root, "accounts/accounts.json"), "{");
  await assert.rejects(f.hook({ request: f.request }), admissionFailure);
});

for (const change of ["account", "assignment", "intent"]) {
  test(`admission Codex: post-credential ${change} refuses stale environment publication`, async (t) => {
    const f = await admissionFixture(t, "codex", 2, [0, 1]);
    const stat = fs.statSync;
    t.mock.method(fs, "statSync", (...args) => {
      const result = stat(...args);
      if (String(args[0]) === path.join(codexHome(f.root, f.accounts[0].id), "auth.json")) {
        const store = path.join(f.root, "accounts/accounts.json");
        const s = JSON.parse(fs.readFileSync(store, "utf8"));
        if (change === "account") s.accounts[0].enabled = false;
        if (change === "assignment") s.assignments[f.request.agentId].accountId = f.accounts[1].id;
        if (change === "intent") s.assignments[f.request.agentId].takeover = "replacement-intent";
        fs.writeFileSync(store, JSON.stringify(s));
      }
      return result;
    });
    await assert.rejects(f.hook({ request: f.request }), admissionFailure);
  });
}

test("Book local: Work replaces ambient auth while higher-priority Personal stays disabled", async (t) => {
  const f = await admissionFixture(t, "claude", 2, [1]);
  const [personal, work] = f.accounts;
  await setAccount(f.root, personal.id, { name: "Personal", enabled: false, priority: 1 });
  await setAccount(f.root, work.id, { name: "Work", enabled: true, priority: 2 });
  f.request.env = {
    KEEP: "book-fixture",
    CLAUDE_CODE_OAUTH_TOKEN: "fake-ambient-oauth",
    ANTHROPIC_API_KEY: "fake-ambient-api-key",
    ANTHROPIC_AUTH_TOKEN: "fake-ambient-auth",
  };
  const inputEnv = { ...f.request.env };
  const out = await f.hook({ request: f.request });
  // Boolean credential comparisons keep failed assertions free of credential values.
  assert.equal(out.env.CLAUDE_CODE_OAUTH_TOKEN === "fixture-credential", true);
  assert.equal(out.env.CLAUDE_CODE_OAUTH_TOKEN === inputEnv.CLAUDE_CODE_OAUTH_TOKEN, false);
  assert.equal(out.env.ANTHROPIC_API_KEY === "", true);
  assert.equal(out.env.ANTHROPIC_AUTH_TOKEN === "", true);
  assert.equal(out.env.KEEP, "book-fixture");
  assert.equal(out.env.FULCRA_ACCOUNT_ID, work.id);
  assert.equal(out.env.FULCRA_ACCOUNT_NAME, "Work");
  assert.deepEqual(f.reads, [work.id]);
  assert.equal(accountOf(readAccounts(f.root), f.request.agentId).id, work.id);
  assert.equal(readAccounts(f.root).accounts.find((a) => a.id === personal.id).enabled, false);
  for (const key of Object.keys(inputEnv)) assert.equal(f.request.env[key] === inputEnv[key], true);
});

test("Book local: unavailable enabled Work refuses ambient login before provider launch", async (t) => {
  const f = await admissionFixture(t, "claude", 2);
  const [personal, work] = f.accounts;
  await setAccount(f.root, personal.id, { name: "Personal", enabled: false, priority: 1 });
  await setAccount(f.root, work.id, { name: "Work", enabled: true, priority: 2 });
  f.request.env = {
    KEEP: "book-fixture",
    CLAUDE_CODE_OAUTH_TOKEN: "fake-ambient-oauth",
    ANTHROPIC_API_KEY: "fake-ambient-api-key",
    ANTHROPIC_AUTH_TOKEN: "fake-ambient-auth",
  };
  const inputEnv = { ...f.request.env };
  let providerLaunches = 0;
  await assert.rejects(async () => {
    await f.hook({ request: f.request });
    providerLaunches++;
  }, admissionFailure);
  assert.equal(providerLaunches, 0);
  // Only Work is read (Personal is disabled); since 6ebc34f40 an empty read is tried once more.
  assert.deepEqual([...new Set(f.reads)], [work.id]);
  assert.equal(readAccounts(f.root).accounts.find((a) => a.id === personal.id).enabled, false);
  for (const key of Object.keys(inputEnv)) assert.equal(f.request.env[key] === inputEnv[key], true);
});

for (const outcome of ["recovered", "unavailable", "missing", "revoked"]) {
  test(`Keychain launch revalidation: ${outcome} preserves expiry and admission semantics`, async (t) => {
    const f = await admissionFixture(t, "claude", 1, [0]);
    let reads = 0;
    f.keychain.get = async () => {
      reads++;
      if (reads === 1) {
        if (outcome === "revoked") await setAccount(f.root, f.accounts[0].id, { enabled: false });
        if (outcome === "missing") return null;
        throw Object.assign(Error("private fixture diagnostic"), {
          code: "ACCOUNT_KEYCHAIN_UNAVAILABLE",
        });
      }
      if (outcome === "unavailable")
        throw Object.assign(Error("private fixture diagnostic"), {
          code: "ACCOUNT_KEYCHAIN_UNAVAILABLE",
        });
      if (outcome === "missing") return null;
      return "fixture-credential";
    };
    if (outcome === "recovered") {
      const out = await f.hook({ request: f.request });
      assert.equal(out.env.FULCRA_ACCOUNT_ID, f.accounts[0].id);
    } else await assert.rejects(f.hook({ request: f.request }), admissionFailure);
    assert.equal(reads, outcome === "revoked" ? 1 : 2);
    assert.equal(readAccounts(f.root).accounts[0].auth, "ok");
    assert.equal(JSON.stringify(readAccounts(f.root)).includes("fixture-credential"), false);
  });
}
mac(
  "Keychain lookup distinguishes missing item from transient refusal without raw diagnostics",
  async () => {
    const dir = scratch(),
      bin = path.join(dir, "security");
    for (const code of [44, 1]) {
      fs.writeFileSync(bin, `#!/bin/sh\nprintf 'private fixture diagnostic' >&2\nexit ${code}\n`, {
        mode: 0o700,
      });
      const k = createKeychain({ keychain: path.join(dir, "kc"), security: bin });
      if (code === 44) assert.equal(await k.get(S(999)), null);
      else
        await assert.rejects(
          k.get(S(999)),
          (error) =>
            error.code === "ACCOUNT_KEYCHAIN_UNAVAILABLE" &&
            !JSON.stringify(error, Object.getOwnPropertyNames(error)).includes(
              "private fixture diagnostic",
            ),
        );
    }
  },
);

// ---- Windows DPAPI backend (a fake runner stands in for PowerShell; no real DPAPI call)
import { createWindowsKeychain } from "./accounts.mjs";
const winRunner = (calls) => async (bin, args, input) => {
  calls.push({ bin, args, input });
  const script = args[args.length - 1];
  return script.includes("::Protect")
    ? Buffer.from(`enc:${input}`).toString("base64")
    : Buffer.from(input.trim(), "base64").toString().replace(/^enc:/, "");
};
test("windows keychain: token goes on stdin, the file holds only ciphertext, round-trip works", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "win-kc-"));
  const calls = [];
  const k = createWindowsKeychain({ dir, powershell: "powershell.exe", runner: winRunner(calls) });
  const id = randomUUID();
  const token = "sk-ant-oat01-" + "A".repeat(40);
  await k.put(id, token);
  assert.equal(await k.get(id), token);
  assert.ok(!fs.readFileSync(path.join(dir, `${id}.dpapi`), "utf8").includes(token));
  for (const c of calls)
    assert.ok(!JSON.stringify(c.args).includes(token), "token must not be in argv");
  assert.equal(calls[0].input, token);
  await k.remove(id);
  assert.equal(await k.get(id), null);
});
test("windows keychain: refuses bad ids and tokens; a failing runner is unavailable, not a missing token", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "win-kc-"));
  const id = randomUUID();
  const ok = createWindowsKeychain({ dir, runner: winRunner([]) });
  await assert.rejects(ok.put("nope", "x".repeat(30)), /Bad account id/);
  await assert.rejects(ok.put(id, "short"), /does not look like a token/);
  await ok.put(id, "sk-ant-oat01-" + "B".repeat(40));
  const broken = createWindowsKeychain({
    dir,
    runner: async () => {
      throw Error("boom");
    },
  });
  await assert.rejects(broken.get(id), (e) => e.code === "ACCOUNT_KEYCHAIN_UNAVAILABLE");
});

test("a usage limit records its kind with limitedUntil, shows it in the public view, and clearing the limit clears it", async () => {
  const root = scratch();
  const a = await addAccount(root, { provider: "claude", name: "A" }, T0);
  assert.equal((await assign(root, S(1), "claude", T0)).account.id, a.id);
  const reset = new Date(T0 + 3600000).toISOString();
  await rotate(
    root,
    S(1),
    "claude",
    { resetAt: reset, kind: "weekly", note: "weekly limit" },
    T0 + 10,
  );
  const stored = readAccounts(root).accounts[0];
  assert.deepEqual([stored.limitedUntil, stored.limitKind], [reset, "weekly"]);
  assert.equal(publicView(readAccounts(root), T0 + 20).accounts[0].limitKind, "weekly");
  await setAccount(root, a.id, { clearLimit: true });
  const cleared = readAccounts(root).accounts[0];
  assert.deepEqual([cleared.limitedUntil, cleared.limitKind], [null, null]);
});

// Fulcra 0.2.17 (FU-59): `fulcra run --account <name>` pins a new session to that account through the launch hook.
test("a launch that names an account is pinned to it; a limited or unknown name is refused; a resume keeps its account", async () => {
  const root = scratch();
  const work = await addAccount(root, { provider: "claude", name: "Work" }, T0),
    personal = await addAccount(root, { provider: "claude", name: "Personal" }, T0 + 1);
  await subscriptions(root, work, personal);
  const keychain = { get: async (id) => "sk-ant-oat01-" + id.replaceAll("-", "") };
  const hook = sessionOpenHook({ root: () => root, keychain, now: () => T0 });
  const launch = (agentId, request) =>
    hook({ request: { agentId, provider: "claude", env: { ...request } } });
  // Priority would pick Work; the request pins Personal, by name in any case.
  const out = await launch(S(1), { FULCRA_ACCOUNT_REQUEST: "personal" });
  assert.equal(out.env.FULCRA_ACCOUNT_ID, personal.id);
  assert.equal(accountOf(readAccounts(root), S(1)).id, personal.id);
  // A resume of the same session keeps its account, whatever the request says.
  const again = await launch(S(1), { FULCRA_ACCOUNT_REQUEST: "Work" });
  assert.equal(again.env.FULCRA_ACCOUNT_ID, personal.id);
  // Without a request the pool chooses as before.
  assert.equal((await launch(S(2), {})).env.FULCRA_ACCOUNT_ID, work.id);
  // An unknown name is refused; so is a limited account.
  await assert.rejects(launch(S(3), { FULCRA_ACCOUNT_REQUEST: "Nobody" }));
  await rotate(root, S(2), "claude", { resetAt: new Date(T0 + 3600000).toISOString() }, T0 + 10);
  await assert.rejects(launch(S(4), { FULCRA_ACCOUNT_REQUEST: "Work" }));
});

// FU-77: the store reads and writes do not block the daemon's main thread on the disk.
test("the account store updates and launch assignment use no synchronous disk read, and the async read matches the sync one", async () => {
  const root = scratch();
  const sites = [];
  globalThis[Symbol.for("fulcra.syncIoMeter")] = {
    timed: (site, call) => (sites.push(site), call()),
  };
  try {
    await addAccount(root, { provider: "claude", name: "Work" }, T0);
    await addAccount(root, { provider: "claude", name: "Tommi" }, T0);
    await assign(root, S(1), "claude", T0);
    await update(root, (s) => {
      s.policy = "spread";
    });
    assert.deepEqual(sites, [], "no accounts.read or accounts.usage call on the main thread");
    assert.deepEqual(await readAccountsAsync(root), readAccounts(root));
    assert.deepEqual(await readUsageAsync(root, T0), readUsage(root, T0));
    assert.deepEqual(
      sites,
      ["accounts.read", "accounts.usage"],
      "only the explicit sync reads are counted",
    );
  } finally {
    delete globalThis[Symbol.for("fulcra.syncIoMeter")];
  }
});

test("two updates at once both land, and a missing store reads as empty", async () => {
  const root = scratch();
  assert.equal((await readAccountsAsync(root)).accounts.length, 0);
  await Promise.all([
    addAccount(root, { provider: "claude", name: "Work" }, T0),
    addAccount(root, { provider: "claude", name: "Tommi" }, T0),
  ]);
  assert.deepEqual((await readAccountsAsync(root)).accounts.map((a) => a.name).sort(), [
    "Tommi",
    "Work",
  ]);
});

// FU-112: a revoked or invalid token takes the account out of the pool, with a reason and no reset time.
test("a revoked account is marked once, shows its reason, is skipped by choose, and comes back when it is signed in again", async () => {
  const root = scratch();
  const a = await addAccount(root, { provider: "claude", name: "Work" }, T0);
  const b = await addAccount(root, { provider: "claude", name: "Tommi" }, T0 + 1);
  const first = await markAccountRevoked(root, a.id, { note: "OAuth token has been revoked" }, T0);
  const second = await markAccountRevoked(root, a.id, { note: "again" }, T0 + 5);
  assert.deepEqual([first.fresh, second.fresh], [true, false], "only the first mark is news");
  const state = readAccounts(root);
  const stored = state.accounts.find((x) => x.id === a.id);
  assert.equal(stored.revoked.reason, "OAuth token has been revoked", "the first reason is kept");
  assert.deepEqual(accountStatus(stored, T0 + 10), {
    state: "revoked",
    reason: "OAuth token has been revoked",
  });
  assert.equal(choose(state, "claude", T0 + 10).id, b.id);
  assert.equal(choose(state, "claude", T0 + 10, [b.id]), null);
  // Not a limit: nothing to wait for, so the status never expires by itself.
  assert.equal(accountStatus(stored, T0 + 30 * 86400000).state, "revoked");
  await setAccount(root, a.id, { auth: "ok" });
  assert.equal(
    accountStatus(
      readAccounts(root).accounts.find((x) => x.id === a.id),
      T0,
    ).state,
    "ok",
  );
});

test("a revoked token moves a session at once even when moving on a limit is off", async () => {
  const root = scratch();
  const a = await addAccount(root, { provider: "claude", name: "Work" }, T0);
  const b = await addAccount(root, { provider: "claude", name: "Tommi" }, T0 + 1);
  await assign(root, S(7), "claude", T0);
  const r = await rotate(
    root,
    S(7),
    "claude",
    { kind: "revoked", note: "OAuth token has been revoked" },
    T0 + 5,
  );
  assert.equal(r.to, b.id);
  assert.equal(r.reason, "revoked");
  assert.equal(r.newlyRevoked, true);
  assert.equal(accountOf(readAccounts(root), S(7)).id, b.id);
  assert.equal(readAccounts(root).accounts.find((x) => x.id === a.id).limitedUntil, null);
});

// Real native store, fake key. The helper is the only subprocess allowed to output it.
test(
  "API helper uses a native scratch store and refuses stale, disabled and revoked accounts",
  {
    skip: !["darwin", "win32"].includes(process.platform),
    timeout: 90000,
  },
  async (t) => {
    const { exec } = await import("node:child_process");
    const { promisify } = await import("node:util");
    const { apiKeyHelperCommand } = await import("./api-key-helper.mjs");
    const { scratchKeychain } = await import("./scratch-keychain.fixture.mjs");
    const root = scratch();
    const { store, env } = scratchKeychain(root);
    const a = await addAccount(root, { provider: "claude", name: "API fixture" });
    const key = `sk-ant-api03-${randomUUID()}-${randomUUID()}`;
    t.after(async () => {
      await store.remove(a.id);
    });
    await store.put(a.id, key);
    await setAccount(root, a.id, { credentialKind: "api-key" });
    const command = apiKeyHelperCommand({ root, id: a.id, env });
    assert.equal(command.includes(key), false);
    const runHelper = () =>
      promisify(exec)(command, {
        env: { HOME: process.env.HOME, SystemRoot: process.env.SystemRoot, PATH: process.env.PATH },
        timeout: 20000,
      });
    const result = await runHelper();
    assert.equal(result.stdout === key, true);
    assert.equal(result.stderr, "");
    await setAccount(root, a.id, { enabled: false });
    await assert.rejects(
      runHelper,
      (e) => !String(e.stdout).includes(key) && !String(e.stderr).includes(key),
    );
    await setAccount(root, a.id, { enabled: true, keyEpoch: randomUUID() });
    await assert.rejects(runHelper);
    await markAccountRevoked(root, a.id);
    await assert.rejects(runHelper);
    await store.remove(a.id);
    assert.equal(await store.get(a.id), null);
    const json = fs.readFileSync(path.join(root, "accounts/accounts.json"), "utf8");
    assert.equal(json.includes(key), false);
  },
);

test(
  "API launch records contain only account references and the helper, including copied authentication values",
  { skip: !["darwin", "win32"].includes(process.platform) },
  async () => {
    const root = scratch();
    const key = `sk-ant-api03-${randomUUID()}-${randomUUID()}`;
    const a = await addAccount(root, { provider: "claude", name: "API fixture" });
    const hook = sessionOpenHook({ root: () => root, keychain: { get: async () => key } });
    const out = await hook({
      request: {
        agentId: S(1),
        provider: "claude",
        purpose: "interactive",
        env: { ANTHROPIC_API_KEY: key, COPY: key },
      },
    });
    assert.equal(JSON.stringify(out).includes(key), false);
    assert.equal(JSON.stringify(readAccounts(root)).includes(key), false);
    assert.equal(out.env.ANTHROPIC_API_KEY, "");
    assert.equal(typeof out.env.FULCRA_API_KEY_HELPER, "string");
    assert.equal(out.env.FULCRA_ACCOUNT_ID, a.id);
  },
);

test(
  "orphan runtime lease: recover a crashed owner and stop its recorded child tree",
  { skip: process.platform === "win32", timeout: 15000 },
  async (t) => {
    const { spawn } = await import("node:child_process");
    const { once } = await import("node:events");
    const { processIdentity } = await import("./api-process-tree.mjs");
    const { waitForApiRuntimes } = await import("./accounts.mjs");
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "api-orphan-fixture-"));
    const id = randomUUID();
    const module = new URL("./api-runtime-channel.mjs", import.meta.url).href;
    const owner = spawn(
      process.execPath,
      [
        "--input-type=module",
        "-e",
        `
    import { spawn } from 'node:child_process';
    import { createApiRuntimeChannel } from ${JSON.stringify(module)};
    const child = spawn(process.execPath, ['-e', 'setInterval(()=>{},1000)'], {env:{},stdio:'ignore'});
    const channel = createApiRuntimeChannel({root:${JSON.stringify(root)},accountId:${JSON.stringify(id)},onStop:()=>{}});
    channel.attach(child);
    process.stdout.write(String(child.pid)+'\\n');
  `,
      ],
      { env: {}, stdio: ["ignore", "pipe", "inherit"] },
    );
    let childPid;
    t.after(() => {
      owner.kill("SIGKILL");
      if (childPid) {
        try {
          process.kill(childPid, "SIGKILL");
        } catch {}
      }
      fs.rmSync(root, { recursive: true, force: true });
    });
    const [data] = await once(owner.stdout, "data");
    childPid = Number(String(data).trim());
    assert.ok(processIdentity(childPid));
    const ownerExit = once(owner, "exit");
    owner.kill("SIGKILL");
    await ownerExit;
    await waitForApiRuntimes(root, id);
    assert.equal(processIdentity(childPid), null);
    assert.deepEqual(fs.readdirSync(path.join(root, "accounts/api-runtimes")), []);
    await waitForApiRuntimes(root, id);
  },
);

test("helper fixes the Keychain reader and uses a shell-neutral Windows entry", async () => {
  const { apiKeyHelperCommand } = await import("./api-key-helper.mjs");
  const base = {
    root: os.tmpdir(),
    id: randomUUID(),
    env: {
      FULCRA_ACCOUNTS_KEYCHAIN: "/scratch-only",
      FULCRA_ACCOUNTS_SECURITY: "/tmp/untrusted-reader",
    },
  };
  const mac = apiKeyHelperCommand({ ...base, platform: "darwin" });
  const encoded = /[A-Za-z0-9+/]{100,}={0,2}/.exec(mac)[0];
  const source = Buffer.from(encoded, "base64").toString();
  assert.equal(source.includes('"security":"/usr/bin/security"'), true);
  assert.equal(source.includes("/tmp/untrusted-reader"), false);
  // FU-467: the flag comes before -e, on both platforms; an empty list (gate flavour) leaves it out.
  assert.match(mac, /^ELECTRON_RUN_AS_NODE=1 '[^']+' '--disable-sigusr1' -e '/);
  assert.match(
    apiKeyHelperCommand({
      ...base,
      platform: "darwin",
      env: { ...base.env, ORCA_NODE_FLAGS: "[]" },
    }),
    /^ELECTRON_RUN_AS_NODE=1 '[^']+' -e '/,
  );
  const windows = apiKeyHelperCommand({ ...base, platform: "win32" });
  assert.match(
    windows,
    /^"C:\/Windows\/System32\/WindowsPowerShell\/v1.0\/powershell.exe" -NoProfile -NonInteractive -EncodedCommand [A-Za-z0-9+/=]+$/,
  );
  const script = Buffer.from(windows.split(" ").at(-1), "base64").toString("utf16le");
  assert.ok(script.startsWith("$env:ELECTRON_RUN_AS_NODE='1'; & '"));
  assert.ok(script.endsWith("; exit $LASTEXITCODE"));
  assert.match(script, /^\$env:ELECTRON_RUN_AS_NODE='1'; & '[^']+' '--disable-sigusr1' '-e' /);
  assert.equal(windows.includes('set "'), false);
  assert.ok(windows.length < 7500);
  const { inflateRawSync } = await import("node:zlib");
  const packed = /Buffer.from\(''([A-Za-z0-9+/=]+)'',''base64''\)/.exec(script)[1];
  const unpacked = inflateRawSync(Buffer.from(packed, "base64")).toString();
  assert.equal(unpacked, source);
});

test(
  "orphan recovery refuses a reused child identity and retains stop evidence",
  { timeout: 15000 },
  async (t) => {
    const { spawn } = await import("node:child_process");
    const { once } = await import("node:events");
    const { processIdentity } = await import("./api-process-tree.mjs");
    const { waitForApiRuntimes } = await import("./accounts.mjs");
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "api-identity-fixture-"));
    const id = randomUUID();
    const dead = spawn(process.execPath, ["-e", ""], { env: {}, stdio: "ignore" });
    await once(dead, "exit");
    const child = spawn(process.execPath, ["-e", "setInterval(()=>{},1000)"], {
      env: {},
      stdio: "ignore",
    });
    t.after(() => {
      child.kill("SIGKILL");
      fs.rmSync(root, { recursive: true, force: true });
    });
    const dir = path.join(root, "accounts/api-runtimes");
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, `${randomUUID()}.json`);
    fs.writeFileSync(
      file,
      JSON.stringify({
        accountId: id,
        ownerPid: dead.pid,
        childPid: child.pid,
        childStart: "different creation time",
      }),
    );
    await assert.rejects(waitForApiRuntimes(root, id), /identity changed/);
    assert.ok(processIdentity(child.pid));
    assert.equal(fs.existsSync(file), true);
  },
);

// A pooled account records its credential kind at its first launch; tests that need a known kind set it here.
const subscriptions = (root, ...accounts) =>
  Promise.all(accounts.map((a) => setAccount(root, a.id, { credentialKind: "subscription" })));
// FU-430: paid API credit is only for when every subscription account of the provider is capped.
const poolState = (accounts) => ({
  policy: "fill",
  defaults: {},
  assignments: {},
  accounts: accounts.map((a, i) => ({
    provider: "claude",
    enabled: true,
    createdAt: i,
    ...a,
  })),
});
test("choose never picks an API account while a free subscription account exists, whatever the priority", () => {
  const s = poolState([
    { id: "api", name: "work-workspace-api", credentialKind: "api-key", priority: 3 },
    { id: "sub", name: "Personal", credentialKind: "subscription", priority: 4 },
  ]);
  assert.equal(choose(s, "claude", T0).id, "sub");
  s.defaults.claude = "api";
  assert.equal(choose(s, "claude", T0).id, "sub", "not even as the default account");
});
test("choose returns the API account only when every enabled subscription account is limited", () => {
  const s = poolState([
    { id: "api", name: "work-workspace-api", credentialKind: "api-key", priority: 3 },
    {
      id: "sub",
      name: "Personal",
      credentialKind: "subscription",
      priority: 4,
      limitedUntil: new Date(T0 + 3600000).toISOString(),
    },
  ]);
  assert.equal(choose(s, "claude", T0).id, "api");
  assert.equal(
    choose(s, "claude", T0 + 7200000).id,
    "sub",
    "the subscription is back after its reset",
  );
});

test("a session bound to a limited account starts its next turn on the next free subscription (FU-430)", async () => {
  const root = scratch();
  const a = await addAccount(root, { provider: "claude", name: "Work" }, T0);
  const b = await addAccount(root, { provider: "claude", name: "Personal" }, T0 + 1);
  await subscriptions(root, a, b);
  assert.equal((await assign(root, S(1), "claude", T0)).account.id, a.id);
  await markAccountLimited(root, a.id, { resetAt: new Date(T0 + 86400000).toISOString() }, T0 + 5);
  const next = await assign(root, S(1), "claude", T0 + 10);
  assert.equal(next.account.id, b.id);
  assert.equal(next.allLimited, false);
  const log = readAccounts(root).rotations.at(-1);
  assert.deepEqual([log.from, log.to, log.reason], [a.id, b.id, "launch"]);
});
test("a limit failure mid-turn marks the account and leaves the move to the session's own next turn (FU-430)", async () => {
  const root = scratch();
  const a = await addAccount(root, { provider: "claude", name: "Work" }, T0);
  const b = await addAccount(root, { provider: "claude", name: "Personal" }, T0 + 1);
  await subscriptions(root, a, b);
  await assign(root, S(1), "claude", T0);
  const reset = new Date(T0 + 86400000).toISOString();
  const r = await rotate(root, S(1), "claude", { resetAt: reset, stopId: "stop-1" }, T0 + 10);
  assert.equal(r.to, null);
  assert.equal(readAccounts(root).accounts.find((x) => x.id === a.id).limitedUntil, reset);
  assert.equal(accountOf(readAccounts(root), S(1)).id, a.id, "the limit alone moves nobody");
  assert.equal((await assign(root, S(1), "claude", T0 + 20)).account.id, b.id);
});
test("20 sessions on a limited account and no turns: 0 switches; one turn switches only that session (FU-430)", async () => {
  const root = scratch();
  const a = await addAccount(root, { provider: "claude", name: "Work" }, T0);
  const b = await addAccount(root, { provider: "claude", name: "Personal" }, T0 + 1);
  await subscriptions(root, a, b);
  for (let i = 1; i <= 20; i++) await assign(root, S(i), "claude", T0);
  const reset = new Date(T0 + 86400000).toISOString();
  await markAccountLimited(root, a.id, { resetAt: reset }, T0 + 5);
  for (let i = 1; i <= 20; i++) await rotate(root, S(i), "claude", { resetAt: reset }, T0 + 6);
  const bound = () => Object.values(readAccounts(root).assignments).map((x) => x.accountId);
  assert.equal(bound().filter((id) => id === b.id).length, 0);
  assert.equal((await assign(root, S(7), "claude", T0 + 10)).account.id, b.id);
  assert.equal(bound().filter((id) => id === b.id).length, 1);
  assert.equal(accountOf(readAccounts(root), S(8)).id, a.id);
});
test("a session on an API account switches to a free subscription at its next turn (FU-430)", async () => {
  const root = scratch();
  const sub = await addAccount(root, { provider: "claude", name: "Personal" }, T0 + 1);
  const api = await addAccount(root, { provider: "claude", name: "Billing" }, T0);
  await subscriptions(root, sub);
  await setAccount(root, api.id, { credentialKind: "api-key" });
  await markAccountLimited(root, sub.id, { resetAt: new Date(T0 + 3600000).toISOString() }, T0);
  assert.equal((await assign(root, S(1), "claude", T0 + 1)).account.id, api.id);
  assert.equal(
    (await assign(root, S(1), "claude", T0 + 2)).account.id,
    api.id,
    "no subscription is free yet",
  );
  assert.equal(
    (await assign(root, S(1), "claude", T0 + 7200000)).account.id,
    sub.id,
    "after the reset it leaves the API account",
  );
});
test("an expired sign-in is skipped, and an unnamed old key is not a subscription (FU-430)", () => {
  const s = poolState([
    { id: "api", name: "Billing", credentialKind: "api-key", priority: 1 },
    { id: "old", name: "legacy key", priority: 2 },
    { id: "exp", name: "Personal", credentialKind: "subscription", priority: 3, auth: "expired" },
  ]);
  assert.equal(
    choose(s, "claude", T0).id,
    "old",
    "the expired one is skipped; unknown kind beats API",
  );
  s.accounts.push({
    id: "sub",
    name: "Work",
    provider: "claude",
    enabled: true,
    createdAt: 9,
    priority: 9,
    credentialKind: "subscription",
  });
  assert.equal(choose(s, "claude", T0).id, "sub");
});

// FU-443: a paid API account serves a turn while a subscription account is free -> one RISK notice per account and window.
async function riskPool() {
  const root = scratch();
  const sub = await addAccount(root, { provider: "claude", name: "Personal" }, T0 + 1);
  const api = await addAccount(root, { provider: "claude", name: "Billing" }, T0);
  await subscriptions(root, sub);
  await setAccount(root, api.id, { credentialKind: "api-key" });
  return { root, sub, api };
}
test("paidWhileFree: notice when an API account serves while a subscription is free; none when none is free; none for a subscription (FU-443)", async () => {
  const { root, sub, api } = await riskPool();
  const s = readAccounts(root);
  assert.equal(
    paidWhileFree(
      s,
      "claude",
      s.accounts.find((a) => a.id === sub.id),
      T0,
    ),
    null,
  );
  const n = paidWhileFree(
    s,
    "claude",
    s.accounts.find((a) => a.id === api.id),
    T0,
  );
  assert.equal(n.accountId, api.id);
  assert.equal(n.sent, false);
  await markAccountLimited(root, sub.id, { resetAt: new Date(T0 + 3600000).toISOString() }, T0);
  const capped = readAccounts(root);
  assert.equal(
    paidWhileFree(
      capped,
      "claude",
      capped.accounts.find((a) => a.id === api.id),
      T0 + 1,
    ),
    null,
    "every subscription is capped: paid is the plan, not a risk",
  );
});
test("paidWhileFree: no second notice for the same account and window, a new window raises one again (FU-443)", async () => {
  const { root, api } = await riskPool();
  const s = readAccounts(root);
  const acc = s.accounts.find((a) => a.id === api.id);
  assert.ok(paidWhileFree(s, "claude", acc, T0));
  assert.equal(paidWhileFree(s, "claude", acc, T0 + 60000), null);
  assert.ok(paidWhileFree(s, "claude", acc, T0 + 6 * 3600000));
  assert.equal(s.riskNotices.length, 2);
});
test("pendingRiskNotices and markRiskNoticeSent: a notice stays pending until it is sent (FU-443)", async () => {
  const { root, api } = await riskPool();
  const n = await update(root, (s) =>
    paidWhileFree(
      s,
      "claude",
      s.accounts.find((a) => a.id === api.id),
      T0,
    ),
  );
  assert.deepEqual(
    pendingRiskNotices(root).map((x) => x.key),
    [n.key],
  );
  await markRiskNoticeSent(root, n.key);
  assert.deepEqual(pendingRiskNotices(root), []);
});
// An API-key launch needs a helper command, which exists only on macOS and Windows.
test(
  "the launch hook raises one RISK notice for a pinned API launch while a subscription is free, and none for the next launch in the window (FU-443)",
  { skip: !["darwin", "win32"].includes(process.platform) },
  async () => {
    const { root, sub, api } = await riskPool();
    const key = "sk-ant-api03-" + "k".repeat(40);
    const tokens = new Map([
      [api.id, key],
      [sub.id, "sk-ant-oat01-" + "x".repeat(40)],
    ]);
    const risks = [];
    const hook = sessionOpenHook({
      root: () => root,
      keychain: { get: async (id) => tokens.get(id) ?? null },
      now: () => T0,
      onRisk: (r) => risks.push(r),
    });
    const req = (id, account) => ({
      request: {
        agentId: id,
        provider: "claude",
        cwd: "/x",
        workspaceId: null,
        reason: "create",
        purpose: "interactive",
        env: account ? { FULCRA_ACCOUNT_REQUEST: account } : {},
      },
    });
    assert.equal((await hook(req(S(1)))).env.FULCRA_ACCOUNT_ID, sub.id);
    assert.equal(risks.length, 0, "a subscription launch is no risk");
    assert.equal((await hook(req(S(2), "Billing"))).env.FULCRA_ACCOUNT_ID, api.id);
    assert.equal(risks.length, 1);
    assert.equal(risks[0].accountId, api.id);
    assert.equal(pendingRiskNotices(root).length, 1);
    await hook(req(S(3), "Billing"));
    assert.equal(risks.length, 1, "same account and window: no repeat");
    assert.equal(pendingRiskNotices(root).length, 1);
    assert.equal(JSON.stringify(readAccounts(root)).includes(key), false);
  },
);

// FU-597: a contended lock open on Windows can fail with EPERM or EBUSY while another writer deletes the lock.
test("the store lock waits on a Windows EPERM or EBUSY open and keeps EPERM fatal elsewhere", async (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "acct-lock-"));
  const platform = Object.getOwnPropertyDescriptor(process, "platform");
  const writeFile = fsp.writeFile;
  let refusals = [];
  t.mock.method(fsp, "writeFile", async (file, ...rest) => {
    const code = String(file).endsWith(".lock") ? refusals.shift() : undefined;
    if (code) throw Object.assign(new Error(`${code}: test lock refusal`), { code });
    return writeFile.call(fsp, file, ...rest);
  });
  try {
    Object.defineProperty(process, "platform", { ...platform, value: "win32" });
    refusals = ["EPERM", "EBUSY"];
    assert.equal(await withStoreLock(root, async () => "ran"), "ran");
    assert.deepEqual(refusals, []);
    Object.defineProperty(process, "platform", { ...platform, value: "linux" });
    refusals = ["EPERM"];
    await assert.rejects(
      withStoreLock(root, async () => "ran"),
      { code: "EPERM" },
    );
    assert.equal(lockHeld("EEXIST", "linux"), true);
    assert.equal(lockHeld("EBUSY", "darwin"), false);
  } finally {
    Object.defineProperty(process, "platform", platform);
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("FU-643: an account with its own weekly cap takes no new session, move or rotation at that figure; a session on it stays", async () => {
  const root = scratch();
  const work = await addAccount(root, { provider: "claude", name: "Work" }, T0),
    personal = await addAccount(root, { provider: "claude", name: "Personal" }, T0 + 1);
  await assert.rejects(setAccount(root, work.id, { weeklyLaunchCapPct: 0 }), /1 to 100/);
  await assert.rejects(setAccount(root, work.id, { weeklyLaunchCapPct: 50.5 }), /1 to 100/);
  await setAccount(root, work.id, { weeklyLaunchCapPct: 50 });
  assert.equal(publicView(readAccounts(root), T0).accounts[0].weeklyLaunchCapPct, 50);
  assert.equal((await assign(root, S(1), "claude", T0)).account.id, work.id); // no reading: nothing held back
  writeUsage(root, { [work.id]: week(49), [personal.id]: week(95) });
  assert.equal((await assign(root, S(2), "claude", T0)).account.id, work.id); // under its cap
  writeUsage(root, { [work.id]: week(50), [personal.id]: week(95) });
  // Personal is past the global 90% too, but Work is at its own cap: hard stop, Personal is used.
  assert.equal((await assign(root, S(3), "claude", T0)).account.id, personal.id);
  assert.equal((await assign(root, S(1), "claude", T0 + 5)).account.id, work.id); // running session keeps Work
  assert.equal(choose(readAccounts(root), "claude", T0, [personal.id], readUsage(root, T0)), null); // no move onto Work
  await setAccount(root, work.id, { weeklyLaunchCapPct: null });
  assert.equal(
    choose(readAccounts(root), "claude", T0, [personal.id], readUsage(root, T0)).id,
    work.id,
  ); // cap removed
});

// FU-798: a usage read taken after the local limit mark and under every limit cancels the mark.
async function markedAccount(reportFor) {
  const root = scratch();
  const a = await addAccount(root, { provider: "claude", name: "Personal" }, T0);
  await setAccount(root, a.id, { credentialKind: "subscription" });
  const reset = new Date(T0 + 4 * 86400000).toISOString();
  await markAccountLimited(root, a.id, { resetAt: reset, kind: "weekly" }, T0 + 1000);
  if (reportFor) {
    const window = (usedPct) => ({ usedPct, resetsAt: reset });
    fs.writeFileSync(
      path.join(root, "accounts", "usage-reports.json"),
      JSON.stringify({
        v: 1,
        reports: [{ accountId: a.id, provider: "claude", ...reportFor(window) }],
      }),
    );
  }
  return accountStatus(readAccounts(root).accounts[0], T0 + 3600000);
}
test("a newer usage read at 3% with the same reset clears the local limit mark (FU-798)", async () => {
  const status = await markedAccount((w) => ({
    status: "ok",
    observedAt: new Date(T0 + 2000).toISOString(),
    fiveHour: w(1),
    weekly: w(3),
  }));
  assert.equal(status.state, "ok");
});
test("a newer usage read at 100% keeps the local limit mark (FU-798)", async () => {
  const status = await markedAccount((w) => ({
    status: "ok",
    observedAt: new Date(T0 + 2000).toISOString(),
    fiveHour: w(10),
    weekly: w(100),
  }));
  assert.deepEqual([status.state, status.source], ["limited", "local"]);
});
test("a limited status in a newer read keeps the local limit mark (FU-798)", async () => {
  const status = await markedAccount((w) => ({
    status: "limited",
    observedAt: new Date(T0 + 2000).toISOString(),
    fiveHour: w(10),
    weekly: w(50),
  }));
  assert.equal(status.state, "limited");
});
test("no usage read keeps the local limit mark (FU-798)", async () => {
  assert.equal((await markedAccount(null)).state, "limited");
});
test("a usage read older than the mark keeps the local limit mark (FU-798)", async () => {
  const status = await markedAccount((w) => ({
    status: "ok",
    observedAt: new Date(T0 + 500).toISOString(),
    fiveHour: w(1),
    weekly: w(3),
  }));
  assert.equal(status.state, "limited");
});
test("a newer usage read with no usable window keeps the local limit mark (FU-798)", async () => {
  const none = await markedAccount(() => ({
    status: "ok",
    observedAt: new Date(T0 + 2000).toISOString(),
    fiveHour: null,
    weekly: null,
  }));
  assert.equal(none.state, "limited");
  const empty = await markedAccount(() => ({
    status: "ok",
    observedAt: new Date(T0 + 2000).toISOString(),
    fiveHour: {},
    weekly: null,
  }));
  assert.equal(empty.state, "limited");
});
