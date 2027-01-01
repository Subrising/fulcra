const titles = [
  "What and why",
  "Blast radius",
  "Impacted",
  "Not changed",
  "Proof: red, then green",
  "Risk and way back",
];
function parts(text) {
  const result = [];
  let fence = "";
  for (const line of text
    .replace(/\r/g, "")
    .replace(/<!--[\s\S]*?(?:-->|$)/g, "")
    .split("\n")) {
    const marker = line.match(/^ {0,3}(`{3,}|~{3,})/)?.[1];
    if (!fence && line.startsWith("## ")) result.push(line.slice(3).trim(), "");
    else if (result.length) result[result.length - 1] += line + "\n";
    if (marker && !fence) fence = marker;
    else if (marker?.startsWith(fence) && line.trim() === marker) fence = "";
  }
  return result.map((part) => part.trim());
}
const real = (text) =>
  /[\p{L}\p{N}]/u.test(text) && !/^\W*(none|n\/?a|todo|nothing)\W*$/i.test(text);
function field(section, name, allowed, stops) {
  const lines = section
    .split("\n")
    .map((s) => s.trim())
    .filter((s) => s.startsWith(name + ":"));
  const value = lines[0]?.slice(name.length + 2);
  if (lines.length === 1 && allowed.includes(value) && lines[0] === name + ": " + value)
    return value;
  stops.push("Write one " + name + " line with " + allowed.join(" or ") + ".");
}

export function checkBody(body, template, facts, stops) {
  const entries = parts(body),
    prompts = parts(template);
  if (entries.length !== 12 || titles.some((title, i) => entries[2 * i] !== title))
    stops.push("Use these headings once in order: " + titles.join(", ") + ".");
  const sections = titles.map((title, i) => {
    const text = entries[i * 2 + 1] ?? "";
    const content = text.replace(/^(?:Kind|Risk):.*$/gm, "").trim();
    if (
      !real(content) ||
      prompts.includes(text) ||
      (/^\W*nothing\b/i.test(content) &&
        (!["Impacted", "Not changed"].includes(title) ||
          (content.match(/\b\w+\b/g) ?? []).length < 6))
    )
      stops.push("Explain " + title + ".");
    return text;
  });
  const [, blast, , , proof, risk] = sections;
  const words = blast.match(/[\w-]+(?:\.[\w-]+)*/g) ?? [];
  for (const name of new Set([...facts.packages, ...facts.importers])) {
    if (!words.includes(name)) stops.push("Name " + name + " in Blast radius.");
  }
  const level = field(risk, "Risk", ["low", "high"], stops);
  if (level === "low" && facts.risk === "high")
    stops.push("Set Risk: high and explain the way back.");
  const kind = field(proof, "Kind", ["fix", "feature", "refactor", "documents", "tests"], stops);
  const labels = {
    removed: "the removal",
    removedCases: "the removed test",
    skipped: "the skip",
    noAssertion: "the missing assertion",
    fewerAssertions: "the lower assertion count",
  };
  for (const key of Object.keys(labels)) {
    const seen = new Set();
    for (const item of facts.tests[key]) {
      const path = item.path ?? item;
      if (key === "skipped" && seen.has(path)) continue;
      seen.add(path);
      if (
        !proof.split("\n").some((line) => {
          const [prefix, reason] = line.split(path);
          return (
            reason &&
            (!prefix || /[\s`]$/.test(prefix)) &&
            /^[`\s:,-]/.test(reason) &&
            real(reason.replace(/^[^a-z0-9]+/i, ""))
          );
        })
      )
        stops.push(
          "Explain " +
            labels[key] +
            " in Proof for " +
            path +
            (item.title ? " — " + item.title : "") +
            (item.line ? ":" + item.line : "") +
            ".",
        );
    }
  }
  return kind;
}
