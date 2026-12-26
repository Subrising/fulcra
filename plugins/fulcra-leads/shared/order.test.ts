import { expect, it } from "vitest";
import { compareLeads, leadTitle } from "./order.js";

const agent = (title: string | null, labels: Record<string, string> = {}) => ({ title, labels });

it("puts the main assistant first and the others by name", () => {
  const list = [
    agent("zulu lead"),
    agent("Alpha shop lead"),
    agent("Zebra main", { "fulcra.seat": "main-assistant" }),
    agent("Lead 10"),
    agent("lead 2"),
    agent("  "),
  ];
  expect(list.sort(compareLeads).map(leadTitle)).toEqual([
    "Zebra main",
    "Alpha shop lead",
    "Lead",
    "lead 2",
    "Lead 10",
    "zulu lead",
  ]);
  expect(leadTitle(agent(null, { "fulcra.seat": "main-assistant" }))).toBe("Main assistant");
});
