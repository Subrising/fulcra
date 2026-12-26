import { afterEach, expect, test, vi } from "vitest";
import { describeDaemonTarget } from "../../utils/daemon-target.js";
import { warnPasswordInArguments } from "./index.js";

const offer = Buffer.from(
  JSON.stringify({
    v: 2,
    serverId: "srv_test",
    daemonPublicKeyB64: "private-key",
    relay: { endpoint: "localhost:6767", useTls: false },
  }),
).toString("base64url");
const link = `fulcra://pair?password=example-secret#offer=${offer}`;

afterEach(() => vi.restoreAllMocks());

test("a password in the arguments gives a warning that names stdin and hides the password", () => {
  const write = vi.spyOn(process.stderr, "write").mockReturnValue(true);
  warnPasswordInArguments(link);
  const text = write.mock.calls.join("");
  expect(text).toContain('"host add -"');
  expect(text).not.toContain("example-secret");
});

test.each([`fulcra://pair#offer=${offer}`, "not a connection", undefined])(
  "no warning without a password",
  (connection) => {
    const write = vi.spyOn(process.stderr, "write").mockReturnValue(true);
    warnPasswordInArguments(connection);
    expect(write).not.toHaveBeenCalled();
  },
);

test.each([link, link.replace("fulcra://pair", "https://app.paseo.sh/")])(
  "the display text of a link never has its password",
  (connection) => {
    expect(describeDaemonTarget({ kind: "endpoint", host: connection })).not.toContain(
      "example-secret",
    );
  },
);
