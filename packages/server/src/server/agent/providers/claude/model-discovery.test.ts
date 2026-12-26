<<<<<<< HEAD
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createTestLogger } from "../../../../test-utils/test-logger.js";
import { ClaudeAgentClient } from "./agent.js";
import { claudeModelSupportsFastMode } from "./feature-definitions.js";
import {
  killExitingClaudeModelDiscoveries,
  mergeClaudeRuntimeCatalog,
  probeClaudeModels,
  recordClaudeRuntimeModels,
  type ClaudeModelProbe,
  type ClaudeRuntimeModel,
} from "./model-discovery.js";
import { getClaudeManifestModels, normalizeClaudeRuntimeModelId } from "./model-manifest.js";
import { resolveObservedClaudeModelId } from "./models.js";
import type { ClaudeQueryFactory, ClaudeQueryInput } from "./query.js";

// What Claude Code 2.1.280 reported for a subscription account on 2026-09-24 (X6-REPORT.md §1).
const MEASURED_ROWS: ClaudeRuntimeModel[] = [
  {
    value: "default",
    resolvedModel: "claude-opus-5-5[1m]",
    displayName: "Default (recommended)",
    description: "Opus 5.5 with 1M context · Best for everyday, complex tasks",
    supportsEffort: true,
    supportedEffortLevels: ["low", "medium", "high", "xhigh", "max"],
    supportsAdaptiveThinking: true,
    supportsFastMode: true,
    supportsAutoMode: true,
  },
  {
    value: "opus[1m]",
    resolvedModel: "claude-opus-5-5[1m]",
    displayName: "Opus (1M context)",
    description: "Opus 5.5 with 1M context · Best for everyday, complex tasks",
    supportsEffort: true,
    supportedEffortLevels: ["low", "medium", "high", "xhigh", "max"],
    supportsAdaptiveThinking: true,
    supportsFastMode: true,
    supportsAutoMode: true,
  },
  {
    value: "claude-fable-5-1[1m]",
    resolvedModel: "claude-fable-5-1",
    displayName: "Fable",
    description: "Fable 5.1 · Most capable for your hardest and longest-running tasks",
    supportsEffort: true,
    supportedEffortLevels: ["low", "medium", "high", "xhigh", "max"],
    supportsAdaptiveThinking: true,
    supportsAutoMode: true,
  },
  {
    value: "sonnet",
    resolvedModel: "claude-sonnet-5",
    displayName: "Sonnet",
    description: "Sonnet 5 · Efficient for routine tasks",
    supportsEffort: true,
    supportedEffortLevels: ["low", "medium", "high", "xhigh", "max"],
    supportsAdaptiveThinking: true,
    supportsAutoMode: true,
  },
  {
    value: "haiku",
    resolvedModel: "claude-haiku-4-5-20251001",
    displayName: "Haiku",
    description: "Haiku 4.5 · Fastest for quick answers",
  },
];

const tempDirs: string[] = [];
afterEach(async () => {
  recordClaudeRuntimeModels(null);
  await Promise.all(tempDirs.splice(0).map((dir) => fs.rm(dir, { recursive: true, force: true })));
});

async function emptyConfigDir(): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "x6-claude-config-"));
  tempDirs.push(dir);
  return dir;
}

async function catalogWith(probe: ClaudeModelProbe) {
  const client = new ClaudeAgentClient({
    logger: createTestLogger(),
    resolveBinary: async () => "/test/claude",
    resolveVersion: async () => "2.1.280",
    runtimeSettings: { env: { CLAUDE_CONFIG_DIR: await emptyConfigDir() } },
    modelProbe: probe,
  });
  return client.fetchCatalog({ scope: "workspace", cwd: os.tmpdir(), force: false });
}

function merge(rows: ClaudeRuntimeModel[]) {
  return mergeClaudeRuntimeCatalog({
    runtimeModels: rows,
    manifestModels: getClaudeManifestModels("2.1.280"),
  });
}

