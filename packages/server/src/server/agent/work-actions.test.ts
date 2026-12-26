import { randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync, symlinkSync } from "node:fs";
import { createTempDirSync, removeTempDirSync } from "../../test-utils/temp-dir.js";
import { join } from "node:path";
import { expect, test, afterEach, vi } from "vitest";
import {
  PARENT_AGENT_ID_LABEL,
  PARENT_SERVER_ID_LABEL,
  REPORTS_TO_LABEL,
} from "@getpaseo/protocol/agent-labels";
import { resolveAgentMcpCaller } from "../auth.js";
import { WorkAcceptanceStore, liveCandidateId, digest } from "./work-acceptance.js";
import { authenticatedWorkActor, executeWorkAction, type WorkAction } from "./work-actions.js";
import type { StoredAgentRecord } from "./agent-storage.js";

const dirs: string[] = [];
afterEach(() => {
  for (const dir of dirs.splice(0)) removeTempDirSync(dir);
});
function fixture(deliver = vi.fn(async (_recipient: string, _message: string, _id: string) => {})) {
  const dir = createTempDirSync("assignment-");
  dirs.push(dir);
  const store = new WorkAcceptanceStore({ file: join(dir, "items.json") });
  const labels: Record<string, string> = { [PARENT_AGENT_ID_LABEL]: "lead" };
  const storage = {
    async get(id: string) {
      return ["worker", "lead", "other", "second"].includes(id)
        ? ({ id, cwd: dir, labels: id === "worker" ? labels : {} } as StoredAgentRecord)
        : null;
    },
  };
  async function run(
    id: string | undefined,
    action: WorkAction,
    args: unknown,
    query?: string,
    local = false,
  ) {
    const proof = randomUUID();
    const caller = await resolveAgentMcpCaller({
      authorizationHeader: id ? "Bearer " + proof : undefined,
      queryCallerAgentId: query,
      localIpc: local,
      passwordHash: undefined,
      resolveAgentToken: (value) => (value === proof && id ? id : null),
    });
    const actor = authenticatedWorkActor(caller, local, query !== undefined);
    return executeWorkAction({ store, storage, serverId: "here", actor, deliver }, action, args);
  }
  return { run, store, labels, dir, deliver, storage };
}
const assign = {
  item: "one",
  project: "project",
  workerId: "worker",
  goal: "goal",
  requestId: "first",
  approvalClass: "milestone",
};
const submit = {
  item: "one",
  candidateKind: "commit",
  candidateId: "abc",
  checks: [{ command: "check", exitCode: 0 }],
  passed: true,
  evidence: "ok",
};
const review = {
  item: "one",
  approve: true,
  candidateId: "abc",
  evidenceDigest: digest("ok"),
  milestone: "phase",
};
const cancel = { item: "one", reason: "stop" };
const raise = { ...cancel, turnLimit: 5000 };
const inputs = {
  work_release_wait: {
    item: "one",
    workerId: "worker",
    jobId: "job",
    since: "time",
    receipt: { item: "one", workerId: "worker", jobId: "job", reference: "reference" },
  },
  work_assign: assign,
  work_submit: submit,
  work_review: review,
  work_cancel: cancel,
  work_raise_limit: raise,
};

test.each([true, false])(
  "audit 01 reject once across concurrency and restart (delivery %s)",
  async (success) => {
    const { run, store, deliver, storage, dir } = fixture();
    if (!success)
      deliver.mockImplementation(async (recipient) => {
        if (recipient === "worker") throw new Error("lost reply");
      });
    await run("lead", "work_assign", assign);
    await run("worker", "work_submit", submit);
    const reject = { item: "one", approve: false, findings: "verify again" };
    await Promise.all([run("lead", "work_review", reject), run("lead", "work_review", reject)]);
    const reloaded = new WorkAcceptanceStore({ file: join(dir, "items.json") });
    const outcome = await executeWorkAction(
      { actor: { kind: "agent", id: "lead" }, store: reloaded, storage, deliver },
      "work_review",
      reject,
    );
    expect(deliver.mock.calls.map(([id]) => id)).toEqual(success ? ["worker"] : ["worker", "lead"]);
    expect(deliver.mock.calls[0]?.[1]).toContain("verify again");
    expect(outcome).toMatchObject({
      state: "RUNNING",
      workerId: "worker",
      rejections: [{ delivered: success, delivery: success ? "delivered" : "unknown" }],
    });
    if (!success) expect(deliver.mock.calls[1]?.[1]).toMatch(/uncertain/i);
    await expect(store.assertCanClose("worker")).rejects.toMatchObject({ code: "unverified" });
  },
);

