import { expect, it } from "vitest";
import type { PluginAgentSnapshot } from "@getpaseo/plugin";
import { sessions, sessionText, previewSize } from "./sessions.js";

function agent(id: string, status: PluginAgentSnapshot["status"] = "idle", jobs = 0) {
  return {
    ref: { kind: "agent", hostId: "0", id, key: JSON.stringify(["0", id]) },
    hostId: "0",
    title: id,
    status,
    background: false,
    attentionReason: null,
    backgroundWork: { count: jobs },
  } as PluginAgentSnapshot;
}
it("sorts by priority, name and key and keeps failed chats with idle chats", () => {
  const rows = [
    agent("Z", "running"),
    agent("C", "error"),
    agent("B"),
    agent("A", "initializing"),
    agent("F", "idle", 2),
    { ...agent("E"), pendingPermissionCount: 1 },
    { ...agent("D"), title: "B" },
    agent("closed", "closed"),
    { ...agent("helper"), background: true },
  ]
    .filter(sessions.where)
    .toReversed()
    .sort(sessions.orderBy);
  expect(rows.map((row) => row.ref.id)).toEqual(["A", "Z", "E", "F", "B", "D", "C"]);
  expect(rows.map((row) => sessionText(row).state)).toEqual([
    "Starting",
    "Working",
    "Needs input",
    "Working in background (2 jobs)",
    "Idle",
    "Idle",
    "Failed",
  ]);
  expect(sessionText(agent("a", "idle", 1)).state).toBe("Working in background (1 job)");
  expect(sessionText({ ...agent("z", "running"), pendingPermissionCount: 2 }).state).toBe(
    "Needs input",
  );
  expect(rows.map((row) => sessions.groupBy(row)[1])).toEqual([
    "running",
    "running",
    "input",
    "background",
    "idle",
    "idle",
    "idle",
  ]);
  expect(sessions.groupBy(rows[2])).toContain("priority:0");
  const old = { ...agent("old"), attentionReason: "permission" as const };
  expect(sessionText(old).state).toBe("Idle");
  expect(previewSize(4)).toBe(8);
  expect(previewSize(11)).toBe(11);
});
