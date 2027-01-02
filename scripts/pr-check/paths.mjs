import { posix } from "node:path";
export const owner = (path) => /^(?:packages|plugins)\/([^/]+)\//.exec(path)?.[1] ?? "repository";

const split = (text) => text.split("\0").filter(Boolean);

export const isTest = (path) => /\.(test|spec)\.[^/]+$/.test(path);
const helperFolder =
  /(^|\/)(tests?|test-utils|test-fixtures|test-support|test-stubs|fixtures|e2e)\//;
const helperName =
  /^(?:fakes|fixtures|testing|vitest-setup|(?:test|mock)-.+|.+-(?:fixtures?|test-utils|fakes|mock|fixture-test|test-env|test-config)|.+\.(?:contract|test-driver|fixture))\..+$/;
export const isDocument = (path) => /\.(mdx?|txt|rst|adoc)$/i.test(path);
const inputFolder = /(^|\/)(snapshots|__snapshots__|test-?data)\//;
export const helper = (path) =>
  helperFolder.test(path) ||
  (isDocument(path) ? inputFolder.test(path) : helperName.test(posix.basename(path)));
const modulePath = (path) =>
  path.replace(/(?:\.(?:native|web|ios|android))?\.[cm]?[jt]sx?$/, "").replace(/\/index$/, "");

export function testHelpers({ git, base, head, files, importers }) {
  const candidates = new Set([...files].filter((file) => !isTest(file) && helper(file)));
  const packages = new Set([...files].map(owner));
  if (candidates.size) scan(git, base, candidates, packages);
  if (candidates.size || importers) scan(git, head, candidates, packages, importers);
  return candidates;
}

function workspaceNames(git, head) {
  const names = new Map();
  for (const file of split(
    git("ls-tree", "-rz", "--name-only", head, "--", "packages", "plugins"),
  )) {
    if (!/^(packages|plugins)\/[^/]+\/package\.json$/.test(file)) continue;
    const manifest = JSON.parse(git("show", head + ":" + file));
    if (manifest.name) names.set(manifest.name, { root: posix.dirname(file), manifest });
  }
  return names;
}
function scan(git, head, candidates, packages, importers) {
  const names = workspaceNames(git, head);
  let lines;
  try {
    lines = git(
      "grep",
      "-IzE",
      "-A1",
      "(from|import|require)",
      head,
      "--",
      "*.[jt]s",
      "*.[jt]sx",
      "*.[cm][jt]s",
      "*.[cm][jt]sx",
    );
  } catch (error) {
    if (error.status === 1) return [];
    throw error;
  }

  const product = new Set(),
    edges = new Map();
  for (const [file, code] of importLines(lines, head)) {
    if (isTest(file) || /^\s*(\/\/|\*)/.test(code)) continue;
    const key = modulePath(file);
    if (!helper(file)) product.add(key);
    if (!edges.has(key)) edges.set(key, new Set());
    for (const [, source] of code.matchAll(
      /\b(?:from|import|require)\s*\(?\s*["'`]([^"'`]+)["'`]/g,
    )) {
      const root = resolveImport(file, source, names, (path) =>
        edges.get(key).add(modulePath(path)),
      );
      if (
        root &&
        owner(root + "/") !== owner(file) &&
        packages.has(owner(root + "/")) &&
        owner(file) !== "repository"
      )
        importers?.add(owner(file));
    }
  }
  // Set iteration also visits newly reached modules, including cycles only once.
  for (const key of product) for (const target of edges.get(key) ?? []) product.add(target);
  for (const file of candidates) if (product.has(modulePath(file))) candidates.delete(file);
}
// Git grep includes one context line for imports split before the module name.
function* importLines(lines, head) {
  let pending;
  for (const line of lines.split("\n")) {
    const [file, text] = line.slice(head.length + 1).split("\0");
    if (!text) continue;
    const code = pending?.file === file ? pending.code + " " + text : text;
    pending = /\b(?:from|import|require)\s*\(?\s*$/.test(text) ? { file, code: text } : null;
    yield [file, code];
  }
}

function resolveImport(file, source, names, mark) {
  let root;
  if (source.startsWith(".")) {
    root = posix.join(posix.dirname(file), source);
    mark(root);
  } else {
    const alias = source.startsWith("@/") || source.startsWith("~/");
    const name = source
      .split("/")
      .slice(0, source.startsWith("@") ? 2 : 1)
      .join("/");
    const workspace = names.get(name);
    if (!alias && !workspace) return null;
    root = alias ? (file.match(/^(?:packages|plugins)\/[^/]+/)?.[0] ?? ".") : workspace.root;
    const sub = source.slice(alias ? 2 : name.length + 1);
    mark(posix.join(root, sub));
    mark(posix.join(root, "src", sub.replace(/^dist\//, "")));
    if (workspace) markExports(workspace, sub, mark);
  }
  return root;
}

function markExports({ root, manifest }, sub, mark) {
  const entries = manifest.exports ?? {};
  function visit(value, match = "") {
    if (typeof value === "string")
      mark(posix.join(root, value.replace("*", () => match).replace(/^(\.\/)?dist\//, "src/")));
    else if (value && typeof value === "object")
      Object.values(value).forEach((item) => visit(item, match));
  }
  for (const [key, value] of Object.entries(entries)) {
    const [prefix, suffix] = key.split("*");
    const request = "./" + sub;
    if (suffix !== undefined && request.startsWith(prefix) && request.endsWith(suffix))
      visit(value, request.slice(prefix.length, request.length - suffix.length));
  }
  if (!sub) visit([manifest.main, manifest.module, manifest.types]);
  visit(
    entries[sub ? "./" + sub : "."] ??
      (!sub && !Object.keys(entries).some((k) => k.startsWith(".")) ? entries : null),
  );
}