test("audit 01 uncertain delivery after a crash warns the lead once without replay", async () => {
  const { run, store, dir, deliver } = fixture();
  await run("lead", "work_assign", assign);
  await run("worker", "work_submit", submit);
  await store.reserveRejection("one", { kind: "lead", id: "lead" }, "check again", "worker");
  const { warnUncertainReviews } = await import("./work-actions.js");
  for (let i = 0; i < 2; i++)
    await warnUncertainReviews(new WorkAcceptanceStore({ file: join(dir, "items.json") }), deliver);
  expect(deliver.mock.calls.map(([id]) => id)).toEqual(["lead"]);
  expect(deliver.mock.calls[0]?.[1]).toContain("uncertain");
});

test("audit 01 a missing dispatch receipt warns the lead without retrying", async () => {
  const { run, deliver } = fixture();
  await run("lead", "work_assign", assign);
  await run("worker", "work_submit", submit);
  let ready!: () => void;
  const started = new Promise<void>((r) => {
    ready = r;
  });
  deliver.mockImplementationOnce(async () => {
    ready();
    await new Promise<void>(() => {});
  });
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  try {
    const pending = run("lead", "work_review", {
      item: "one",
      approve: false,
      findings: "check again",
    });
    await started;
    await vi.advanceTimersByTimeAsync(61000);
    expect(deliver.mock.calls.map(([id]) => id)).toEqual(["worker", "lead"]);
    await pending;
  } finally {
    vi.useRealTimers();
  }
});

test("C12 reject an unknown wait once without approval or a new worker", async () => {
  const { store, run, deliver } = fixture();
  await run("lead", "work_assign", assign);
  for (let i = 0; i < 3; i++)
    store.recordStopRepeat("worker", { stopHook: true, toolAction: false });
  await run("lead", "work_assign", assign);
  const rejection = { item: "one", approve: false, findings: "Recover the receipt" };
  await expect(run("other", "work_review", rejection)).rejects.toThrow();
  await run("lead", "work_review", rejection);
  await run("lead", "work_review", rejection);
  expect(store.forWorker("worker")?.state).toBe("RUNNING");
  expect(store.forWorker("worker")?.waitingFor).toBeUndefined();
  expect(deliver).toHaveBeenCalledTimes(1);
  await expect(store.assertCanClose("worker")).rejects.toThrow();
});
test("audit 05 only the bound lead or local owner may release an exact durable wait", async () => {
  const { run, store, dir } = fixture();
  await run("lead", "work_assign", assign);
  store.declareJob("worker", "job-7");
  for (let i = 0; i < 3; i++)
    store.recordStopRepeat("worker", { stopHook: true, toolAction: false });
  const waiting = await run("lead", "work_assign", assign);
  const release = {
    item: "one",
    workerId: "worker",
    jobId: "job-7",
    since: store.get("one")!.waitingFor!.since,
    receipt: { item: "one", workerId: "worker", jobId: "job-7", reference: "output/file-7" },
  };
  for (const who of [undefined, "worker", "other", "second"])
    await expect(run(who, "work_release_wait", release)).rejects.toThrow();
  for (const patch of [
    { callerId: "lead" },
    { item: "other" },
    { workerId: "second" },
    { jobId: "wrong" },
    { since: "old" },
    { receipt: "" },
    { receipt: "receipt-only" },
    { receipt: { ...release.receipt, jobId: "other" } },
    { receipt: { ...release.receipt, workerId: "other" } },
    { receipt: { ...release.receipt, item: "other" } },
    { receipt: { ...release.receipt, reference: " " } },
  ])
    await expect(run("lead", "work_release_wait", { ...release, ...patch })).rejects.toThrow();
  await expect(
    run("lead", "work_review", { item: "one", approve: false, findings: "bypass" }),
  ).rejects.toThrow(/wait/i);
  expect(waiting).toMatchObject({ state: "WAITING" });
  expect(store.get("one")?.state).toBe("WAITING");
  await run("lead", "work_release_wait", release);
  await expect(run("lead", "work_release_wait", release)).rejects.toThrow();
  const next = new WorkAcceptanceStore({ file: join(dir, "items.json") });
  expect(next.get("one")).toMatchObject({
    state: "RUNNING",
    waitReleases: [{ jobId: "job-7", by: { kind: "lead", id: "lead" } }],
  });
  await expect(next.assertCanClose("worker")).rejects.toMatchObject({ code: "unverified" });
});

