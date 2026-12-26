import { expect, test } from "vitest";
import { argvForLog } from "./log-argv.js";

test("replaces each argument that holds a link and keeps the others", () => {
  expect(
    argvForLog([
      "Fulcra.exe",
      "--flag",
      "fulcra://pair?password=example-secret#offer=abc",
      "--url=https://example.test/#offer=abc",
      "C:\\work",
    ]),
  ).toEqual(["Fulcra.exe", "--flag", "<link>", "<link>", "C:\\work"]);
});