describe("X6: probe success — Claude Code decides which models exist", () => {
  it("builds the catalog from the probe, not the 15-entry manifest", async () => {
    const { models } = await catalogWith(async () => MEASURED_ROWS);

    expect(models.map((model) => model.id)).toEqual([
      "claude-opus-5-5",
      "claude-fable-5-1",
      "claude-sonnet-5",
      "claude-haiku-4-5",
    ]);
    // The host's default is what Claude Code calls "default", with its model's default effort (X2/X4).
    const defaultModel = models.find((model) => model.isDefault);
    expect(defaultModel?.id).toBe("claude-opus-5-5");
    expect(defaultModel?.defaultThinkingOptionId).toBe("medium");
  });
});

describe("X6: probe failure — the manifest is the full fallback", () => {
  it("returns the manifest when discovery throws", async () => {
    const { models } = await catalogWith(async () => {
      throw new Error("Claude model probe timed out after 20000ms");
    });

    expect(models).toEqual(getClaudeManifestModels("2.1.280", new Set()));
  });

  it("returns the manifest when discovery reports nothing", async () => {
    const { models } = await catalogWith(async () => []);

    expect(models).toEqual(getClaudeManifestModels("2.1.280", new Set()));
  });
});

describe("X6: aliases are deduped by the model they resolve to", () => {
  it("folds 'default' and 'opus[1m]' into one Opus 5.5 entry that keeps both names", () => {
    const models = merge(MEASURED_ROWS);
    const opus = models.filter((model) => model.id === "claude-opus-5-5");

    expect(opus).toHaveLength(1);
    expect(opus[0]?.aliases).toEqual(["default", "claude-opus-5-5[1m]", "opus[1m]"]);
    expect(opus[0]?.isDefault).toBe(true);
    // A dated resolved id normalizes to its manifest id and stays reachable as an alias.
    expect(models.find((model) => model.id === "claude-haiku-4-5")?.aliases).toEqual([
      "haiku",
      "claude-haiku-4-5-20251001",
    ]);
  });
});

describe("X6: an id the manifest does not know is kept raw", () => {
  const NEW_OPUS: ClaudeRuntimeModel = {
    value: "claude-opus-5-6",
    displayName: "Opus 5.6",
    description: "A newer Opus",
    supportsEffort: true,
  };

  it("lists an unknown model under its own id with a safe default effort set", () => {
    const model = merge([NEW_OPUS]).find((candidate) => candidate.label === "Opus 5.6");

    expect(model?.id).toBe("claude-opus-5-6");
    expect(model?.thinkingOptions?.map((option) => option.id)).toEqual([
      "low",
      "medium",
      "high",
      "max",
    ]);
    expect(model?.defaultThinkingOptionId).toBe("high");
  });

  it("never renames a newer minor release to the older model of its family", () => {
    expect(normalizeClaudeRuntimeModelId("claude-opus-5-6")).toBeNull();
    expect(normalizeClaudeRuntimeModelId("us.anthropic.claude-opus-5-6-20270101-v1:0")).toBeNull();
    expect(resolveObservedClaudeModelId("claude-opus-5-6")).toBe("claude-opus-5-6");
    // Known ids and dated single-segment ids are unchanged.
    expect(normalizeClaudeRuntimeModelId("us.anthropic.claude-opus-5-20260724-v1:0")).toBe(
      "claude-opus-5",
    );
    expect(normalizeClaudeRuntimeModelId("anthropic/claude-opus-5-5")).toBe("claude-opus-5-5");
  });
});

