// For you: the card contract, version 1. One gate, in plain JavaScript, so the plugin, the preview and the tests run
// the same rules. An agent that asks badly gets the exact reason back, and the owner never sees that card.
import { personalMatch, plainLanguageCheck } from "../cc/refs.mjs";

export const CARD_KINDS = Object.freeze(["pick", "review", "decide", "do"]);
export const CARD_LIMITS = Object.freeze({
  question: 90,
  why: 140,
  label: 24,
  result: 90,
  ifSkipped: 140,
  project: 40,
  mediaLabel: 60,
  options: 4,
  media: 4,
  seconds: 7200,
  words: 4000,
  marks: 50,
  markWords: 1000,
});
/** The answer "none of these" on a pick. It is always offered, so no option may use this key. */
export const NEITHER = "neither";
/** How long an answer can be taken back. */
export const UNDO_MS = 8000;

const CARD_ID = /^[a-z0-9][a-z0-9-]{0,99}$/;
const OPTION_KEY = /^[A-Za-z0-9][A-Za-z0-9-]{0,31}$/;
const OWNER =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(?:@[A-Za-z0-9._-]{1,128})?$/;
const LEDGER_CODE = /(?<![A-Za-z0-9])[A-Z]{1,6}-\d{1,6}(?![A-Za-z0-9])/;
// Short forms a person on a phone knows. Anything else in capitals must be explained in brackets.
const KNOWN_SHORT = new Set(
  "AI AM CD CEO DVD EU FAQ GB GPS HD ID IT KB MB MP NZ OK PC PDF PM PS QR SMS TB TV UK US USA USB UTC VIP WIFI".split(
    " ",
  ),
);
const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

function shortForms(text) {
  const found = [];
  for (const m of text.matchAll(/(?<![A-Za-z0-9-])[A-Z][A-Z0-9]{1,7}(?![A-Za-z0-9-])/g)) {
    if (KNOWN_SHORT.has(m[0])) continue;
    const after = text.slice(m.index + m[0].length);
    const before = text.slice(0, m.index);
    if (/^\s*\([^)]+\)/.test(after) || /[a-z]\s*\($/.test(before)) continue;
    found.push(m[0]);
  }
  return found;
}
/** Why a text is not plain words, or an empty list. */
function wordProblems(name, text) {
  const out = [];
  if (LEDGER_CODE.test(text))
    out.push(`${name} has a tracking code (${LEDGER_CODE.exec(text)[0]})`);
  for (const what of plainLanguageCheck(text)) out.push(`${name} has ${what}`);
  const personal = personalMatch(text);
  if (personal) out.push(`${name} has ${personal}`);
  for (const s of shortForms(text))
    out.push(`${name} has a short form that is not explained (${s})`);
  if (/[\r\n]/.test(text)) out.push(`${name} has more than one line`);
  return out;
}
const webUrl = (value) =>
  typeof value === "string" &&
  value.length <= 2000 &&
  /^https?:\/\/[^\s/]+(?:\/\S*)?$/i.test(value);

/** The gate. Returns every reason to refuse, in plain words. An empty list means the card is ready. */
// oxlint-disable-next-line complexity -- one ordered sequence of checks, kept as it runs
export function checkCard(card) {
  if (!isObject(card)) return ["The card is not an object"];
  const reasons = [];
  const text = (name, value, max, { required = true } = {}) => {
    if (value === undefined && !required) return;
    if (typeof value !== "string" || !value.trim()) {
      reasons.push(`${name} is empty`);
      return;
    }
    if (value.length > max)
      reasons.push(`${name} has ${value.length} characters; the limit is ${max}`);
    reasons.push(...wordProblems(name, value));
  };
  const media = (name, value, seen) => {
    if (!isObject(value)) {
      reasons.push(`${name} is not a media item`);
      return;
    }
    if (!["video", "audio", "image", "link"].includes(value.kind))
      reasons.push(`${name} has an unknown kind`);
    else if (seen && value.kind === "link")
      reasons.push(`${name} is a link; the owner must see or hear it here`);
    if (!webUrl(value.url)) reasons.push(`${name} has no address that starts with http or https`);
    if (value.seconds !== undefined && !(Number.isFinite(value.seconds) && value.seconds > 0))
      reasons.push(`${name} has a length that is not a number of seconds`);
    text(`${name} label`, value.label, CARD_LIMITS.mediaLabel, { required: false });
  };
  if (typeof card.id !== "string" || !CARD_ID.test(card.id))
    reasons.push("The id must be small letters, numbers and hyphens, 100 at most");
  if (!CARD_KINDS.includes(card.kind)) reasons.push(`The kind must be ${CARD_KINDS.join(", ")}`);
  text("The project", card.project, CARD_LIMITS.project);
  text("The question", card.question, CARD_LIMITS.question);
  if (typeof card.question === "string" && (card.question.match(/\?/g) ?? []).length > 1)
    reasons.push("The question asks more than one thing");
  text("The reason (why)", card.why, CARD_LIMITS.why, { required: false });
  text("ifSkipped", card.ifSkipped, CARD_LIMITS.ifSkipped);
  const options = Array.isArray(card.options) ? card.options : [];
  if (!options.length) reasons.push("There is no option to choose");
  if (options.length > CARD_LIMITS.options)
    reasons.push(`There are ${options.length} options; the limit is ${CARD_LIMITS.options}`);
  if (card.kind === "pick" && options.length === 1) reasons.push("A pick needs at least 2 options");
  const keys = new Set();
  let recommended = 0;
  options.forEach((option, i) => {
    const name = `Option ${i + 1}`;
    if (!isObject(option)) {
      reasons.push(`${name} is not an option`);
      return;
    }
    if (typeof option.key !== "string" || !OPTION_KEY.test(option.key))
      reasons.push(`${name} has no valid key`);
    else if (option.key.toLowerCase() === NEITHER)
      reasons.push(`${name} uses the key "${NEITHER}", which is always offered on a pick`);
    else if (keys.has(option.key)) reasons.push(`${name} repeats the key ${option.key}`);
    keys.add(option.key);
    text(`${name} label`, option.label, CARD_LIMITS.label);
    text(`${name} result`, option.result, CARD_LIMITS.result);
    if (option.recommended) recommended++;
    if (option.media !== undefined) media(`${name} media`, option.media, card.kind === "pick");
    else if (card.kind === "pick") reasons.push(`${name} has nothing to see or hear`);
  });
  if (recommended > 1) reasons.push("More than one option is recommended");
  if (card.media !== undefined && !Array.isArray(card.media)) reasons.push("media is not a list");
  const list = Array.isArray(card.media) ? card.media : [];
  if (card.kind === "review" && !list.length) reasons.push("A review has nothing to see or hear");
  if (list.length > CARD_LIMITS.media)
    reasons.push(`There are ${list.length} media items; the limit is ${CARD_LIMITS.media}`);
  list.forEach((m, i) => media(`Media ${i + 1}`, m, false));
  if (!Number.isFinite(card.seconds) || card.seconds <= 0 || card.seconds > CARD_LIMITS.seconds)
    reasons.push("seconds must be the true time to answer");
  if (card.later !== undefined && card.later !== true)
    reasons.push("later must be true, or left out");
  if (typeof card.askedAt !== "string" || !Number.isFinite(Date.parse(card.askedAt)))
    reasons.push("askedAt is not a date");
  if (!isObject(card.owner) || !OWNER.test(card.owner.sessionId ?? ""))
    reasons.push("The owner session id is not complete");
  if (!isObject(card.owner) || typeof card.owner.name !== "string" || !card.owner.name.trim())
    reasons.push("The owner has no name");
  if (
    !isObject(card.source) ||
    typeof card.source.evidence !== "string" ||
    !card.source.evidence.trim()
  )
    reasons.push("source.evidence is empty");
  return reasons;
}

