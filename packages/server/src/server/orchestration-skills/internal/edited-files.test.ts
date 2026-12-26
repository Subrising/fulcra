import { promises as fs } from "node:fs";
import path from "node:path";
import { beforeEach, expect, it } from "vitest";
import { createTempDir } from "../../../test-utils/temp-dir";
import { autoUpdateInstalledSkills, installSkills, type SkillTargets } from "./operations";

let root: string;
let targets: SkillTargets;
const all = { mode: "all" as const };
const read = (...parts: string[]) => fs.readFile(path.join(root, ...parts), "utf8");

async function ship(name: string, text: string) {
  await fs.mkdir(path.join(targets.sourceDir, name), { recursive: true });
  await fs.writeFile(path.join(targets.sourceDir, name, "SKILL.md"), text);
}

beforeEach(async () => {
  root = await createTempDir("skill-edits-");
  targets = {
    sourceDir: path.join(root, "bundle"),
    installDirs: [path.join(root, "agents"), path.join(root, "claude")],
    codexDir: path.join(root, "codex"),
  };
  await ship("paseo", "version 1");
  await ship("paseo-help", "help 1");
  await installSkills(targets, all);
});

it("keeps a changed file after two starts and updates an unchanged one", async () => {
  await fs.writeFile(path.join(root, "claude/paseo/SKILL.md"), "my text");
  await ship("paseo", "version 2");

  await autoUpdateInstalledSkills(targets, all);
  await autoUpdateInstalledSkills(targets, all);

  expect(await read("claude/paseo/SKILL.md")).toBe("my text");
  expect(await read("claude/paseo/SKILL.md.new")).toBe("version 2");
  expect(await read("agents/paseo/SKILL.md")).toBe("version 2");
  const offers = (await fs.readdir(path.join(root, "claude/paseo"))).filter((n) =>
    n.startsWith("SKILL.md.new"),
  );
  expect(offers).toEqual(["SKILL.md.new"]);
});

it("keeps a changed file that no record covers", async () => {
  await fs.rm(path.join(root, "claude/paseo/.paseo-managed-files.json"));
  await fs.writeFile(path.join(root, "claude/paseo/SKILL.md"), "my text");

  await autoUpdateInstalledSkills(targets, all);

  expect(await read("claude/paseo/SKILL.md")).toBe("my text");
});

it("updates an unchanged older shipped file that no record covers", async () => {
  await fs.rm(path.join(root, "claude/paseo/.paseo-managed-files.json"));
  const { createHash } = await import("node:crypto");
  await fs.writeFile(
    path.join(targets.sourceDir, ".bundled-skill-hashes.json"),
    JSON.stringify({
      version: 1,
      files: { "paseo/SKILL.md": [createHash("sha256").update("version 1").digest("hex")] },
    }),
  );
  await ship("paseo", "version 2");

  await autoUpdateInstalledSkills(targets, all);

  expect(await read("claude/paseo/SKILL.md")).toBe("version 2");
});

it("does not overwrite a file that was changed to match nothing shipped, after removal of the offer", async () => {
  await fs.writeFile(path.join(root, "claude/paseo/SKILL.md"), "my text");
  await ship("paseo", "version 2");
  await autoUpdateInstalledSkills(targets, all);
  await fs.rm(path.join(root, "claude/paseo/SKILL.md.new"));

  await autoUpdateInstalledSkills(targets, all);

  expect(await read("claude/paseo/SKILL.md")).toBe("my text");
  await expect(read("claude/paseo/SKILL.md.new")).rejects.toThrow();
});
