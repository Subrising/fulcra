// FU-898: Anthropic refuses the account itself (plan ended, payment due, 403). No I/O.
import test from "node:test";
import assert from "node:assert/strict";
import { parseLimitLine, parseRevokedLine } from "./limit-line.mjs";

// The exact last answer of the sessions on 22 and 25 Dec 2026.
const PLAN_ENDED =
  "Claude Code can't use your Claude subscription, usually because your plan has ended or a payment is past due · Pay or renew at https://claude.ai/settings/billing (if you just paid, try again shortly)";
const FORBIDDEN =
  'API Error: 403 {"type":"error","error":{"type":"permission_error","message":"OAuth authentication is currently not allowed for this organization.","details":{"error_code":"oauth_not_allowed_for_organization"}}}';

test("a refused plan is an account that is down, without a reset time", () => {
  for (const line of [
    PLAN_ENDED,
    PLAN_ENDED.replace("can't", "can’t"),
    `  ${PLAN_ENDED}\n`,
    FORBIDDEN,
    `Failed to authenticate. ${FORBIDDEN}`,
  ]) {
    assert.deepEqual(
      parseRevokedLine(line),
      { kind: "revoked", reset: null, zone: null, resetAt: null },
      line.slice(0, 60),
    );
    assert.equal(parseLimitLine(line, Date.now()), null, "never a usage limit");
  }
});

test("other refusals and prose are not read as a refused account", () => {
  for (const line of [
    // The CLI says that a new start may help: no proof about the account.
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
    assert.equal(parseRevokedLine(line), null, String(line).slice(0, 60));
});