/** 95 -> "1:35". */
export function clockTime(seconds) {
  const s = Math.max(0, Math.floor(Number(seconds) || 0));
  const h = Math.floor(s / 3600),
    m = Math.floor((s % 3600) / 60),
    rest = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${rest}` : `${m}:${rest}`;
}
/** "7 things need you. About 6 minutes." */
export function needsYou(cards) {
  const now = cards.filter((card) => !card.later);
  if (!now.length) return "Nothing needs you.";
  const things = now.length === 1 ? "1 thing needs you." : `${now.length} things need you.`;
  const time = timeFor(now);
  return `${things} ${time[0].toUpperCase()}${time.slice(1)}.`;
}
/** The questions that can wait: "11 small ones, about 5 minutes". */
export function smallOnes(cards) {
  return `${cards.length === 1 ? "1 small one" : `${cards.length} small ones`}, ${timeFor(cards)}`;
}
function timeFor(cards) {
  const minutes = Math.round(cards.reduce((n, c) => n + (Number(c.seconds) || 0), 0) / 60);
  if (minutes < 1) return "less than a minute";
  if (minutes >= 90) return `about ${Math.round(minutes / 60)} hours`;
  return `about ${minutes} ${minutes === 1 ? "minute" : "minutes"}`;
}
/** An answer whose result starts with "Say" or "Mark" needs the owner's words, so the text field opens at once. */
export function asksForWords(option) {
  return /^(?:say|mark)\s/i.test(option.result ?? "");
}
export function choiceLabel(card, choice) {
  if (choice === null || choice === undefined) return null;
  if (choice === NEITHER) return card.options.length > 2 ? "None of these" : "Neither";
  return card.options.find((o) => o.key === choice)?.label ?? null;
}
/** Why an answer cannot be taken for this card, or null. */
export function answerProblem(card, answer) {
  const words = typeof answer.words === "string" ? answer.words.trim() : "";
  if (answer.choice !== null) {
    const allowed =
      card.options.some((o) => o.key === answer.choice) ||
      (card.kind === "pick" && answer.choice === NEITHER);
    if (!allowed) return "That choice is not on this card any more.";
  } else if (card.wordsNeedChoice) return "Choose one of the answers. Your words go with it.";
  else if (!words && !answer.marks.length) return "The answer is empty.";
  if (words.length > (card.wordsMax ?? CARD_LIMITS.words))
    return `Your words are too long. The limit is ${card.wordsMax ?? CARD_LIMITS.words} characters.`;
  if (card.plainWordsOnly && personalMatch(words))
    return `Your words have ${personalMatch(words)}. Take it out and send again.`;
  return null;
}
/** What the owner session reads. The person's words are quoted, never rewritten. */
export function ownerMessage(card, answer) {
  const lines = [`Answer to your question "${card.question}" (card ${card.id}).`];
  const label = choiceLabel(card, answer.choice);
  if (label !== null) lines.push(`Choice: ${label} (${answer.choice}).`);
  if (answer.words?.trim()) lines.push(`Words: "${answer.words.trim()}"`);
  for (const mark of answer.marks) {
    const all = [...(card.media ?? []), ...card.options.flatMap((o) => (o.media ? [o.media] : []))];
    const name = all.length > 1 ? all.find((m) => m.url === mark.mediaUrl)?.label : null;
    lines.push(
      `At ${clockTime(mark.atSeconds)}${name ? ` in ${name}` : ""}: ${mark.words.trim() ? `"${mark.words.trim()}"` : "(marked, no words)"}`,
    );
  }
  return lines.join("\n");
}
