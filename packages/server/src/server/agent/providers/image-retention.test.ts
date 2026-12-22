import { mkdtemp, readdir, rm, writeFile, utimes, mkdir, link } from "node:fs/promises";
import path from "node:path";
import { tmpdir } from "node:os";
import { expect, test } from "vitest";
import { trimProviderImages, MAX_PRIVATE_FILES, MAX_PRIVATE_BYTES } from "./image-retention.js";

test.each([
  { files: 2, bytes: 100, expected: ["b", "c"] },
  { files: 3, bytes: 4, expected: ["c"] },
  { files: 3, bytes: 6, expected: ["a", "b", "c"] },
])(
  "oldest images leave first at $files files and $bytes bytes",
  async ({ files, bytes, expected }) => {
    expect([MAX_PRIVATE_FILES, MAX_PRIVATE_BYTES]).toEqual([2000, 1073741824]);
    const dir = await mkdtemp(path.join(tmpdir(), "image-limit-"));
    const name = (letter: string) => path.join(dir, letter.repeat(64) + ".png");
    try {
      for (const [i, letter] of ["a", "b", "c"].entries()) {
        await writeFile(name(letter), letter.repeat(i + 1));
        await utimes(name(letter), 100 + i, 100 + i);
      }
      await writeFile(path.join(dir, "notes"), "untouched");
      await mkdir(name("d"));
      await link(path.join(dir, "notes"), name("e"));
      await trimProviderImages(dir, name("c"), { files, bytes });
      expect((await readdir(dir)).sort()).toEqual(
        [
          ...expected.map((letter) => path.basename(name(letter))),
          path.basename(name("d")),
          path.basename(name("e")),
          "notes",
        ].sort(),
      );
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  },
);
