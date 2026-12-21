import { describe, expect, it } from "vitest";
import { buildNames, rejectionKey, suggestNames } from "./names.js";

describe("final dictation names", () => {
  const names = buildNames(
    ["NovaForge", "PixelNest", "CloudBridge", "Star Chart", "OrbitDesk"],
    "SilverLake=sylver layk",
  );
  it("matches a split name, a sound-alike typo and a configured pronunciation", () => {
    expect(suggestNames("Open Nova Forge, ask Pixel Nast and launch sylver layk.", names)).toEqual([
      { start: 5, original: "Nova Forge", name: "NovaForge" },
      { start: 21, original: "Pixel Nast", name: "PixelNest" },
      { start: 43, original: "sylver layk", name: "SilverLake" },
    ]);
  });
  it("ignores ambiguous sounds and unconfigured guesses", () => {
    expect(suggestNames("Open Pixel Nast.", buildNames(["PixelNest", "PixelNist"]))).toEqual([]);
    expect(suggestNames("Open Pixel Nast.", buildNames([]))).toEqual([]);
  });
  it("does not replace a common word with a similar title", () => {
    expect(suggestNames("Use simple words.", buildNames(["Sample"]))).toEqual([]);
  });
  it("blocks only the pair that was undone, regardless of case", () => {
    expect(
      suggestNames("Open Nova Forge and ask Pixel Nast.", names, [
        rejectionKey("nova forge", "NovaForge"),
      ]).map((e) => e.name),
    ).toEqual(["PixelNest"]);
  });
  it("keeps number words even when an alias matches", () => {
    expect(suggestNames("Use six point three.", buildNames([], "Version=six point three"))).toEqual(
      [],
    );
  });
  it("finds unfamiliar names away from commands without rewriting ordinary phrases", () => {
    const index = buildNames(
      ["NovaForge", "PixelNest", "SilverLake", "Star Chart", "DayLight"],
      "CloudBridge=clowbrij,GoldenField=gild vale,BlueSkies=blue sky,Market=market place",
    );
    const edits = suggestNames(
      "How are Novaforgee and clowbrij doing? The gild vale release is late. We saw a blue sky by the market place in day light.",
      index,
    );
    expect(edits.map((e) => e.name)).toEqual(["NovaForge", "CloudBridge", "GoldenField"]);
  });
  it.each([
    "Open",
    "Launch",
    "Restart",
    "Switch to",
    "Find the project",
    "Use the workspace",
    "Check the session",
    "Ask the lead",
    "Change the model",
    "Use the provider",
  ])("recognizes names after %s", (cue) => {
    for (const [original, name] of [
      ["Nova Forge", "NovaForge"],
      ["Pixel Nast", "PixelNest"],
      ["Sylver Layk", "SilverLake"],
    ]) {
      expect(suggestNames(cue + " " + original + ".", names)).toEqual([
        { start: cue.length + 1, original, name },
      ]);
    }
  });
  it.each([
    "A passive approach.",
    "That was a kind heart.",
    "The exact strange act.",
    "Use a silver lake.",
    "The nova forge runs.",
    "Open Star Chart.",
    "Use six point three.",
    "Model 6.3.",
    "Open Pixel Nast.js",
    "Open Pixel_Nast",
    "Open ./PixelNast",
    "Open PixelNast/dir",
    "Open PixelNast()",
    "Open PixelNast = value",
    "Open ‘Pixel Nast’",
    "Open “Pixel Nast”",
    "'Open Pixel Nast'",
    "\u0060Open Pixel Nast\u0060",
    "«Open Pixel Nast»",
    "Open PixelNast2",
    "Open PixelNast.dev",
    "Open PixelNast@example.com",
    "Open PixelNast-test",
    "Open PixelNast::run",
    "Open PixelNast[0]",
    "Open PixelNast<T>",
    "Open PixelNast{}",
    "Open @PixelNast",
    "Open #PixelNast",
    "Open PixelNast + value",
  ])("leaves %s alone", (text) => {
    expect(suggestNames(text, names)).toEqual([]);
  });
});
