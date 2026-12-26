#!/usr/bin/env node
// The way back to 0.2.48: stop the daemon, run this, then start 0.2.48.
// It puts config.json.before-0222 back and keeps the newer file as config.json.after-0222.
// daemon.auth comes from the newer file, so a password that changed after the upgrade stays changed.
// Without a password, each setting that decides who can reach the daemon comes from it too.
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

// The settings that decide who can reach the daemon.
const NETWORK_KEYS = [
  ["daemon.listen", (file) => file.daemon?.listen],
  ["daemon.hostnames", (file) => file.daemon?.hostnames ?? file.daemon?.allowedHosts],
  ["daemon.cors.allowedOrigins", (file) => file.daemon?.cors?.allowedOrigins],
  ["daemon.trustedProxies", (file) => file.daemon?.trustedProxies],
  ["daemon.relay", (file) => file.daemon?.relay],
  ["daemon.directRoutes", (file) => file.daemon?.directRoutes],
  ["daemon.serviceProxy", (file) => file.daemon?.serviceProxy],
  ["daemon.mcp", (file) => file.daemon?.mcp],
  ["daemon.mcpServer", (file) => file.daemon?.mcpServer],
];

// Without a password these come from the newer file. A key that it does not have is left out,
// which in 0.2.48 means: loopback only, no other host name, no web origin, the loopback proxy only.
const FROM_NEWER_FILE = [
  "listen",
  "hostnames",
  "allowedHosts",
  "cors",
  "trustedProxies",
  "directRoutes",
  "mcp",
];

/** Without a password, the way back must not open the daemon wider than it is now. */
function takeOpenSettings(current, settings) {
  const now = current.daemon ?? {};
  const daemon = { ...settings.daemon };
  for (const key of FROM_NEWER_FILE) {
    delete daemon[key];
    if (now[key] !== undefined) daemon[key] = now[key];
  }
  // When the key is missing, 0.2.48 turns the relay on and admits old clients. So both are written.
  daemon.relay = {
    ...now.relay,
    enabled: now.relay?.enabled ?? false,
    requireProtectedSecurity: now.relay?.requireProtectedSecurity ?? true,
  };
  // An extra listener of 0.2.48. The new version does not start it, so it must not come back.
  delete daemon.serviceProxy;
  settings.daemon = daemon;
}

function whichValue(newer, old, result) {
  if (isDeepStrictEqual(result, newer)) return "The value of the newer file is used.";
  if (isDeepStrictEqual(result, old)) return "The value from before the upgrade is back.";
  return "A safe value is used.";
}

/**
 * Changes `settings` (the old copy) in place: daemon.auth comes from the newer file, and without a
 * password so does each setting that decides who can reach the daemon. Returns warnings that name
 * keys, never values. Without a newer file it changes nothing.
 */
export function carryNetworkSettings(current, settings) {
  const warnings = [];
  if (!current) return warnings;
  const before = structuredClone(settings);
  const auth = current.daemon?.auth;
  if (before.daemon?.auth?.password && !auth?.password) {
    warnings.push(
      "The password was removed after the upgrade (daemon.auth). It stays removed: 0.2.48 starts WITHOUT a password.",
    );
  }
  if (auth !== undefined) settings.daemon = { ...settings.daemon, auth };
  else delete settings.daemon?.auth;
  if (!auth?.password) takeOpenSettings(current, settings);
  for (const [key, read] of NETWORK_KEYS) {
    const [newer, old, result] = [read(current), read(before), read(settings)];
    if (isDeepStrictEqual(newer, old) && isDeepStrictEqual(result, old)) continue;
    warnings.push(`${key} differs. ${whichValue(newer, old, result)}`);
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
