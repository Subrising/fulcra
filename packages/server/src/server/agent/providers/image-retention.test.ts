import { readdir, writeFile, utimes, mkdir, link } from "node:fs/promises";
import path from "node:path";
import type { ReadSql } from "../../database/index.js";
import { expect, test, vi } from "vitest";
import { trimProviderImages, MAX_PRIVATE_FILES, MAX_PRIVATE_BYTES } from "./image-retention.js";
import { createTempDirSync, removeTempDirSync } from "../../../test-utils/temp-dir.js";

test.each([
  { files: 2, bytes: 100, expected: ["b", "c"] },
  { files: 3, bytes: 4, expected: ["c"] },
  { files: 3, bytes: 6, expected: ["a", "b", "c"] },
])(
  "oldest images leave first at $files files and $bytes bytes",
  async ({ files, bytes, expected }) => {
    expect([MAX_PRIVATE_FILES, MAX_PRIVATE_BYTES]).toEqual([2000, 1073741824]);
    const dir = createTempDirSync("image-limit-");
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
      removeTempDirSync(dir);
    }
  },
);

test("retained child images survive eviction, including split text", async () => {
  const { openTestTimelineDatabase } = await import("../timeline/testing.js");
  const { createStoredAgentTimeline } = await import("../timeline/index.js");
  const home = createTempDirSync("retained-images-");
  const dir = path.join(home, "paseo-attachments");
  await mkdir(dir, { mode: 0o700 });
  const files = ["a", "b", "c"].map((letter) => path.join(dir, letter.repeat(64) + ".png"));
  for (const [i, file] of files.entries()) {
    await writeFile(file, "data");
    await utimes(file, 100 + i, 100 + i);
  }
  const db = openTestTimelineDatabase(path.join(home, "paseo.db"));
  try {
    const timeline = createStoredAgentTimeline(db);
    const id = "chat";
    await timeline.create({ agentId: id });
    const createdAt = new Date().toISOString();
    const child = { agentId: id, subagentId: "child" };
    await timeline.recordChild(child, () => ({
      id: "child",
      parentAgentId: id,
      parentSubagentId: null,
      provider: "claude",
      title: null,
      description: null,
      status: "running",
      createdAt,
      updatedAt: createdAt,
      toolCallId: null,
      cwd: null,
      subtitle: null,
    }));
    await timeline.recordChildEntries(
      child,
      [files[0]!.slice(0, -20), files[0]!.slice(-20)].map((text) => ({
        item: { type: "assistant_message" as const, text },
        timestamp: createdAt,
        turnId: "turn",
      })),
    );
    await timeline.retainDeleted({
      id,
      createdAt,
      provider: "claude",
      providerSessionId: null,
      title: null,
      labels: {},
      cwd: home,
      workspaceId: null,
      projectId: null,
      parentId: null,
    });
    await trimProviderImages(dir, files[2]!, { files: 1, bytes: 100 });
    expect((await readdir(dir)).sort()).toEqual([
      path.basename(files[0]!),
      path.basename(files[2]!),
    ]);
  } finally {
    db.close();
    removeTempDirSync(home);
  }
});

test("retention yields on large histories and pins only existing images", async () => {
  const { openTestTimelineDatabase } = await import("../timeline/testing.js");
  const { createStoredAgentTimeline } = await import("../timeline/index.js");
  const home = createTempDirSync("retention-scan-");
  const dir = path.join(home, "paseo-attachments");
  const name = "b".repeat(64) + ".png";
  const missing = "c".repeat(64) + ".png";
  const db = openTestTimelineDatabase(path.join(home, "paseo.db"));
  try {
    await mkdir(dir, { mode: 0o700 });
    await writeFile(path.join(dir, name), "image");
    const timeline = createStoredAgentTimeline(db);
    const id = "chat";
    await timeline.create({ agentId: id });
    const total = 1001;
    db.write((sql) => {
      sql.run(
        `WITH RECURSIVE entries(n) AS (VALUES(1) UNION ALL SELECT n+1 FROM entries WHERE n<?)
         INSERT INTO timeline_rows(scope_id,seq_start,seq_end,span_start,identity_live,turn_trigger,item_type,row)
         SELECT s.id,n,n,1,0,1,'user_message',json_object('seq',n,'item',json_object('type','user_message','text',CASE n WHEN ? THEN ? ELSE ? END))
         FROM entries JOIN timeline_scopes s ON s.agent_id=?`,
        total,
        total,
        name,
        missing,
        id,
      );
      sql.run(
        `INSERT INTO timeline_text(scope_id,seq_start,seq,text_json)
         SELECT scope_id,1,seq_start,json_quote(?) FROM timeline_rows`,
        missing,
      );
    });

    const rows: number[] = [];
    const chunks: number[] = [];
    const rowBatches: number[] = [];
    const textBatches: number[] = [];
    let waiting = false;
    const read = db.read.bind(db);
    db.read = (fn) =>
      read((sql) => {
        const pendingAtStart = waiting;
        const rowStart = rows.length;
        const textStart = chunks.length;
        const result = fn({
          ...sql,
          *iterate<T>(query: string, ...params: Parameters<ReadSql["iterate"]>[1][]) {
            const text = query.includes("timeline_text");
            for (const row of sql.iterate<T>(query, ...params)) {
              const key = row as { seq_start: number; seq: number };
              if (text) chunks.push(key.seq);
              else rows.push(key.seq_start);
              yield row;
            }
          },
        });
        const rowCount = rows.length - rowStart;
        const textCount = chunks.length - textStart;
        if (rowCount) rowBatches.push(rowCount);
        if (textCount) textBatches.push(textCount);
        if (rowCount || textCount) {
          expect(pendingAtStart, "Next scan read started before the queued task ran").toBe(false);
          expect(rowCount + textCount, "Rows consumed in one database read").toBeLessThanOrEqual(
            1000,
          );
          waiting = true;
          setImmediate(() => {
            waiting = false;
          });
        }
        return result;
      });
    // Keep the time budget from masking a missing row limit.
    const clock = vi.spyOn(performance, "now").mockReturnValue(0);
    try {
      await timeline.retainDeleted({
        id,
        title: null,
        provider: "codex",
        providerSessionId: null,
        cwd: home,
        createdAt: new Date().toISOString(),
        labels: {},
        workspaceId: null,
        projectId: null,
        parentId: null,
      });
    } finally {
      clock.mockRestore();
    }
    expect(rowBatches).toEqual([1000, 1]);
    expect(textBatches).toEqual([1000, 1]);
    const expected = Array.from({ length: total }, (_, i) => i + 1);
    expect(rows).toEqual(expected);
    expect(chunks).toEqual(expected);
    expect(db.read((sql) => sql.all("SELECT name FROM retained_images"))).toEqual([{ name }]);
  } finally {
    db.close();
    removeTempDirSync(home);
  }
});