describe("X6: overlay precedence — runtime capabilities win, the manifest fills gaps", () => {
  it("takes effort levels from the runtime even where the manifest lists more", () => {
    const [opus] = merge([
      { ...MEASURED_ROWS[1]!, supportedEffortLevels: ["low", "medium", "high"] },
    ]);

    expect(opus?.thinkingOptions?.map((option) => option.id)).toEqual(["low", "medium", "high"]);
  });

  it("drops effort entirely when the runtime says the model has none", () => {
    const [opus] = merge([
      { ...MEASURED_ROWS[1]!, supportsEffort: false, supportedEffortLevels: undefined },
    ]);

    expect(opus?.thinkingOptions).toBeUndefined();
    expect(opus?.defaultThinkingOptionId).toBeUndefined();
  });

  it("fills the label, context window, default effort and thinking-off from the manifest", () => {
    const models = merge(MEASURED_ROWS);
    const opus = models.find((model) => model.id === "claude-opus-5-5");
    const sonnet = models.find((model) => model.id === "claude-sonnet-5");

    expect(opus?.label).toBe("Opus 5.5");
    expect(opus?.contextWindowMaxTokens).toBe(1_000_000);
    expect(opus?.defaultThinkingOptionId).toBe("medium");
    expect(sonnet?.thinkingOptions?.[0]?.id).toBe("off");
  });

  it("lets the runtime's fast-mode report override the manifest", () => {
    // The manifest says Opus 5.5 supports fast mode; this account's Claude Code says it does not.
    expect(claudeModelSupportsFastMode("claude-opus-5-5")).toBe(true);
    recordClaudeRuntimeModels(merge([{ ...MEASURED_ROWS[1]!, supportsFastMode: false }]));

    expect(claudeModelSupportsFastMode("claude-opus-5-5")).toBe(false);
    // A model the probe did not list still answers from the manifest.
    expect(claudeModelSupportsFastMode("claude-opus-5")).toBe(true);
  });
});

describe("X6: the catalogue cache follows the Claude Code version", () => {
  it("changes the cache key when the CLI version changes, and not before the version is rechecked", async () => {
    let version = "2.1.280";
    let now = 0;
    let versionCalls = 0;
    const client = new ClaudeAgentClient({
      logger: createTestLogger(),
      resolveVersion: async () => {
        versionCalls += 1;
        return version;
      },
      modelProbe: async () => MEASURED_ROWS,
      now: () => now,
    });
    const options = { scope: "workspace" as const, cwd: os.tmpdir(), force: false };

    const first = await client.getCatalogCacheKey(options);
    version = "2.1.281"; // Claude Code upgraded
    const withinTtl = await client.getCatalogCacheKey(options);
    now = 61_000;
    const afterTtl = await client.getCatalogCacheKey(options);

    expect(first).toBe("host:2.1.280");
    expect(withinTtl).toBe("host:2.1.280");
    expect(afterTtl).toBe("host:2.1.281");
    expect(versionCalls).toBe(2);
  });

  it("keeps the host key when the version cannot be resolved", async () => {
    const client = new ClaudeAgentClient({
      logger: createTestLogger(),
      resolveVersion: async () => {
        throw new Error("claude not found");
      },
      modelProbe: async () => MEASURED_ROWS,
    });

    expect(
      await client.getCatalogCacheKey({ scope: "workspace", cwd: os.tmpdir(), force: false }),
    ).toBe("host");
  });
});