test("audit 05 ownerless waits remain visible to leads and require local owner release", async () => {
  const { run, store, storage } = fixture();
  await run(undefined, "work_assign", assign, undefined, true);
  store.declareJob("worker", "job-9");
  for (let i = 0; i < 3; i++)
    store.recordStopRepeat("worker", { stopHook: true, toolAction: false });
  await run(undefined, "work_assign", assign, undefined, true);
  const { visibleWorkWaits } = await import("./work-actions.js");
  const lead = { kind: "agent" as const, id: "lead" };
  const read = async (id: string) => ({
    ...(await storage.get(id))!,
    labels: { "fulcra.role": id === "lead" ? "planning" : "implementation" },
  });
  const list = await visibleWorkWaits(store, lead, read);
  expect(list).toMatchObject([
    { item: "one", workerId: "worker", jobId: "job-9", ownerMissing: true },
  ]);
  expect(await visibleWorkWaits(store, { kind: "agent", id: "other" }, read)).toEqual([]);
  const release = {
    item: "one",
    workerId: "worker",
    jobId: "job-9",
    since: store.get("one")!.waitingFor!.since,
    receipt: { item: "one", workerId: "worker", jobId: "job-9", reference: "record/9" },
  };
  await expect(run("lead", "work_release_wait", release)).rejects.toThrow();
  await run(undefined, "work_release_wait", release, undefined, true);
  expect(store.get("one")?.state).toBe("RUNNING");
});

test("bound worker submits and owning lead manages the assigned job", async () => {
  const { run, store } = fixture();
  await run("lead", "work_assign", assign);
  await run("lead", "work_raise_limit", raise);
  await run("worker", "work_submit", submit);
  await expect(run("worker", "work_review", review)).rejects.toThrow(/owning lead/);
  await run("lead", "work_review", review);
  expect(store.get("one")?.state).toBe("APPROVED");
});
test.each(["other", "second", undefined])(
  "another lead, another worker or absent identity cannot act (%s)",
  async (id) => {
    const { run, store } = fixture();
    await run("lead", "work_assign", assign);
    for (const action of Object.keys(inputs) as WorkAction[]) {
      await expect(run(id, action, inputs[action])).rejects.toThrow(
        /owning lead|assigned worker|authenticated session/,
      );
    }
    expect(store.get("one")?.revision).toBe(1);
  },
);
test("a caller field or query is refused even when it matches the session", async () => {
  const { run, store } = fixture();
  for (const action of Object.keys(inputs) as WorkAction[]) {
    const id = action === "work_submit" ? "worker" : "lead";
    await expect(run(id, action, { ...inputs[action], callerAgentId: id })).rejects.toThrow(
      /caller identity/,
    );
    await expect(run(id, action, inputs[action], id)).rejects.toThrow(/authenticated session/);
  }
  await expect(run("other", "work_assign", assign, "lead")).rejects.toThrow(
    /authenticated session/,
  );
  await expect(run(undefined, "work_assign", assign, "lead", true)).rejects.toThrow(
    /authenticated session/,
  );
  expect(store.get("one")).toBeUndefined();
});
test("only the local owner path grants owner actions and cannot submit as a worker", async () => {
  const { run, store } = fixture();
  expect(
    authenticatedWorkActor({ kind: "owner", callerAgentId: undefined }, false, false),
  ).toBeUndefined();
  await run(undefined, "work_assign", assign, undefined, true);
  await expect(run(undefined, "work_submit", submit, undefined, true)).rejects.toThrow(
    /assigned worker/,
  );
  await run(undefined, "work_cancel", cancel, undefined, true);
  expect(store.get("one")?.state).toBe("CANCELLED");
});
test("reporting line supersedes the parent and a changed line revokes old lead access", async () => {
  const { run, labels } = fixture();
  labels[REPORTS_TO_LABEL] = "other@here";
  await expect(run("lead", "work_assign", assign)).rejects.toThrow(/owning lead/);
  await run("other", "work_assign", assign);
  labels[REPORTS_TO_LABEL] = "lead";
  await expect(run("other", "work_cancel", cancel)).rejects.toThrow(/owning lead/);
  await expect(run("lead", "work_cancel", cancel)).rejects.toThrow(/owning lead/);
});
test("a parent on a different host does not grant access", async () => {
  const { run, labels } = fixture();
  labels[PARENT_SERVER_ID_LABEL] = "away";
  await expect(run("lead", "work_assign", assign)).rejects.toThrow(/owning lead/);
});
test("artifact verification reads only files in the assigned directory", async () => {
  const { dir, run, store } = fixture();
  await run("lead", "work_assign", assign);
  const cwd = join(dir, "work");
  mkdirSync(cwd);
  writeFileSync(join(dir, "outside"), "outside");
  writeFileSync(join(cwd, "inside"), "inside");
  symlinkSync(dir, join(cwd, "outside-link"), "junction");
  const check = (path: string) =>
    liveCandidateId({
      ...store.get("one")!,
      cwd,
      candidate: { kind: "artifact", path, id: "abc" },
    });
  expect(await check(join(dir, "outside"))).toBeNull();
  expect(await check(join(cwd, "outside-link", "outside"))).toBeNull();
  expect(await check("inside")).toBe(digest("inside"));
});
