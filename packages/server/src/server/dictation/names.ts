import { SEAT_LABEL } from "@getpaseo/protocol/agent-labels";
import type { AgentStorage } from "../agent/agent-storage.js";
import type { ProjectRegistry, WorkspaceRegistry } from "../workspace-registry.js";

export async function loadDictationNames(
  projects: ProjectRegistry,
  workspaces: WorkspaceRegistry,
  sessions: AgentStorage,
) {
  const [roots, folders, records] = await Promise.all([
    projects.list(),
    workspaces.list(),
    sessions.listLoaded(),
  ]);
  const titles: string[] = [];
  for (const p of roots) if (!p.archivedAt) titles.push(p.customName ?? p.displayName);
  for (const w of folders) if (!w.archivedAt) titles.push(w.title ?? w.displayName);
  for (const r of records) {
    if (r.internal || r.archivedAt) continue;
    titles.push(
      r.title ?? "",
      r.labels[SEAT_LABEL] ?? "",
      r.provider,
      r.runtimeInfo?.model ?? r.config?.model ?? "",
    );
  }
  return buildNames(titles, process.env.FULCRA_DICTATION_NAMES);
}

function key(value: string) {
  return value.toLowerCase().replaceAll(" ", "");
}
function sound(value: string) {
  return value
    .replace(/ph/g, "f")
    .replace(/ck|c(?=[aou])/g, "k")
    .replace(/th/g, "t")
    .replace(/([a-z])\1+/g, "$1")
    .replace(/[aeiouy]/g, "");
}
type Index = Map<string, string | null>;
function add(index: Index, word: string, name: string) {
  if (index.has(word) && index.get(word) !== name) index.set(word, null);
  else index.set(word, name);
}

export function buildNames(titles: Iterable<string>, custom = "") {
  const exact: Index = new Map(),
    sounds: Index = new Map(),
    aliases: Index = new Map();
  function include(name: string) {
    if (!/^[a-z]+(?: [a-z]+){0,3}$/i.test(name) || name.length > 48 || name.length < 4)
      return false;
    const id = key(name);
    add(exact, id, name);
    if (id.length >= 6) add(sounds, sound(id), name);
    return true;
  }
  for (const title of new Set(titles)) {
    include(title.trim());
    for (const part of title.split(/[^a-z]+/i))
      if (/[a-z][A-Z]/.test(part) || title.includes("-")) include(part);
  }
  for (const entry of custom.split(",").slice(0, 100)) {
    const [name, ...variants] = entry.split("=").map((v) => v.trim());
    if (!name || !include(name)) continue;
    for (const variant of variants)
      if (variant.length >= 4 && variant.length <= 48) add(aliases, key(variant), name);
  }
  return { exact, sounds, aliases };
}

function oneEdit(a: string, b: string): boolean {
  if (a.length > b.length) return oneEdit(b, a);
  if (b.length - a.length > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return a.slice(i + Number(a.length === b.length)) === b.slice(i + 1);
}

function matchName(index: ReturnType<typeof buildNames>, id: string, original: string) {
  if (index.exact.has(id) && !original.includes(" ")) return original;
  let name = index.exact.get(id) ?? index.aliases.get(id);
  if (!name && !index.exact.has(id) && !index.aliases.has(id) && id.length >= 6) {
    const candidate = index.sounds.get(sound(id));
    // A single vowel can separate ordinary words. Only infer a single-token
    // spelling for distinctive compound names. Other names need an alias.
    if (
      candidate &&
      (original.includes(" ") || /[a-z][A-Z]/.test(candidate)) &&
      id[0] === key(candidate)[0] &&
      oneEdit(id, key(candidate))
    )
      name = candidate;
  }
  return name;
}

// Require a name cue even for configured variants. Skip quoted and technical
// spans before matching, so a cue cannot reach inside a path or expression.
export function suggestNames(text: string, index: ReturnType<typeof buildNames>) {
  const edits: { start: number; original: string; name: string }[] = [];
  let end = 0;
  const mask = (span: string) => "#".repeat(span.length);
  const protectedText = text
    .replace(
      /```[\s\S]*?(?:```|$)|`[^`]*(?:`|$)|"[^"]*(?:"|$)|“[^”]*(?:”|$)|«[^»]*(?:»|$)|‘[^’]*(?:’|$)|(?<!\w)'[^']*(?:'|$)/gu,
      mask,
    )
    .replace(/\S+/gu, (token) =>
      /[\\/@_#=<>$()[\]{}:~\d-]|\.\w/u.test(token) ? mask(token) : token,
    );
  const cue =
    /\b(?:project|workspace|session|lead|model|provider|repo|app|open|launch|restart|rename|switch to|ask|use) +/gi;
  for (const match of protectedText.matchAll(cue)) {
    const start = match.index + match[0].length;
    if (start < end) continue;
    const words = protectedText
      .slice(start, start + 64)
      .match(/^[a-z]+(?: +[a-z]+){0,3}/i)?.[0]
      .split(/( +)/);
    if (!words || /^(a|an|the|my|our|your|this|that|some|it|to|and|in|on|for)$/i.test(words[0]))
      continue;
    for (let count = words.length; count > 0; count -= 2) {
      const original = words.slice(0, count).join("");
      if (!/^(?:$|[ ,.!?\n])/.test(protectedText.slice(start + original.length))) continue;
      if (/^\s*[=+*/<>|&-]/.test(text.slice(start + original.length))) continue;
      const id = key(original);
      if (
        /\b(?:zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|million|billion|trillion)\b/i.test(
          original,
        )
      )
        continue;
      const name = matchName(index, id, original);
      if (!name) continue;
      if (
        name === original ||
        (name.toLowerCase() === original.toLowerCase() &&
          !/^[A-Z][a-z]+(?: [A-Z][a-z]+)+$/.test(name))
      )
        break;
      edits.push({ start, original, name });
      end = start + original.length;
      break;
    }
    if (edits.length >= 32) break;
  }
  return edits;
}
