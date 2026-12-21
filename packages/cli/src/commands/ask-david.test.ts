import { describe, expect, it } from "vitest";
import { createCli } from "../cli.js";
import { askDavid, readCards, refusalText } from "./ask-david.js";

describe("fulcra ask-david", () => {
  it("accepts one card or a list, and names bad input", () => {
    expect(readCards('{"id":"a"}')).toEqual([{ id: "a" }]);
    expect(readCards('[{"id":"a"},{"id":"b"}]')).toHaveLength(2);
    expect(() => readCards("[]")).toThrow("The file has no card");
    expect(() => readCards("{")).toThrow("The file is not valid JSON");
  });

  it("sends the cards to the host gate and prints every reason", async () => {
    const calls: unknown[] = [];
    const refused = [{ card: "a", reasons: ["The question is empty", "ifSkipped is empty"] }];
    const result = await askDavid(
      {
        invokePluginRpc: async (_plugin, method, input) => {
          calls.push({ method, input });
          return { ok: false, refused };
        },
      },
      [{ id: "a" }],
    );
    expect(calls).toEqual([
      { method: "organization.for-you.ask", input: { cards: [{ id: "a" }] } },
    ]);
    expect(refusalText(result.refused)).toBe(
      "Refused: a\n  - The question is empty\n  - ifSkipped is empty",
    );
  });

  it("does not change fulcra ask", () => {
    const names = createCli().commands.map((command) => command.name());
    expect(names.filter((name) => name === "ask")).toHaveLength(1);
    expect(names).toContain("ask-david");
  });
});
