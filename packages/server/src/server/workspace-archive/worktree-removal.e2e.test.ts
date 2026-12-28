import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { createTempDir, removeTempDir } from "../../test-utils/temp-dir.js";
import path from "node:path";
import { test, expect } from "vitest";
import { createDaemonTestContext } from "../test-utils/index.js";

test("forced archive reports the retained checkout and preserves an ignored secret", async () => {
  const ctx = await createDaemonTestContext();
  const cwd = await createTempDir("ignored-worktree-");
  try {
    execFileSync("git", ["init", "-b", "main"], { cwd });
    execFileSync(
      "git",
      [
        "-c",
        "user.name=Test",
        "-c",
        "user.email=test@example.invalid",
        "-c",
        "commit.gpgsign=false",
        "commit",
        "--allow-empty",
        "-m",
        "initial",
      ],
      { cwd },
    );
    writeFileSync(path.join(cwd, ".git/info/exclude"), ".env\n");
    const created = await ctx.client.createPaseoWorktree({
      cwd,
      worktreeSlug: "ignored",
      action: "branch-off",
      refName: "main",
    });
    const folder = created.workspace!.workspaceDirectory;
    writeFileSync(path.join(folder, ".env"), "only copy");
    const archived = await ctx.client.archiveWorkspace(created.workspace!.id, undefined, {
      force: true,
    });
    expect(archived.error).toBeNull();
    expect(archived.archivedAt).toBeTruthy();
    expect(archived.removedDirectory).toBe(false);
    expect(archived.directoryLeftBehind?.reason).toContain(".env");
    expect(readFileSync(path.join(folder, ".env"), "utf8")).toBe("only copy");
  } finally {
    await ctx.cleanup();
    await removeTempDir(cwd);
  }
});
