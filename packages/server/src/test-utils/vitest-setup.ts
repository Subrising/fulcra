import path from "node:path";
import { mkdtempSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { afterAll } from "vitest";
import { firstRun } from "../../../../control/orca-organization/server/config.mjs";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { afterAll } from "vitest";
import { cleanupTestDatabaseDirectory } from "../server/test-utils/test-database-path.js";
import { cleanupGitFixtureTemplates } from "./git-fixture.js";

// Load package-local .env.test first for integration/E2E credentials, then repo-root .env fallback.
const serverRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
dotenv.config({ path: path.resolve(serverRoot, ".env.test"), override: true });
dotenv.config({ path: path.resolve(serverRoot, "../.env") });

process.env.PASEO_SUPERVISED = "0";
// The start memory guard reads the real host. A test must not depend on the memory of the machine that runs it.
process.env.PASEO_MEMORY_GUARD = "off";
process.env.GIT_TERMINAL_PROMPT = "0";
process.env.GIT_SSH_COMMAND = "ssh -oBatchMode=yes";
process.env.SSH_ASKPASS = "/usr/bin/false";
process.env.SSH_ASKPASS_REQUIRE = "force";
process.env.DISPLAY = process.env.DISPLAY ?? "1";

<<<<<<< HEAD
// Controller imports read installation settings at module load. Never use the operator home.
if (process.platform !== "win32") {
  const controllerHome = realpathSync(mkdtempSync(path.join(tmpdir(), "paseo-test-controller-")));
  process.env.ORCA_HOME = controllerHome;
  firstRun({ ORCA_HOME: controllerHome });
  afterAll(() => rmSync(controllerHome, { recursive: true, force: true }));
}

// Direct and child-process scratch daemons must never update installed user skills.
const skillsHome = realpathSync(mkdtempSync(path.join(tmpdir(), "paseo-test-skills-")));
process.env.PASEO_SKILLS_HOME = skillsHome;
afterAll(() => rmSync(skillsHome, { recursive: true, force: true }));
=======
afterAll(async () => {
  await Promise.all([cleanupGitFixtureTemplates(), cleanupTestDatabaseDirectory()]);
});
>>>>>>> refs/remotes/upstream/tags/v0.22.0
