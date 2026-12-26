#!/usr/bin/env node
// The way back to 0.2.48: stop the daemon, run this, then start 0.2.48.
// It puts config.json.before-0222 back and keeps the newer file as config.json.after-0222.
// daemon.auth comes from the newer file, so a password that changed after the upgrade stays changed.
// The used copy gets a new name, so the next upgrade makes a new copy. No copy is deleted.
import {
  copyFileSync,
  chmodSync,
  existsSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { isDeepStrictEqual } from "node:util";

function daemonPid(home) {
  let pid;
  try {
    pid = JSON.parse(readFileSync(path.join(home, "paseo.pid"), "utf8")).pid;
  } catch {
    return undefined;
  }
  try {
    process.kill(pid, 0);
    return pid;
  } catch (error) {
    return error.code === "EPERM" ? pid : undefined;
  }
}

// The newer file says if the daemon has a password. Without it, nothing is safe to put back.
function readCurrent(config) {
  if (!existsSync(config)) return undefined;
  let current;
  try {
    current = JSON.parse(readFileSync(config, "utf8").replace(/^\uFEFF/, ""));
  } catch {
    current = null;
  }
  if (!current || typeof current !== "object" || Array.isArray(current)) {
    throw new Error(
      `Cannot read ${config}, so the current password is not known. Nothing was changed. Repair the file, then run this again.`,
    );
  }
  return current;
}

/** Takes daemon.auth from the newer file and names the other network settings that change back. */
function carryNetworkSettings(current, settings) {
  const warnings = [];
  if (!current) return warnings;
  const auth = current.daemon?.auth;
  if (settings.daemon?.auth?.password && !auth?.password) {
    warnings.push(
      "The password was removed after the upgrade (daemon.auth). It stays removed: 0.2.48 starts WITHOUT a password.",
    );
  }
  if (auth !== undefined) settings.daemon = { ...settings.daemon, auth };
  else delete settings.daemon?.auth;
  const keys = [
    ["daemon.listen", (file) => file.daemon?.listen],
    ["daemon.cors.allowedOrigins", (file) => file.daemon?.cors?.allowedOrigins],
  ];
  for (const [key, read] of keys) {
    if (isDeepStrictEqual(read(current), read(settings))) continue;
    warnings.push(`${key} differs from the newer file. The value from before the upgrade is back.`);
  }
  return warnings;
}

export function restoreConfig(home) {
  const config = path.join(home, "config.json");
  const backup = `${config}.before-0222`;
  if (!existsSync(backup)) throw new Error(`There is no ${backup}. Nothing was changed.`);
  const pid = daemonPid(home);
  if (pid) throw new Error(`The daemon of this home still runs (PID ${pid}). Stop it first.`);

  const settings = JSON.parse(readFileSync(backup, "utf8"));
  // 0.2.48 does not start with the "fulcra" block of the new version.
  const removedFulcraBlock = settings.fulcra !== undefined;
  delete settings.fulcra;
  const current = readCurrent(config);
  const warnings = carryNetworkSettings(current, settings);
  if (current) {
    let kept = `${config}.after-0222`;
    if (existsSync(kept)) kept = `${kept}.${Date.now()}`;
    copyFileSync(config, kept);
    chmodSync(kept, 0o600);
  }
  const staging = `${config}.restore.tmp`;
  writeFileSync(staging, `${JSON.stringify(settings, null, 2)}\n`, { mode: 0o600 });
  renameSync(staging, config);
  const used = `${backup}.${Date.now()}`;
  renameSync(backup, used);
  return { removedFulcraBlock, warnings, used };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const home = process.argv[2];
  if (!home) {
    console.error("Use: node scripts/restore-pre-0222-config.mjs <daemon home>");
    process.exit(2);
  }
  try {
    const { removedFulcraBlock, warnings, used } = restoreConfig(path.resolve(home));
    console.log("config.json is the copy from before 0.22.2. Now start 0.2.48.");
    if (removedFulcraBlock) console.log('The "fulcra" block was left out: 0.2.48 cannot read it.');
    console.log(`The used copy is now ${path.basename(used)}.`);
    for (const warning of warnings) console.warn(`WARNING: ${warning}`);
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
