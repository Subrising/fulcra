// Bundles the For you screen for a browser. `tooling` is a folder whose node_modules has react-native-web and react-dom.
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
const here = path.dirname(fileURLToPath(import.meta.url));

/** The look of PR #236 (warm dark, coral), as the plugin theme gives it to a screen. */
export const THEMES = {
  dark: {
    surface0: "#121112",
    surface1: "#1b1a1b",
    surface2: "#1d1b1c",
    border: "rgba(242, 231, 213, 0.10)",
    foreground: "#f5efe6",
    foregroundMuted: "#b9b0a6",
    accent: "#ff8a5b",
    accentForeground: "#121112",
    statusSuccess: "#6cb17b",
    statusWarning: "#c09664",
    statusDanger: "#f0505a",
  },
  light: {
    surface0: "#fbf7ef",
    surface1: "#f6efe2",
    surface2: "#f2e7d5",
    border: "#e1d3c0",
    foreground: "#1d1416",
    foregroundMuted: "#5f5249",
    accent: "#a83c1a",
    accentForeground: "#fbf7ef",
    statusSuccess: "#3e704a",
    statusWarning: "#7b5d39",
    statusDanger: "#b3202f",
  },
};
export async function bundleForYou(tooling) {
  const ui = createRequire(path.join(tooling, "package.json"));
  const pkg = (name) => path.dirname(ui.resolve(`${name}/package.json`));
  const { build } = createRequire(import.meta.url)("esbuild");
  const result = await build({
    entryPoints: [path.join(here, "entry.jsx")],
    bundle: true,
    write: false,
    minify: true,
    platform: "browser",
    format: "iife",
    jsx: "automatic",
    logLevel: "error",
    define: { "process.env.NODE_ENV": '"production"', __DEV__: "false", global: "globalThis" },
    alias: {
      "react-native": pkg("react-native-web"),
      react: pkg("react"),
      "react-dom": pkg("react-dom"),
      "@tanstack/react-query": pkg("@tanstack/react-query"),
      "@getpaseo/plugin/client/react-native": path.join(here, "plugin-ui.mjs"),
      "@getpaseo/plugin/client/ui": path.join(here, "plugin-ui.mjs"),
      "@getpaseo/plugin/client": path.join(here, "plugin-client.mjs"),
      "@getpaseo/plugin": path.join(here, "../shims/plugin.mjs"),
    },
  });
  return result.outputFiles[0].text;
}
export const page = (
  script,
  title = "For you",
) => `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>${title}</title>
<style>html,body{margin:0;height:100%}#root{height:100vh;height:100dvh;display:flex;flex-direction:column;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;box-sizing:border-box;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)}
:focus-visible{outline:2px solid currentColor;outline-offset:2px}</style></head><body><div id="root"></div>${script}</body></html>`;
