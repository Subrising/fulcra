// Offline macOS check. Only the loopback receiver sees the request. Never print request data.
import { createServer } from "node:http";
import { execFile, spawn } from "node:child_process";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import {
  access,
  copyFile,
  lstat,
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  realpath,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import { constants } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { promisify } from "node:util";

const script = fileURLToPath(import.meta.url);
const opus = /^claude-opus-5-6(?:-\d{8})?(?:\[1m\])?$/i;
const check = (value) => {
  if (!value) throw new Error("Unavailable proof");
};
const isBlock = (b) =>
  b?.type === "thinking" &&
  typeof b.thinking === "string" &&
  typeof b.signature === "string" &&
  b.signature.length > 0;
const blocks = (m) =>
  m?.role === "assistant" && Array.isArray(m.content) ? m.content.filter(isBlock) : [];
export function priorBlocks(rows) {
  return rows
    .filter((r) => r.type === "assistant" && !r.isSidechain && opus.test(r.message?.model))
    .flatMap((r) => blocks(r.message));
}
export function assessRequest(body, expected, nonce) {
  // The CLI can add "system" messages after the prompt. The prompt is the last message that is not one.
  const messages = Array.isArray(body?.messages)
    ? body.messages.filter((m) => m?.role !== "system")
    : [];
  const last = messages.at(-1);
  const sent = messages.slice(0, -1).flatMap(blocks);
  let matched = 0;
  for (const b of sent) {
    const target = expected[matched];
    if (target && b.signature === target.signature && b.thinking === target.thinking) matched++;
  }
  const prompt =
    last?.role === "user" &&
    (last.content === nonce ||
      (Array.isArray(last.content) &&
        last.content.some((b) => b.type === "text" && b.text === nonce)));
  return {
    pass: !!prompt && opus.test(body?.model) && expected.length > 0 && matched === expected.length,
    expected: expected.length,
    matched,
    tools: Array.isArray(body?.tools) ? body.tools.length : 0,
  };
}

async function regular(file) {
  const info = await lstat(file);
  check(info.isFile() && info.nlink === 1 && info.size < 128 * 1024 * 1024);
  return readFile(file, "utf8");
}
async function findRecord(home, id) {
  const dir = path.join(home, "agents");
  check((await lstat(dir)).isDirectory());
  const candidates = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      for (const sub of await readdir(path.join(dir, entry.name), { withFileTypes: true }))
        if (sub.isFile() && sub.name.endsWith(".json"))
          candidates.push(path.join(dir, entry.name, sub.name));
    } else if (entry.isFile() && entry.name.endsWith(".json"))
      candidates.push(path.join(dir, entry.name));
  }
  let selected;
  for (const file of candidates) {
    const r = JSON.parse(await regular(file));
    if (r.provider !== "claude" || r.persistence?.sessionId !== id) continue;
    check(
      !selected && !r.persistence.metadata?.claudePromptSnapshot && !r.internal && !r.archivedAt,
    );
    selected = r;
  }
  check(selected);
  const cfg = JSON.parse(await regular(path.join(home, "config.json")));
  return selectLaunch(selected, cfg, id);
}
function selectLaunch(selected, cfg, id) {
  const saved = selected.config ?? {},
    meta = selected.persistence.metadata ?? {};
  const model = saved.model ?? meta.model ?? selected.runtimeInfo?.model;
  check(opus.test(model));
  const options = saved.providerOptions ?? {};
  return {
    sessionId: id,
    model,
    systemPrompt: saved.systemPrompt ?? meta.systemPrompt,
    daemonAppendSystemPrompt: cfg.daemon?.appendSystemPrompt ?? "",
    thinkingOptionId: saved.thinkingOptionId ?? meta.thinkingOptionId,
    providerOptions: Object.fromEntries(
      Object.entries(options).filter(
        ([k, v]) => ["fast_mode", "ultracode"].includes(k) && typeof v === "boolean",
      ),
    ),
  };
}

