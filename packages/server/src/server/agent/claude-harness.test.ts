import { expect, it } from "vitest";
import {
  normalizeClaudeRuntimeModelId as normalize,
  getClaudeManifestModels,
  claudeManifestModelSupportsFastMode,
  claudeManifestModelSupportsUltracode,
} from "./providers/claude/model-manifest.js";
import { fingerprintLimitResumeBinding } from "../limit-resume/binding.js";
import { IDLE_TURN_PROMPT } from "../idle-turn-recovery.js";
import { finishNoticeWanted } from "../finish-notice-filter.js";
import { sessionToolPolicy, isPaseoToolEnabled } from "./paseo-tool-policy.js";
import { formatAgentMessage } from "./agent-messages/envelope.js";
import { buildProviderSwitchHandoff } from "./provider-switch/handoff-context.js";
import { summarizeAgentActivity } from "./activity-curator.js";
import type { AgentSessionConfig } from "./agent-sdk-types.js";

it("C1 keep runtime minor versions on the first options change", () => {
  for (const family of ["opus", "sonnet"]) {
    const id = "claude-" + family + "-5-6";
    expect(normalize(id)).toBe(id);
    expect(normalize("region." + id + "-v1")).toBe(id);
    expect(normalize("region.claude-" + family + "-5-77-v1")).toBeNull();
    expect(
      getClaudeManifestModels(undefined, new Set([id])).find((x) => x.id === id)?.label,
    ).toContain("5.6");
    expect(getClaudeManifestModels(undefined, new Set()).some((x) => x.id === id)).toBe(false);
  }
  expect(normalize("region.claude-opus-5-20261101")).toBe("claude-opus-5");
  expect(claudeManifestModelSupportsFastMode("claude-opus-5-6")).toBe(true);
  expect(claudeManifestModelSupportsUltracode("claude-opus-5-6")).toBe(true);
});
it("C1 an advertised newer Opus must not label 5.5 latest", () => {
  const models = getClaudeManifestModels(undefined, new Set(["claude-opus-5-6"]));
  expect(models.find((m) => m.id === "claude-opus-5-5")?.description).not.toMatch(/latest/i);
});
it("C18 discovered 5.6 models start at medium with xhigh available", () => {
  for (const id of ["claude-opus-5-6", "claude-sonnet-5-6"]) {
    const model = getClaudeManifestModels(undefined, new Set([id])).find((x) => x.id === id);
    expect(model?.defaultThinkingOptionId).toBe("medium");
    expect(model?.thinkingOptions?.some((o) => o.id === "xhigh")).toBe(true);
  }
});
it.each(["fast_mode", "ultracode", "plan_mode"])("C2 bind %s without extending identity", (key) => {
  const provider = key === "plan_mode" ? "codex" : "claude";
  const fp = (value: unknown, account = "a", p = provider, extra = {}) =>
    fingerprintLimitResumeBinding(
      { provider: p, cwd: ".", providerOptions: { [key]: value, ...extra } } as AgentSessionConfig,
      {
        provider: p,
        cwd: ".",
        sessionId: "s",
        account,
        appendSystemPrompt: "",
        lastUserMessageAt: null,
      },
    );
  expect(fp(false)).not.toBeNull();
  expect(fp(true)).not.toBeNull();
  expect(fp(true)).not.toBe(fp(false));
  expect(fp(true)).not.toBe(fp(true, "other"));
  expect(fp(true, "a", provider === "claude" ? "codex" : "claude")).toBeNull();
  expect(fp("invalid")).toBeNull();
  expect(fp(false, "a", provider, { untrusted: true })).toBeNull();
});
it("C8 nudge identifies Fulcra and makes a background job conditional", () => {
  expect(IDLE_TURN_PROMPT).toMatch(/Fulcra/);
  expect(IDLE_TURN_PROMPT).toMatch(/if .*job|job if/i);
});
it("C9 the actual filter drops plain and noncanonical finishes", () => {
  for (const line of ["FYI", "- DONE", "## DONE", "Done:"])
    expect(finishNoticeWanted(line)).toBe(false);
  expect(finishNoticeWanted("Work\n**DONE** ok")).toBe(true);
});
it("C13 lead preset exposes only authorized review and release additions", () => {
  const lead = sessionToolPolicy(undefined, { "fulcra.mcp": "lead" }, {});
  for (const name of ["work_review", "work_release_wait"])
    expect(isPaseoToolEnabled(lead, name)).toBe(true);
  for (const name of [
    "supervisor_inbox",
    "supervisor_acknowledge",
    "work_cancel",
    "work_raise_limit",
  ])
    expect(isPaseoToolEnabled(lead, name)).toBe(false);
  expect(
    isPaseoToolEnabled(
      sessionToolPolicy({ disabledTools: ["work_review"] }, { "fulcra.mcp": "lead" }, {}),
      "work_review",
    ),
  ).toBe(false);
});
it("C14 keep an agent brief as attributed history outside the 80 row tail", () => {
  const brief = formatAgentMessage({
    id: "m1",
    source: { kind: "agent-message", agentId: "lead-7" },
    text: "Inspect the draft",
  });
  const row = (seq: number, text: string) => ({
    seq,
    seqStart: seq,
    seqEnd: seq,
    sourceSeqRanges: [[seq, seq] as [number, number]],
    timestamp: "t",
    collapsed: [],
    item: { type: "user_message" as const, text },
  });
  const build = (prompt: string) =>
    buildProviderSwitchHandoff({
      fromProvider: "claude",
      toProvider: "codex",
      firstPrompt: row(1, prompt),
      rows: Array.from({ length: 80 }, (_, i) => row(i + 2, "next")),
      hasOlder: true,
    });
  const result = build(brief);
  expect(result.attachment?.text).toContain("Inspect the draft");
  expect(result.attachment?.text).toContain("lead-7");
  expect(result.attachment?.text).not.toContain("[User] Inspect");
  expect(result.summary.includedItems).toBeLessThanOrEqual(80);
  const notice = formatAgentMessage({
    id: "m2",
    source: { kind: "agent-notification", agentId: "lead-7", event: "finished" },
    text: "old notice",
  });
  expect(build(notice).attachment?.text).not.toContain("old notice");
});
it("C15 bound default activity and retain explicit zero", () => {
  const rows = Array.from({ length: 101 }, (_, i) => ({
    type: "user_message" as const,
    text: "row-" + i + " " + "x".repeat(256),
  }));
  const bytes = (limit?: number) => Buffer.byteLength(summarizeAgentActivity(rows, limit).content);
  console.log("MEASURE activity bytes", bytes(), bytes(20), bytes(0));
  expect(bytes()).toBeLessThan(bytes(0));
  expect(bytes()).toBe(bytes(20));
  expect(summarizeAgentActivity(rows).content).toContain("row-100");
});
it("C19 launch tool sets change when labels change", () => {
  const before = sessionToolPolicy(undefined, { "fulcra.mcp": "lead" }, {});
  const after = sessionToolPolicy(undefined, { "fulcra.mcp": "off" }, {});
  expect(isPaseoToolEnabled(before, "list_agents")).toBe(true);
  expect(isPaseoToolEnabled(after, "list_agents")).toBe(false);
});
