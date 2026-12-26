// The finished list as plain functions: newest first, and a search that needs no exact title.
const DAY = 86_400_000;
const SMALL = new Set(
  "a an and are at did do for from has have in is it my of on our show that the this to was were what when where which who with".split(
    " ",
  ),
);
const plain = (text) =>
  String(text ?? "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
/** "voices" finds "voice": a word matches by its start, without a plural s. */
const stem = (word) => (word.length > 3 ? word.replace(/(?:es|s)$/, "") : word);

/** Sessions show only in a search. With several words, the results with the most words come first. */
export function findIn(items, query) {
  const time = (i) => Date.parse(i.at ?? "") || 0;
  const words = plain(query)
    .split(" ")
    .filter((w) => w && !SMALL.has(w))
    .map(stem);
  if (!plain(query))
    return items.filter((i) => i.kind !== "session").sort((a, b) => time(b) - time(a));
  if (!words.length) return [];
  return items
    .map((item) => {
      const text = ` ${plain(`${item.title} ${item.project ?? ""} ${item.media?.label ?? ""}`)}`;
      return { item, hits: words.filter((w) => text.includes(` ${w}`)).length };
    })
    .filter((r) => r.hits > 0)
    .sort(
      (a, b) =>
        b.hits - a.hits ||
        Number(a.item.kind === "session") - Number(b.item.kind === "session") ||
        time(b.item) - time(a.item),
    )
    .map((r) => r.item);
}
export function dayName(at, now = Date.now()) {
  const t = Date.parse(at ?? "");
  if (!Number.isFinite(t)) return "Earlier";
  const start = (ms) => new Date(ms).setHours(0, 0, 0, 0);
  const days = Math.round((start(now) - start(t)) / DAY);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  return new Date(t).toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}
