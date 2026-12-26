import { Readable } from "node:stream";
import { expect, test } from "vitest";
import { readJsonLines } from "./json-lines.js";

async function lines(...chunks: string[]) {
  const found: string[] = [];
  for await (const line of readJsonLines(Readable.from(chunks))) found.push(line);
  return found;
}

test("characters that only look like line ends stay inside their line", async () => {
  const text = JSON.stringify({ text: "a\u2028b\u2029c\u0085d" });
  expect(await lines(`${text}\n${text}\n`)).toEqual([text, text]);
});

test("splits at \\n and \\r\\n across chunks, and keeps a last line without an end", async () => {
  expect(await lines("one\r", "\ntw", "o\n\nthr", "ee")).toEqual(["one", "two", "", "three"]);
  expect(await lines("")).toEqual([]);
});

test("a very long line in many chunks is one line", async () => {
  const chunk = "x".repeat(65_536);
  const found = await lines(...Array.from({ length: 512 }, () => chunk), "\nnext\n");
  expect(found.map((line) => line.length)).toEqual([512 * 65_536, 4]);
});
