#!/usr/bin/env node
// Run after 0.2.48 is stopped and before the first start of the new version. It only reads.
import { readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

// A message in one of these states is not delivered. The new version does not read this file.
const WAITING = new Set(["queued", "dispatching", "uncertain"]);

function readJson(file) {
  return JSON.parse(readFileSync(file, "utf8"));
}

export function checkRollout(home) {
  const lines = [];
  const stops = [];
  let records = [];
  try {
    records = readJson(path.join(home, "held-messages.json"));
    if (!Array.isArray(records)) throw new Error("not a list");
  } catch (error) {
    if (error.code !== "ENOENT") stops.push("held-messages.json cannot be read.");
    records = [];
  }
  // The sender of an "uncertain" message with a report knows its state. Nothing waits for it.
  const reported = records.filter(
    (record) => record.state === "uncertain" && record.uncertaintyReported === true,
  );
  if (reported.length > 0)
    lines.push(`Uncertain messages that the sender knows about: ${reported.length}`);
  const waiting = records.filter(
    (record) => WAITING.has(record.state) && !reported.includes(record),
  );
  lines.push(`Messages that wait in held-messages.json: ${waiting.length}`);
  for (const record of waiting) {
    const sender = record.request?.sender?.agentId ?? "a person";
    lines.push(`  from ${sender} to ${record.agentId} (${record.state})`);
  }
  if (waiting.length > 0) stops.push("Messages still wait. Let 0.2.48 deliver them first.");

  let settings;
  try {
    settings = readJson(path.join(home, "config.json")).fulcra ?? {};
  } catch {
    settings = {};
    stops.push("config.json cannot be read.");
  }
  if (settings.existingDevices !== true)
    stops.push("config.json lacks fulcra.existingDevices=true.");
  if (settings.autoResumeOnLimit !== false) {
    stops.push("config.json lacks fulcra.autoResumeOnLimit=false.");
  }
  return { lines, stops };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const home = process.argv[2];
  if (!home) {
    console.error("Use: node scripts/check-0222-rollout.mjs <daemon home>");
    process.exit(2);
  }
  const { lines, stops } = checkRollout(path.resolve(home));
  for (const line of lines) console.log(line);
  for (const stop of stops) console.log(`STOP: ${stop}`);
  if (stops.length === 0) console.log("OK");
  process.exit(stops.length === 0 ? 0 : 1);
}
