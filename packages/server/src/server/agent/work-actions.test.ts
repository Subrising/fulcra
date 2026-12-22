import { randomUUID } from "node:crypto";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test, afterEach } from "vitest";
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
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true, maxRetries: 4 });
});
function fixture() {
  const dir = mkdtempSync(join(tmpdir(), "assignment-"));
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
    return executeWorkAction({ store, storage, serverId: "here", actor }, action, args);
  }
  return { run, store, labels, dir };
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
  work_assign: assign,
  work_submit: submit,
  work_review: review,
  work_cancel: cancel,
  work_raise_limit: raise,
};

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
