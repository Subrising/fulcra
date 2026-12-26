import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { chmod, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import {
  assessRequest,
  priorBlocks,
  createReceiver,
  findClaude,
  runGroup,
  sandboxProfile,
} from "./verify-opus-resume.mjs";

async function temporary(run) {
  const dir = await realpath(await mkdtemp(path.join(tmpdir(), "opus-test-")));
  try {
    await run(dir);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
async function listener() {
  const server = createServer((socket) => socket.end());
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  return server;
}
test("C3 the first loopback provider request determines the verdict", async () => {
  const receiver = await createReceiver(expected, "check");
  try {
    for (const payload of [body([]), body()]) {
      const response = await fetch("http://127.0.0.1:" + receiver.port + "/v1/messages?beta=true", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      assert.equal(response.status, 400);
      assert.equal((await response.text()).includes("synthetic"), false);
    }
    assert.equal(receiver.result().pass, false);
    assert.equal(receiver.result().matched, 0);
  } finally {
    receiver.close();
  }
});
const model = "claude-opus-5-6";
const blocks = ["one", "two"].map((value) => ({
  type: "thinking",
  thinking: "synthetic-" + value,
  signature: "fixture-" + value,
}));
const rows = blocks.map((block) => ({
  type: "assistant",
  message: { model, role: "assistant", content: [block] },
}));
const expected = priorBlocks(rows);
const body = (content = blocks) => ({
  model,
  stream: true,
  system: "fixture",
  tools: [{ name: "tool" }],
  messages: [
    { role: "assistant", content },
    { role: "user", content: [{ type: "text", text: "check" }] },
  ],
});
test("C3 C19 request proof checks exact prior blocks and reports totals only", () => {
  const report = assessRequest(body(), expected, "check");
  assert.equal(report.pass, true);
  assert.equal(report.matched, 2);
  assert.equal(report.tools, 1);
  assert.equal(JSON.stringify(report).includes("synthetic"), false);
});
test("C3 C19 fail on absent, altered, reordered, partial or unrelated requests", () => {
  for (const request of [
    body([]),
    body([blocks[1]]),
    body(blocks.toReversed()),
    body([{ ...blocks[0], signature: "different" }, blocks[1]]),
    body([{ ...blocks[0], thinking: "changed" }, blocks[1]]),
    { ...body(), model: "claude-opus-5" },
    { ...body(), messages: [] },
  ]) {
    assert.equal(assessRequest(request, expected, "check").pass, false);
  }
  assert.equal(assessRequest(body(), [], "check").pass, false);
  assert.equal(assessRequest(body(), expected, "other").pass, false);
});
test("a system message after the prompt does not hide the prompt", () => {
  const request = body();
  request.messages.push({ role: "system", content: "reminder" });
  assert.equal(assessRequest(request, expected, "check").pass, true);
  assert.equal(assessRequest(request, expected, "other").pass, false);
  const only = { ...body(), messages: [{ role: "system", content: "check" }] };
  assert.equal(assessRequest(only, expected, "check").pass, false);
});
test("claude comes from PATH, in PATH order, and CLAUDE_BIN wins", async () => {
  await temporary(async (dir) => {
    const binary = path.join(dir, "claude");
    await writeFile(binary, "#!/bin/sh\n");
    await assert.rejects(findClaude({ PATH: dir }), /No claude/);
    await chmod(binary, 0o700);
    assert.equal((await findClaude({ PATH: "relative:/absent:" + dir })).path, binary);
    assert.equal((await findClaude({ PATH: "/absent", CLAUDE_BIN: binary })).real, binary);
    await assert.rejects(findClaude({ PATH: dir, CLAUDE_BIN: "/absent/claude" }), /No claude/);
  });
});
test("a timeout kills the program and all that it started", async () => {
  await temporary(async (dir) => {
    const note = path.join(dir, "pid");
    const exit = await runGroup("/bin/sh", ["-c", 'sleep 30 & echo $! > "$0"; wait', note], {
      stdio: "ignore",
      timeout: 1000,
    });
    assert.equal(exit, null);
    const pid = Number(await readFile(note, "utf8"));
    // The signal is sent. Give the system a moment to remove the process.
    for (let n = 0; n < 50; n++) {
      try {
        process.kill(pid, 0);
      } catch {
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    assert.fail("the started process still runs");
  });
});
test(
  "the sandbox starts node, reads the time zone and reaches only the receiver",
  { skip: process.platform !== "darwin" },
  async () => {
    const receiver = await listener();
    const other = await listener();
    try {
      await temporary(async (work) => {
        const port = String(receiver.address().port);
        const profile = sandboxProfile({ port, work, readable: [], files: [] });
        const code = `
          const net = require("node:net"), fs = require("node:fs");
          const reach = (port) => new Promise((done) => {
            const socket = net.connect(port, "127.0.0.1");
            socket.on("connect", () => { socket.destroy(); done("open"); });
            socket.on("error", (error) => done(error.code));
          });
          (async () => {
            fs.readFileSync("/etc/localtime");
            let outside = "read";
            try { fs.readFileSync(process.env.OUTSIDE); } catch (error) { outside = error.code; }
            console.log(JSON.stringify([await reach(${port}), await reach(${other.address().port}), outside]));
          })();`;
        const proc = spawn("/usr/bin/sandbox-exec", ["-p", profile, process.execPath, "-e", code], {
          cwd: work,
          env: { OUTSIDE: new URL(import.meta.url).pathname },
          stdio: ["ignore", "pipe", "inherit"],
        });
        let out = "";
        proc.stdout.on("data", (chunk) => (out += chunk));
        const [exit] = await once(proc, "close");
        assert.equal(exit, 0);
        assert.deepEqual(JSON.parse(out), ["open", "EPERM", "EPERM"]);
      });
    } finally {
      receiver.close();
      other.close();
    }
  },
);