describe("X6: the probe is catalog-only and bounded", () => {
  function fakeQuery(supportedModels: () => Promise<ClaudeRuntimeModel[]>) {
    const calls = { closed: 0, input: undefined as ClaudeQueryInput | undefined };
    const factory = ((input: ClaudeQueryInput) => {
      calls.input = input;
      return {
        supportedModels,
        close: () => {
          calls.closed += 1;
        },
        async *[Symbol.asyncIterator]() {},
      };
    }) as unknown as ClaudeQueryFactory;
    return { factory, calls };
  }

  it("reads the model list without hooks, MCP servers or a persisted session, then closes", async () => {
    const { factory, calls } = fakeQuery(async () => MEASURED_ROWS);

    const rows = await probeClaudeModels({ claudeBinary: "/test/claude", queryFactory: factory });

    expect(rows).toEqual(MEASURED_ROWS);
    expect(calls.closed).toBe(1);
    expect(calls.input?.options).toMatchObject({
      settings: { disableAllHooks: true },
      extraArgs: { "strict-mcp-config": null },
      persistSession: false,
      settingSources: ["user"],
    });
  });

  it("gives up after its time bound and still closes the query", async () => {
    const { factory, calls } = fakeQuery(() => new Promise<never>(() => {}));

    await expect(
      probeClaudeModels({ claudeBinary: "/test/claude", queryFactory: factory, timeoutMs: 50 }),
    ).rejects.toThrow("timed out after 50ms");
    expect(calls.closed).toBe(1);
  });

  it("closes a stalled probe when its refresh is canceled", async () => {
    const controller = new AbortController();
    const failure = new Error("refresh canceled");
    const { factory, calls } = fakeQuery(() => {
      controller.abort(failure);
      return new Promise<never>(() => {});
    });

    await expect(
      probeClaudeModels({
        claudeBinary: "/test/claude",
        queryFactory: factory,
        signal: controller.signal,
      }),
    ).rejects.toBe(failure);
    expect(calls.closed).toBe(1);
  });
});

