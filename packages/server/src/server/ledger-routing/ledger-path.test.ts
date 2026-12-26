import { test, expect } from "vitest";
import { pathToFileURL } from "node:url";
import path from "node:path";
import { ledgerHelperPath } from "./ledger.js";

test.each(["app.asar", "app.asar.unpacked", "local app", "app.asar-copy"])(
  "resolve physical ledger helper for %s",
  (folder) => {
    const base = path.resolve("bundle with spaces");
    const modulePath = path.join(
      base,
      folder,
      "node_modules/@getpaseo/server/dist/server/server/ledger-routing/ledger.js",
    );
    const expected = path.join(
      base,
      folder === "app.asar" ? "app.asar.unpacked" : folder,
      "node_modules/@getpaseo/server/dist/scripts/ledger-dispatch.py",
    );
    expect(ledgerHelperPath(pathToFileURL(modulePath).href)).toBe(expected);
  },
);
