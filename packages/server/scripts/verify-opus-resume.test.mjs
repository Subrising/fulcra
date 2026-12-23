import test from "node:test";
import assert from "node:assert/strict";
import { assessRequest, priorBlocks, createReceiver } from "./verify-opus-resume.mjs";
test("C3 the first loopback provider request determines the verdict", async () => {
  const receiver = await createReceiver(expected, "check");
  try {
    for (const payload of [body([]), body()]) {
      const response = await fetch("http://127.0.0.1:" + receiver.port + "/v1/messages?beta=true", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      assert.equal(response.status, 400);
      assert.equal((await response.text()).includes("synthetic"), false);
    }
    assert.equal(receiver.result().pass, false);
    assert.equal(receiver.result().matched, 0);
  } finally {
    receiver.close();
  }
});
const model = "claude-opus-5-6";
const blocks = ["one", "two"].map((value) => ({
  type: "thinking",
  thinking: "synthetic-" + value,
  signature: "fixture-" + value,
}));
const rows = blocks.map((block) => ({
  type: "assistant",
  message: { model, role: "assistant", content: [block] },
}));
const expected = priorBlocks(rows);
const body = (content = blocks) => ({
  model,
  stream: true,
  system: "fixture",
  tools: [{ name: "tool" }],
  messages: [
    { role: "assistant", content },
    { role: "user", content: [{ type: "text", text: "check" }] },
  ],
});
test("C3 C19 request proof checks exact prior blocks and reports totals only", () => {
  const report = assessRequest(body(), expected, "check");
  assert.equal(report.pass, true);
  assert.equal(report.matched, 2);
  assert.equal(report.tools, 1);
  assert.equal(JSON.stringify(report).includes("synthetic"), false);
});
test("C3 C19 fail on absent, altered, reordered, partial or unrelated requests", () => {
  for (const request of [
    body([]),
    body([blocks[1]]),
    body(blocks.toReversed()),
    body([{ ...blocks[0], signature: "different" }, blocks[1]]),
    body([{ ...blocks[0], thinking: "changed" }, blocks[1]]),
    { ...body(), model: "claude-opus-5" },
    { ...body(), messages: [] },
  ]) {
    assert.equal(assessRequest(request, expected, "check").pass, false);
  }
  assert.equal(assessRequest(body(), [], "check").pass, false);
  assert.equal(assessRequest(body(), expected, "other").pass, false);
});
