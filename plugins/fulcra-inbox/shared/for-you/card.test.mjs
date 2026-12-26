import test from "node:test";
import assert from "node:assert/strict";
import {
  answerProblem,
  asksForWords,
  checkCard,
  choiceLabel,
  clockTime,
  needsYou,
  ownerMessage,
  smallOnes,
} from "./card.mjs";

const OWNER = "00000000-0000-4000-8000-000000000001";
const video = (n) => ({ kind: "video", url: `https://media.example/${n}.mp4` });
const card = (over = {}) => ({
  id: "cover-1",
  project: "Paper Lantern",
  kind: "pick",
  question: "Which cover is better?",
  options: [
    { key: "a", label: "Blue", result: "Blue goes on the page.", media: video("a") },
    {
      key: "b",
      label: "Red",
      result: "Red goes on the page.",
      recommended: true,
      media: video("b"),
    },
  ],
  ifSkipped: "Nothing moves until you answer.",
  seconds: 40,
  askedAt: "2026-01-02T03:04:05Z",
  owner: { sessionId: OWNER, name: "Cover maker" },
  source: { evidence: "The two covers are done." },
  ...over,
});
const refuses = (over, reason) => {
  const reasons = checkCard(card(over));
  assert.ok(
    reasons.some((r) => reason.test(r)),
    `expected ${reason} in ${JSON.stringify(reasons)}`,
  );
};

test("a good card of every kind passes", () => {
  const plain = [{ key: "yes", label: "Yes", result: "It starts today." }];
  assert.deepEqual(checkCard(card()), []);
  assert.deepEqual(checkCard(card({ kind: "review", media: [video("a")], options: plain })), []);
  assert.deepEqual(checkCard(card({ kind: "decide", options: plain })), []);
  assert.deepEqual(checkCard(card({ kind: "do", options: plain })), []);
});
test("length is measured at the limit", () => {
  const q = (n) => `${"a ".repeat(n / 2 - 1)}b?`;
  assert.equal(q(90).length, 90);
  assert.deepEqual(checkCard(card({ question: q(90) })), []);
  refuses({ question: `${q(90)}!` }, /question has 91 characters; the limit is 90/);
  const label = (text) => ({
    options: card().options.map((o, i) => (i ? o : Object.assign({}, o, { label: text }))),
  });
  assert.deepEqual(checkCard(card(label("abcd ".repeat(4) + "abcd"))), []);
  refuses(label("abcd ".repeat(4) + "abcde"), /Option 1 label has 25 characters; the limit is 24/);
});
test("codes, ids, paths, commits and unexplained short forms are refused by name", () => {
  refuses({ question: "Is AB-401 done?" }, /tracking code \(AB-401\)/);
  refuses({ why: "Session 4f9bcef5 needs it." }, /why\) has a hash/);
  refuses({ question: "Is out/final/cut.py good?" }, /a file path/);
  refuses({ ifSkipped: "Commit 332cb9a7a stays." }, /ifSkipped has a hash/);
  refuses({ question: "Is the TTFB good?" }, /short form that is not explained \(TTFB\)/);
  assert.deepEqual(checkCard(card({ question: "Is the TTFB (time to first byte) good?" })), []);
  assert.deepEqual(checkCard(card({ question: "Is the USB drive in the PC?" })), []);
});
test("a card without a way to answer it is refused", () => {
  refuses({ options: [] }, /no option/);
  refuses({ kind: "decide", options: undefined }, /no option/);
  refuses(
    { options: card().options.map(({ media: _media, ...o }) => o) },
    /Option 1 has nothing to see or hear/,
  );
  refuses({ kind: "review" }, /review has nothing to see or hear/);
  refuses({ ifSkipped: "  " }, /ifSkipped is empty/);
  refuses({ options: [card().options[0]] }, /at least 2 options/);
});
test("unsafe ids, addresses and owners are refused", () => {
  refuses({ id: "../../etc/passwd" }, /The id must be/);
  const at = (url) => ({
    options: card().options.map((o) => Object.assign({}, o, { media: { kind: "video", url } })),
  });
  refuses(at("file:///tmp/a.mp4"), /no address that starts with http/);
  refuses(at("javascript:alert(1)"), /no address that starts with http/);
  refuses({ owner: { sessionId: "4f9bcef5", name: "x" } }, /owner session id is not complete/);
  refuses(
    { options: card().options.map((o) => Object.assign({}, o, { key: "neither" })) },
    /which is always offered/,
  );
});
test("nonsense input gives reasons and does not throw", () => {
  for (const value of [null, [], "card", 4, {}, { options: [null], media: [null] }])
    assert.ok(checkCard(value).length > 0);
});
test("the sentence counts things and minutes", () => {
  assert.equal(needsYou([]), "Nothing needs you.");
  assert.equal(needsYou([{ seconds: 20 }]), "1 thing needs you. Less than a minute.");
  assert.equal(needsYou(Array(7).fill({ seconds: 51 })), "7 things need you. About 6 minutes.");
});
test("a card that can wait passes the gate and is not in the first sentence", () => {
  assert.deepEqual(checkCard(card({ later: true })), []);
  for (const later of [false, "yes", 1, null]) refuses({ later }, /later must be true/);
  const now = { seconds: 90 },
    wait = { seconds: 200, later: true };
  assert.equal(needsYou([now, wait, now]), "2 things need you. About 3 minutes.");
  assert.equal(needsYou([wait]), "Nothing needs you.");
  assert.equal(smallOnes([wait]), "1 small one, about 3 minutes");
  assert.equal(smallOnes([{ seconds: 10 }, { seconds: 10 }]), "2 small ones, less than a minute");
  assert.equal(needsYou([{ seconds: 7200 }]), "1 thing needs you. About 2 hours.");
});
test("only a result that asks for words opens the text field", () => {
  for (const result of ["Say the numbers you like.", "say what bothers you", "Mark the moment."])
    assert.equal(asksForWords({ result }), true, result);
  for (const result of ["Saying no stops it.", "You say yes or no later.", "Market opens.", ""])
    assert.equal(asksForWords({ result }), false, result);
});
test("an answer keeps the time of each mark with the exact words", () => {
  const c = card({ kind: "review", media: [video("a")] });
  const text = ownerMessage(c, {
    choice: null,
    words: null,
    marks: [{ mediaUrl: video("a").url, atSeconds: 95.7, words: "the music is too loud" }],
  });
  assert.match(text, /At 1:35.*: "the music is too loud"/);
  assert.equal(clockTime(3725), "1:02:05");
});
test("neither is an answer on a pick only, and an empty answer is refused", () => {
  const empty = { choice: null, words: "  ", marks: [] };
  assert.equal(answerProblem(card(), { ...empty, choice: "neither" }), null);
  assert.equal(choiceLabel(card(), "neither"), "Neither");
  assert.match(
    answerProblem(card({ kind: "decide" }), { ...empty, choice: "neither" }),
    /not on this card/,
  );
  assert.match(answerProblem(card(), empty), /empty/);
  assert.match(
    answerProblem({ ...card(), wordsNeedChoice: true }, { ...empty, words: "yes" }),
    /Choose one/,
  );
});