// This process has a private home, no credentials and no access to real projects.
async function child(server, port) {
  const binary = process.env.CLAUDE_BIN;
  check(process.platform === "darwin" && /^\d+$/.test(port) && process.env.HOME === process.cwd());
  check(binary);
  const { sessionId, nonce, ...config } = JSON.parse(await regular("launch.json"));
  const req = createRequire(path.join(server, "package.json"));
  const load = (file) =>
    import(
      pathToFileURL(path.join(server, "dist/server/server/agent/providers/claude", file)).href
    );
  const { ClaudeAgentClient } = await load("agent.js");
  const { claudeProjectDirSync } = await load("project-dir.js");
  const project = claudeProjectDirSync(process.cwd(), { configDir: process.env.CLAUDE_CONFIG_DIR });
  await mkdir(project, { recursive: true, mode: 0o700 });
  await copyFile("copy.jsonl", path.join(project, sessionId + ".jsonl"));
  const logger = req("pino")({ level: "silent" });
  const { query } = await import(pathToFileURL(req.resolve("@anthropic-ai/claude-agent-sdk")).href);
  const client = new ClaudeAgentClient({
    logger,
    resolveBinary: async () => binary,
    resolveVersion: async () => claudeVersion(binary),
    queryFactory: (input) => {
      check(input.options.resume === sessionId && input.options.systemPrompt?.snapshot === false);
      const options = {
        ...input.options,
        settingSources: [],
        mcpServers: {},
        strictMcpConfig: true,
        enableFileCheckpointing: false,
        stderr: () => {},
        env: {
          ...process.env,
          ANTHROPIC_BASE_URL: "http://127.0.0.1:" + port,
          ANTHROPIC_API_KEY: randomUUID(),
          CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
          DISABLE_AUTOUPDATER: "1",
        },
      };
      return query({ ...input, options });
    },
  });
  const session = await client.resumeSession(
    { provider: "claude", sessionId, metadata: { cwd: process.cwd() } },
    { ...config, cwd: process.cwd(), provider: "claude" },
  );
  try {
    await session.run(nonce);
  } finally {
    await session.close();
  }
}

