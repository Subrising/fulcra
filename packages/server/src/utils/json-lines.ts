import type { Readable } from "node:stream";

/**
 * The lines of a JSON lines stream, split at "\n" (a "\r" before it is dropped).
 *
 * Do not use node:readline for JSON lines: it also splits at U+2028 and U+2029, which are
 * legal inside a JSON string, so one such character makes a good file unreadable.
 * The stream must have an encoding.
 */
export async function* readJsonLines(input: Readable): AsyncGenerator<string> {
  // A long line arrives in many chunks. Join them once, at its end.
  let parts: string[] = [];
  const line = (last: string) => {
    parts.push(last);
    const text = parts.join("");
    parts = [];
    return text.endsWith("\r") ? text.slice(0, -1) : text;
  };
  for await (const chunk of input as AsyncIterable<string>) {
    let start = 0;
    for (let end = chunk.indexOf("\n"); end >= 0; end = chunk.indexOf("\n", start)) {
      yield line(chunk.slice(start, end));
      start = end + 1;
    }
    if (start < chunk.length) parts.push(chunk.slice(start));
  }
  if (parts.length) yield line("");
}
