#!/usr/bin/env node
// The way back to 0.2.48: stop the daemon, run this, then start 0.2.48.
// It puts config.json.before-0222 back and keeps the newer file as config.json.after-0222.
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
  if (existsSync(config)) {
    let kept = `${config}.after-0222`;
    if (existsSync(kept)) kept = `${kept}.${Date.now()}`;
    copyFileSync(config, kept);
    chmodSync(kept, 0o600);
  }
  const staging = `${config}.restore.tmp`;
  writeFileSync(staging, `${JSON.stringify(settings, null, 2)}\n`, { mode: 0o600 });
  renameSync(staging, config);
  return { removedFulcraBlock };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const home = process.argv[2];
  if (!home) {
    console.error("Use: node scripts/restore-pre-0222-config.mjs <daemon home>");
    process.exit(2);
  }
  try {
    const { removedFulcraBlock } = restoreConfig(path.resolve(home));
    console.log("config.json is the copy from before 0.22.2. Now start 0.2.48.");
    if (removedFulcraBlock) console.log('The "fulcra" block was left out: 0.2.48 cannot read it.');
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