describe("FU-810: an answered probe lets the CLI finish a token refresh", () => {
  // The fake query starts a real child the way the SDK does, so the probe sees a live process.
  function spawningQuery(script: string) {
    const calls = {
      closed: 0,
      child: undefined as import("node:child_process").ChildProcess | undefined,
    };
    const factory = ((input: ClaudeQueryInput) => {
      const spawn = input.options?.spawnClaudeCodeProcess;
      if (!spawn) throw new Error("Expected the probe to own process spawning");
      calls.child = spawn({
        command: "node",
        args: ["-e", script],
        cwd: os.tmpdir(),
        env: { ...process.env },
        signal: new AbortController().signal,
      }) as unknown as import("node:child_process").ChildProcess;
      return {
        supportedModels: async () => MEASURED_ROWS,
        close: () => {
          calls.closed += 1;
        },
        async *[Symbol.asyncIterator]() {},
      };
    }) as unknown as ClaudeQueryFactory;
    return { factory, calls };
  }

  function exited(child: import("node:child_process").ChildProcess): Promise<void> {
    if (child.exitCode !== null || child.signalCode !== null) return Promise.resolve();
    return new Promise((resolve) => child.once("exit", () => resolve()));
  }

  it("does not kill a CLI that is still running after it answered", async () => {
    // Stands in for a CLI that saves a refreshed token, then exits on its own.
    const { factory, calls } = spawningQuery("setTimeout(() => process.exit(0), 300)");

    const rows = await probeClaudeModels({ claudeBinary: "/test/claude", queryFactory: factory });

    expect(rows).toEqual(MEASURED_ROWS);
    const child = calls.child!;
    expect(child.exitCode).toBeNull();
    expect(child.killed).toBe(false);
    expect(calls.closed).toBe(0);
    await exited(child);
    expect(child.exitCode).toBe(0);
    await vi.waitFor(() => expect(calls.closed).toBe(1));
  });

  it("kills a CLI that is still exiting when the daemon shuts down", async () => {
    const { factory, calls } = spawningQuery("setInterval(() => {}, 1000)");

    await probeClaudeModels({ claudeBinary: "/test/claude", queryFactory: factory });
    const child = calls.child!;
    expect(child.exitCode).toBeNull();

    await killExitingClaudeModelDiscoveries();

    await exited(child);
    expect(calls.closed).toBe(1);
=======
import { ChildProcess, spawn } from "node:child_process";
import { existsSync } from "node:fs";
import * as fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import type { ModelInfo } from "@anthropic-ai/claude-agent-sdk";
import { afterEach, describe, expect, it, vi } from "vitest";

import { discoverClaudeModels, killExitingClaudeModelDiscoveries } from "./model-discovery.js";

class ControlledClaudeProcess extends ChildProcess {
  readonly signals: string[] = [];
  override exitCode: number | null = null;
  override signalCode: NodeJS.Signals | null = null;
  private readonly exitOnSignals: ReadonlySet<string>;

  constructor(options: { exitOnSignals?: readonly string[] } = {}) {
    super();
    this.exitOnSignals = new Set(options.exitOnSignals ?? ["SIGTERM", "SIGKILL"]);
  }

  override kill(signal?: NodeJS.Signals | number): boolean {
    const label = String(signal ?? "SIGTERM");
    this.signals.push(label);
    if (this.exitOnSignals.has(label)) {
      const exitSignal: NodeJS.Signals = typeof signal === "string" ? signal : "SIGTERM";
      this.signalCode = exitSignal;
      this.emit("exit", null, exitSignal);
    }
    return true;
  }

  exitOnItsOwn(code = 0): void {
    this.exitCode = code;
    this.emit("exit", code, null);
  }
}

interface ChildDiscoveryHandle {
  child: ControlledClaudeProcess;
  opened: Promise<void>;
  result: Promise<ModelInfo[]>;
  state: {
    cwd: string | undefined;
    closed: boolean;
    inputEnded: boolean;
  };
}

async function recordInputEnd(
  prompt: AsyncIterable<unknown>,
  state: ChildDiscoveryHandle["state"],
): Promise<void> {
  await prompt[Symbol.asyncIterator]().next();
  state.inputEnded = true;
}

function readFirstLine(child: ChildProcess): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const stdout = child.stdout;
    if (!stdout) {
      reject(new Error("Expected child stdout stream"));
      return;
    }
    let buffer = "";
    stdout.setEncoding("utf8");
    stdout.on("data", (chunk: string) => {
      buffer += chunk;
      const newline = buffer.indexOf("\n");
      if (newline !== -1) {
        resolve(buffer.slice(0, newline).trim());
      }
    });
    child.once("error", reject);
    child.once("exit", (code) => {
      reject(new Error(`child exited prematurely with code ${code}`));
    });
  });
}

function startChildDiscovery(
  options: {
    exitOnSignals?: readonly string[];
    signal?: AbortSignal;
    supportedModels?: () => Promise<ModelInfo[]>;
  } = {},
): ChildDiscoveryHandle {
  const child = new ControlledClaudeProcess({ exitOnSignals: options.exitOnSignals });
  const state: ChildDiscoveryHandle["state"] = {
    cwd: undefined,
    closed: false,
    inputEnded: false,
  };
  let markOpened!: () => void;
  const opened = new Promise<void>((resolve) => {
    markOpened = resolve;
  });
  const result = discoverClaudeModels(
    { resolveBinary: async () => "/claude", env: {}, signal: options.signal },
    (input, context) => {
      state.cwd = input.options.cwd;
      markOpened();
      if (typeof input.prompt === "string") throw new Error("unexpected inference prompt");
      void recordInputEnd(input.prompt, state);
      context.onChildProcess?.(child);
      return {
        supportedModels: options.supportedModels ?? (() => new Promise<ModelInfo[]>(() => {})),
        close: () => {
          state.closed = true;
        },
      };
    },
  );
  return { child, opened, result, state };
}

async function pathExists(targetPath: string): Promise<boolean> {
  try {
    await fs.access(targetPath);
    return true;
  } catch {
    return false;
  }
}

async function assertPrivateTempDiscoveryCwd(cwd: string | undefined): Promise<string> {
  if (typeof cwd !== "string") {
    throw new Error("Expected discovery query options.cwd to be set");
  }
  const resolvedCwd = path.resolve(cwd);
  expect(resolvedCwd).not.toBe(path.resolve(os.homedir()));
  expect(path.dirname(resolvedCwd)).toBe(path.resolve(os.tmpdir()));

  const stats = await fs.stat(resolvedCwd);
  expect(stats.isDirectory()).toBe(true);
  if (process.platform !== "win32") {
    expect(stats.mode & 0o777).toBe(0o700);
  }
  return resolvedCwd;
}

async function writeScrubArtifacts(dir: string): Promise<void> {
  await fs.writeFile(path.join(dir, "package.json"), "");
  await fs.writeFile(path.join(dir, "pnpm-lock.yaml"), "");
  await fs.mkdir(path.join(dir, "node_modules", ".bin"), { recursive: true });
}

describe("discoverClaudeModels", () => {
  afterEach(async () => {
    vi.useRealTimers();
    await killExitingClaudeModelDiscoveries();
  });

  it("uses a private temp directory instead of homedir and removes it after completion", async () => {
    const advertised: ModelInfo[] = [
      {
        value: "sonnet",
        resolvedModel: "claude-sonnet-4-6",
        displayName: "Sonnet",
        description: "",
      },
    ];
    let safeCwd: string | undefined;
    let closed = false;

    const models = await discoverClaudeModels(
      {
        resolveBinary: async () => "/claude",
        env: { CLAUDE_CONFIG_DIR: "/provider-config" },
        runtimeSettings: { env: { CLAUDE_CODE_SUBPROCESS_ENV_SCRUB: "1" } },
      },
      (input, context) => {
        expect(input.options).toMatchObject({
          pathToClaudeCodeExecutable: "/claude",
          env: { CLAUDE_CONFIG_DIR: "/provider-config" },
          persistSession: false,
          tools: [],
          mcpServers: {},
          strictMcpConfig: true,
          settingSources: ["user"],
          settings: { disableAllHooks: true },
        });
        expect(context.runtimeSettings).toEqual({
          env: { CLAUDE_CODE_SUBPROCESS_ENV_SCRUB: "1" },
        });
        const cwd = input.options.cwd;
        return {
          supportedModels: async () => {
            safeCwd = await assertPrivateTempDiscoveryCwd(cwd);
            await writeScrubArtifacts(safeCwd);
            return advertised;
          },
          close: () => {
            closed = true;
          },
        };
      },
    );

    expect(models).toEqual(advertised);
    expect(closed).toBe(true);
    if (!safeCwd) throw new Error("Expected safeCwd to be captured");
    await expect(pathExists(safeCwd)).resolves.toBe(false);
  });

  it("keeps the temporary cwd alive while a child finishes after answering and removes it on exit", async () => {
    vi.useFakeTimers();
    const { child, result, state } = startChildDiscovery({
      supportedModels: async () => [],
    });

    await expect(result).resolves.toEqual([]);
    await vi.advanceTimersByTimeAsync(0);
    const safeCwd = await assertPrivateTempDiscoveryCwd(state.cwd);
    await writeScrubArtifacts(safeCwd);

    expect(state.inputEnded).toBe(true);
    expect(state.closed).toBe(false);
    expect(child.signals).toEqual([]);
    await expect(pathExists(safeCwd)).resolves.toBe(true);

    await vi.advanceTimersByTimeAsync(59_999);
    expect(child.signals).toEqual([]);
    await expect(pathExists(safeCwd)).resolves.toBe(true);

    child.exitOnItsOwn();
    expect(state.closed).toBe(true);
    expect(child.signals).toEqual([]);

    await killExitingClaudeModelDiscoveries();
    await expect(pathExists(safeCwd)).resolves.toBe(false);
    await vi.advanceTimersByTimeAsync(120_000);
    expect(child.signals).toEqual([]);
  });

  it("removes the temporary cwd only after the 60s grace timeout force-reaps a stalled child", async () => {
    vi.useFakeTimers();
    const { child, opened, result, state } = startChildDiscovery({ exitOnSignals: ["SIGKILL"] });
    const settled = expect(result).rejects.toThrow("Claude model discovery timed out");
    await opened;

    await vi.advanceTimersByTimeAsync(5_000);
    await settled;

    const safeCwd = await assertPrivateTempDiscoveryCwd(state.cwd);
    await writeScrubArtifacts(safeCwd);
    expect(state.closed).toBe(false);
    expect(child.signals).toEqual([]);
    await expect(pathExists(safeCwd)).resolves.toBe(true);

    await vi.advanceTimersByTimeAsync(59_999);
    expect(child.signals).toEqual([]);
    await expect(pathExists(safeCwd)).resolves.toBe(true);

    // SIGTERM is ignored by the child, so cleanup waits until SIGKILL reaps it.
    await vi.advanceTimersByTimeAsync(1);
    expect(state.closed).toBe(true);
    expect(child.signals).toEqual(["SIGTERM"]);
    await expect(pathExists(safeCwd)).resolves.toBe(true);

    await vi.advanceTimersByTimeAsync(199);
    expect(child.signals).toEqual(["SIGTERM"]);
    await expect(pathExists(safeCwd)).resolves.toBe(true);

    await vi.advanceTimersByTimeAsync(1);
    expect(child.signals).toEqual(["SIGTERM", "SIGKILL"]);

    await killExitingClaudeModelDiscoveries();
    await expect(pathExists(safeCwd)).resolves.toBe(false);
  });

  it("removes the temporary cwd when daemon shutdown reaps a still-running discovery child", async () => {
    vi.useFakeTimers();
    const { child, opened, result, state } = startChildDiscovery();
    const settled = expect(result).rejects.toThrow("Claude model discovery timed out");
    await opened;

    await vi.advanceTimersByTimeAsync(5_000);
    await settled;

    const safeCwd = await assertPrivateTempDiscoveryCwd(state.cwd);
    await writeScrubArtifacts(safeCwd);
    await expect(pathExists(safeCwd)).resolves.toBe(true);

    await killExitingClaudeModelDiscoveries();
    expect(state.closed).toBe(true);
    expect(child.signals).toEqual(["SIGTERM"]);
    await expect(pathExists(safeCwd)).resolves.toBe(false);
  });

  it("cleans up the temporary cwd after cancellation and handles live children through grace exit", async () => {
    vi.useFakeTimers();
    const controller = new AbortController();
    const failure = new Error("refresh canceled");
    const { child, result, state } = startChildDiscovery({
      signal: controller.signal,
      supportedModels: () => {
        controller.abort(failure);
        return new Promise<ModelInfo[]>(() => {});
      },
    });

    await expect(result).rejects.toBe(failure);
    const safeCwd = await assertPrivateTempDiscoveryCwd(state.cwd);
    await writeScrubArtifacts(safeCwd);
    expect(state.closed).toBe(false);
    expect(child.signals).toEqual([]);
    await expect(pathExists(safeCwd)).resolves.toBe(true);

    child.exitOnItsOwn();
    expect(state.closed).toBe(true);
    await killExitingClaudeModelDiscoveries();
    await expect(pathExists(safeCwd)).resolves.toBe(false);
  });

  it("terminates a spawned child before removing the temporary cwd if opening the query throws", async () => {
    const child = new ControlledClaudeProcess();
    let capturedCwd: string | undefined;
    let cwdExistedAtKill: boolean | undefined;

    const originalKill = child.kill.bind(child);
    child.kill = (signal?: NodeJS.Signals | number) => {
      cwdExistedAtKill = capturedCwd !== undefined && existsSync(capturedCwd);
      return originalKill(signal);
    };

    await expect(
      discoverClaudeModels({ resolveBinary: async () => "/claude", env: {} }, (input, context) => {
        capturedCwd = input.options.cwd;
        context.onChildProcess?.(child);
        throw new Error("Claude process was spawned without stdio streams");
      }),
    ).rejects.toThrow("Claude process was spawned without stdio streams");

    expect(child.signals).toEqual(["SIGTERM"]);
    expect(cwdExistedAtKill).toBe(true);
    if (typeof capturedCwd !== "string") throw new Error("Expected capturedCwd to be a string");
    const resolvedCwd = path.resolve(capturedCwd);
    expect(resolvedCwd).not.toBe(path.resolve(os.homedir()));
    expect(path.dirname(resolvedCwd)).toBe(path.resolve(os.tmpdir()));
    await expect(pathExists(resolvedCwd)).resolves.toBe(false);
  });

  it("isolates concurrent discoveries in distinct private directories cleaned independently", async () => {
    let resolveFirst!: (models: ModelInfo[]) => void;
    let resolveSecond!: (models: ModelInfo[]) => void;

    const first = startChildDiscovery({
      supportedModels: () =>
        new Promise<ModelInfo[]>((resolve) => {
          resolveFirst = resolve;
        }),
    });
    const second = startChildDiscovery({
      supportedModels: () =>
        new Promise<ModelInfo[]>((resolve) => {
          resolveSecond = resolve;
        }),
    });

    await Promise.all([first.opened, second.opened]);

    const safeCwd1 = await assertPrivateTempDiscoveryCwd(first.state.cwd);
    const safeCwd2 = await assertPrivateTempDiscoveryCwd(second.state.cwd);
    expect(safeCwd1).not.toBe(safeCwd2);

    await writeScrubArtifacts(safeCwd1);
    await writeScrubArtifacts(safeCwd2);

    resolveFirst([]);
    await expect(first.result).resolves.toEqual([]);
    first.child.exitOnItsOwn();
    await killExitingClaudeModelDiscoveries();

    await expect(pathExists(safeCwd1)).resolves.toBe(false);
    await expect(pathExists(safeCwd2)).resolves.toBe(true);
    await expect(pathExists(path.join(safeCwd2, "package.json"))).resolves.toBe(true);
    expect(second.child.signals).toEqual([]);

    resolveSecond([]);
    await expect(second.result).resolves.toEqual([]);
    await expect(pathExists(safeCwd2)).resolves.toBe(true);

    second.child.exitOnItsOwn();
    await killExitingClaudeModelDiscoveries();
    await expect(pathExists(safeCwd2)).resolves.toBe(false);
  });

  it("isolates a real child process writing package.json in cwd and cleans up after it exits", async () => {
    let capturedCwd: string | undefined;
    let realChild: ChildProcess | undefined;
    let reportedChildCwd = "";

    const models = await discoverClaudeModels(
      { resolveBinary: async () => "/claude", env: {} },
      (input, context) => {
        capturedCwd = input.options.cwd;
        return {
          supportedModels: async () => {
            const safeCwd = await assertPrivateTempDiscoveryCwd(capturedCwd);
            const script = [
              'const fs = require("node:fs");',
              'fs.writeFileSync("package.json", "");',
              'process.stdout.write(process.cwd() + "\\n");',
              "process.stdin.resume();",
              'process.stdin.on("end", () => process.exit(0));',
            ].join(" ");
            const child = spawn(process.execPath, ["-e", script], {
              cwd: safeCwd,
              stdio: ["pipe", "pipe", "pipe"],
            });
            realChild = child;
            context.onChildProcess?.(child);
            reportedChildCwd = await readFirstLine(child);
            return [];
          },
          close: () => {},
        };
      },
    );

    expect(models).toEqual([]);
    const safeCwd = await assertPrivateTempDiscoveryCwd(capturedCwd);
    expect(await fs.realpath(reportedChildCwd)).toBe(await fs.realpath(safeCwd));
    await expect(pathExists(path.join(safeCwd, "package.json"))).resolves.toBe(true);

    if (!realChild || !realChild.stdin) {
      throw new Error("Expected real child process with stdin");
    }
    const exited = new Promise<void>((resolve) => {
      realChild?.once("exit", () => resolve());
    });
    realChild.stdin.end();
    await exited;

    await killExitingClaudeModelDiscoveries();
    await expect(pathExists(safeCwd)).resolves.toBe(false);
>>>>>>> refs/remotes/upstream/tags/v0.22.3
  });
});