export async function createReceiver(expected, nonce) {
  let result;
  const sink = createServer(async (req, res) => {
    try {
      if (req.method === "POST" && req.url.split("?")[0] === "/v1/messages" && !result) {
        const chunks = [];
        let size = 0;
        for await (const chunk of req) {
          size += chunk.length;
          check(size < 128 * 1024 * 1024);
          chunks.push(chunk);
        }
        const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
        if (opus.test(body.model)) result = assessRequest(body, expected, nonce);
      }
    } catch {
      result = { pass: false, invalid: true };
    }
    // Reject immediately. No tool or assistant turn can run.
    res.writeHead(400, { "content-type": "application/json" });
    res.end(
      JSON.stringify({
        type: "error",
        error: { type: "invalid_request_error", message: "Offline check complete" },
      }),
    );
  });
  sink.listen(0, "127.0.0.1");
  await once(sink, "listening");
  return {
    port: String(sink.address().port),
    result: () => result,
    close: () => {
      sink.close();
      sink.closeAllConnections();
    },
  };
}
// The daemon takes claude from PATH, so the check must run that program and not the one in the SDK.
export async function findClaude(env = process.env) {
  const names = env.CLAUDE_BIN
    ? [env.CLAUDE_BIN]
    : (env.PATH ?? "")
        .split(path.delimiter)
        .filter(Boolean)
        .map((dir) => path.join(dir, "claude"));
  for (const name of names) {
    if (!path.isAbsolute(name)) continue;
    try {
      await access(name, constants.X_OK);
      const real = await realpath(name);
      if ((await stat(real)).isFile()) return { path: name, real };
    } catch {
      // Not here: look at the next folder.
    }
  }
  throw new Error("No claude program on PATH");
}
async function claudeVersion(binary) {
  const { stdout } = await promisify(execFile)(binary, ["--version"], { timeout: 30000 });
  const version = /^\d+\.\d+\.\d+\S*/.exec(stdout.trim())?.[0];
  check(version);
  return version;
}
export function sandboxProfile({ port, work, readable, files }) {
  const q = JSON.stringify;
  return [
    "(version 1)",
    "(allow default)",
    "(deny network*)",
    // sandbox-exec takes "localhost" or "*" as the host, not a numeric address.
    '(allow network-outbound (remote ip "localhost:' + port + '"))',
    "(deny file-write*)",
    "(allow file-write* (subpath " + q(work) + ') (literal "/dev/null"))',
    "(deny file-read-data)",
    // Node stops without "/", and claude never ends without the time zone data.
    '(allow file-read-data (literal "/") (subpath "/private/var/db/timezone"))',
    "(allow file-read-data " +
      [work, ...readable].map((dir) => "(subpath " + q(dir) + ")").join(" ") +
      " " +
      files.map((file) => "(literal " + q(file) + ")").join(" ") +
      ' (subpath "/opt/homebrew") (subpath "/usr") (subpath "/System") (subpath "/Library") (subpath "/private/etc") (subpath "/dev"))',
    '(deny mach-lookup (global-name "com.apple.securityd") (global-name "com.apple.securityd.xpc") (global-name "com.apple.SecurityServer") (global-name "com.apple.security.agent"))',
  ].join("\n");
}
// The program and all that it starts are one process group. No process of it stays after the check.
export async function runGroup(command, args, { timeout, ...options }) {
  const proc = spawn(command, args, { ...options, detached: true });
  const killGroup = () => {
    try {
      process.kill(-proc.pid, "SIGKILL");
    } catch {
      // The group has ended.
    }
  };
  const stop = () => {
    killGroup();
    process.exit(2);
  };
  const timer = setTimeout(killGroup, timeout);
  for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) process.once(signal, stop);
  try {
    const [exit] = await once(proc, "exit");
    return exit;
  } finally {
    clearTimeout(timer);
    killGroup();
    for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) process.removeListener(signal, stop);
  }
}
async function receive(expected, nonce, server, root, work) {
  const receiver = await createReceiver(expected, nonce);
  try {
    const { port } = receiver;
    const claude = await findClaude();
    const profile = sandboxProfile({
      port,
      work,
      readable: [root],
      files: [script, claude.path, claude.real],
    });
    const exit = await runGroup(
      "/usr/bin/sandbox-exec",
      ["-p", profile, process.execPath, script, "--child", server, port],
      {
        cwd: work,
        stdio: "ignore",
        timeout: 90000,
        env: {
          HOME: work,
          USER: "fixture",
          TMPDIR: work,
          // Without this, claude writes to /tmp/claude-<uid>, which the sandbox refuses.
          CLAUDE_CODE_TMPDIR: work,
          CLAUDE_BIN: claude.path,
          PATH: "/opt/homebrew/bin:/usr/bin:/bin",
          CLAUDE_CONFIG_DIR: path.join(work, ".claude"),
          PASEO_HOME: path.join(work, ".paseo"),
          PASEO_RELAY_ENABLED: "false",
          PASEO_SCHEDULES_ENABLED: "false",
          FULCRA_LIMIT_RESUME: "off",
          FULCRA_AUTO_ARCHIVE: "off",
        },
      },
    );
    return receiver.result() ?? { pass: false, noRequest: true, exit };
  } finally {
    receiver.close();
  }
}
let stage = "arguments";
async function main() {
  const [mode, homeArg, copyArg, buildArg] = process.argv.slice(2);
  if (mode === "--child") return child(homeArg, copyArg);
  check(process.platform === "darwin" && mode === "--restored-copy" && buildArg);
  process.umask(0o077);
  stage = "copy";
  const home = await realpath(homeArg),
    dir = await realpath(copyArg),
    root = await realpath(buildArg);
  check(
    path.basename(home) === "air-migrate" &&
      path.basename(dir) === "opus-copy" &&
      !dir.includes("/.claude/"),
  );
  check(
    !root.includes("/fulcra-backups/") &&
      !root.includes("/.claude/") &&
      !root.includes("/Library/") &&
      !root.includes("/.codex/"),
  );
  const server = path.join(root, "node_modules/@getpaseo/server");
  check((await realpath(server)).startsWith(root + "/"));
  const files = (await readdir(dir)).filter((n) => /^[a-f0-9-]{36}\.jsonl$/i.test(n));
  check(files.length === 1);
  const id = files[0].slice(0, -6);
  const text = await regular(path.join(dir, files[0]));
  stage = "history";
  const rows = text
    .trim()
    .split(/\r?\n/)
    .map((s) => JSON.parse(s));
  check(rows.some((r) => r.sessionId === id && opus.test(r.message?.model)));
  const expected = priorBlocks(rows.filter((row) => row.sessionId === id));
  check(expected.length > 0);
  stage = "binding";
  const record = await findRecord(home, id);
  const work = await realpath(await mkdtemp(path.join(tmpdir(), "opus-resume-")));
  try {
    const nonce = "Offline check " + randomUUID();
    await writeFile(path.join(work, "copy.jsonl"), text);
    await writeFile(path.join(work, "launch.json"), JSON.stringify({ ...record, nonce }));
    stage = "request";
    const result = await receive(expected, nonce, server, root, work);
    console.log(JSON.stringify(result));
    if (!result.pass) process.exitCode = 2;
  } finally {
    await rm(work, { recursive: true, force: true });
  }
}
if (process.argv[1] && path.resolve(process.argv[1]) === script) {
  main().catch(() => {
    console.log(JSON.stringify({ pass: false, stage }));
    process.exitCode = 2;
  });
}
