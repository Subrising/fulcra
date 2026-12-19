import { ProjectDispatchMapSchema } from "@getpaseo/protocol/project-dispatch";
import { readNotificationSetting, writeNotificationSetting } from "./notification-settings.js";
import { readFile } from "node:fs/promises";
import { PluginRegistriesSchema } from "@getpaseo/protocol/plugin-registry";
import { existsSync, readFileSync } from "node:fs";
import { z } from "zod";
import {
  DEFAULT_DAEMON_LISTEN,
  getDaemonConfigPath,
  parseConfigText,
} from "./daemon-config-layout.js";

import {
  AgentProviderRuntimeSettingsMapSchema,
  migrateProviderSettings,
  ProviderOverridesSchema,
} from "./agent/provider-launch-config.js";
import type { AgentProviderRuntimeSettingsMap } from "./agent/provider-launch-config.js";
import {
  ensurePrivateFile,
  ensurePrivateFileAsync,
  writePrivateFileAtomic,
  writePrivateFileAtomicSync,
} from "./private-files.js";
import { readLimitResumeSetting, writeLimitResumeSetting } from "./limit-resume-settings.js";
import { AgentProfileSchema, AgentSkillSelectionSchema } from "@getpaseo/protocol/agent-profile";
import { DirectoryPluginSourceSchema, PluginIdSchema } from "@getpaseo/protocol/plugin-config";
import { TerminalProfileSchema } from "@getpaseo/protocol/terminal-profile";
import { DaemonPermissionSchema } from "@getpaseo/protocol/daemon-permissions";
import { PaseoServicePortAllocationSchema } from "@getpaseo/protocol/paseo-config-schema";

<<<<<<< HEAD
import { ReceiptRetentionMsSchema } from "./message-receipts/retention.js";
=======
// config.json rejects unknown keys so a typo fails at load. The shapes it shares with the
// protocol are wire schemas there, which ignore unknown keys, so tighten them here.
const ConfigServicePortAllocationSchema = PaseoServicePortAllocationSchema.strict();
const ConfigPluginSourceSchema = z.discriminatedUnion("source", [
  DirectoryPluginSourceSchema.strict(),
]);
const ConfigAgentSkillSelectionSchema = z.discriminatedUnion("mode", [
  AgentSkillSelectionSchema.options[0].strict(),
  AgentSkillSelectionSchema.options[1].strict(),
]);
>>>>>>> refs/remotes/upstream/tags/v0.22.0

export const LogLevelSchema = z.enum(["trace", "debug", "info", "warn", "error", "fatal"]);
export const LogFormatSchema = z.enum(["pretty", "json"]);

const LogConfigSchema = z
  .object({
    // Legacy global log settings (kept for backwards compatibility).
    level: LogLevelSchema.optional(),
    format: LogFormatSchema.optional(),

    console: z
      .object({
        level: LogLevelSchema.optional(),
        format: LogFormatSchema.optional(),
      })
      .strict()
      .optional(),

    file: z
      .object({
        level: LogLevelSchema.optional(),
        path: z.string().min(1).optional(),
        rotate: z
          .object({
            maxSize: z.string().min(1).optional(),
            maxFiles: z.number().int().positive().optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const LocalSpeechProviderSchema = z
  .object({
    modelsDir: z.string().min(1).optional(),
  })
  .strict();

const ProvidersSchema = z
  .object({
    local: LocalSpeechProviderSchema.optional(),
  })
  .strict();

const WorktreesConfigSchema = z
  .object({
    root: z.string().min(1).optional(),
    servicePorts: ConfigServicePortAllocationSchema.optional(),
  })
  .strict();

const BcryptHashSchema = z.string().regex(/^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/, {
  message: "Expected a bcrypt hash",
});

const DaemonAuthSchema = z
  .object({
    password: BcryptHashSchema.optional(),
  })
  .strict();

const SpeechProviderIdSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.enum(["openai", "local"]));

const SpeechModelSchema = z.string().min(1).optional();
const OpenAiConnectionFields = {
  apiKey: z.string().trim().min(1).optional(),
  baseUrl: z.string().trim().min(1).optional(),
};

export const SpeechSttConfigSchema = z.discriminatedUnion("provider", [
  z
    .object({
      provider: z.literal("local"),
      model: SpeechModelSchema,
      language: z.string().trim().min(1).optional(),
    })
    .strict(),
  z
    .object({
      provider: z.literal("openai"),
      ...OpenAiConnectionFields,
      model: SpeechModelSchema,
      language: z.string().trim().min(1).optional(),
      confidenceThreshold: z.number().optional(),
    })
    .strict(),
]);

export const SpeechTtsConfigSchema = z.discriminatedUnion("provider", [
  z
    .object({
      provider: z.literal("local"),
      model: SpeechModelSchema,
      speakerId: z.number().int().optional(),
      speed: z.number().optional(),
    })
    .strict(),
  z
    .object({
      provider: z.literal("openai"),
      ...OpenAiConnectionFields,
      model: SpeechModelSchema,
      voice: z.string().trim().min(1).optional(),
    })
    .strict(),
]);

const FeatureDictationSchema = z
  .object({
    enabled: z.boolean().optional(),
    stt: SpeechSttConfigSchema.optional(),
  })
  .strict();

const FeatureVoiceModeSchema = z
  .object({
    enabled: z.boolean().optional(),
    llm: z
      .object({
        provider: z.string().optional(),
        model: z.string().min(1).optional(),
      })
      .strict()
      .optional(),
    stt: SpeechSttConfigSchema.optional(),
    turnDetection: z
      .object({
        provider: SpeechProviderIdSchema.optional(),
        // FULCRA(core-fixes): silence that ends a spoken turn, in ms. Default 4000 (VOICE_TURN_PAUSE_MS).
        pauseMs: z.number().int().min(500).max(15000).optional(),
      })
      .strict()
      .optional(),
    tts: SpeechTtsConfigSchema.optional(),
  })
  .strict();

const FeatureWebUiSchema = z
  .object({
    enabled: z.boolean().optional(),
    distDir: z.string().min(1).optional(),
  })
  .strict();

const StructuredGenerationProviderConfigSchema = z
  .object({
    provider: z.string().min(1),
    model: z.string().min(1).optional(),
    thinkingOptionId: z.string().min(1).optional(),
  })
  .strict();

const AgentMetadataGenerationSchema = z
  .object({
    providers: z.array(StructuredGenerationProviderConfigSchema).optional(),
    instructions: z.string().optional(),
  })
  .strict();

const BUILTIN_PROVIDER_IDS = ["claude", "codex", "copilot", "opencode", "pi", "omp"] as const;

function isLegacyProviderEntry(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }

  const command = (value as Record<string, unknown>).command;
  if (!command || typeof command !== "object" || Array.isArray(command)) {
    return false;
  }

  return typeof (command as Record<string, unknown>).mode === "string";
}

// Catalog providers that moved from `extends: "acp"` to a bundled plugin with the same ID.
const BUNDLED_FORMER_ACP_PROVIDERS = [
  // COMPAT(gooseProvider): added in v0.17.0, remove after 2027-05-20 once legacy configs have migrated.
  "goose",
  // COMPAT(hermesProvider): added in v0.17.4, remove after 2027-05-23 once legacy configs have migrated.
  "hermes",
] as const;

function normalizeAgentProviders(value: unknown): unknown {
  if (!isConfigRecord(value)) return value;

  const rawProviders: Record<string, unknown> = { ...value };
  for (const providerId of BUNDLED_FORMER_ACP_PROVIDERS) {
    const entry = configRecord(rawProviders[providerId]);
    if (entry?.extends !== "acp") continue;
    const { extends: _base, description: _description, command, ...overrides } = entry;
    const usesDefaultCommand =
      Array.isArray(command) &&
      command.length === 2 &&
      command[0] === providerId &&
      command[1] === "acp";
    rawProviders[providerId] = {
      ...overrides,
      ...(command !== undefined && !usesDefaultCommand ? { command } : {}),
    };
  }

  const hasLegacyEntries = Object.values(rawProviders).some((entry) =>
    isLegacyProviderEntry(entry),
  );
  if (!hasLegacyEntries) {
    return rawProviders;
  }

  const legacyEntries: Record<string, unknown> = {};
  const normalizedEntries: Record<string, unknown> = {};

  for (const [providerId, providerValue] of Object.entries(rawProviders)) {
    if (isLegacyProviderEntry(providerValue)) {
      legacyEntries[providerId] = providerValue;
      continue;
    }
    normalizedEntries[providerId] = providerValue;
  }

  const parsedLegacyEntries = AgentProviderRuntimeSettingsMapSchema.safeParse(legacyEntries);
  if (!parsedLegacyEntries.success) {
    return rawProviders;
  }

  return {
    ...normalizedEntries,
    ...migrateProviderSettings(parsedLegacyEntries.data, [...BUILTIN_PROVIDER_IDS]),
  };
}

export const DaemonMcpServerAuthConfigSchema = z
  .object({
    bearerTokens: z
      .boolean()
      .optional()
      .describe(
        "Accept Bearer tokens created in Paseo. Defaults to true. When this and oauth are both false, /mcp accepts requests without a token and grants them defaultPermissions.",
      ),
    oauth: z
      .boolean()
      .optional()
      .describe(
        "Accept OAuth 2.1 sign-ins, each approved by the owner from a connected device. Defaults to false.",
      ),
    defaultPermissions: z
      .array(DaemonPermissionSchema)
      .optional()
      .describe(
        "Permissions granted to every request while bearerTokens and oauth are both false.",
      ),
  })
  .strict();

export const DaemonMcpServerConfigSchema = z
  .object({
    enabled: z
      .boolean()
      .optional()
      .describe("Serve Paseo tools to outside MCP clients at /mcp. Defaults to false."),
    tunnelProviderId: z
      .string()
      .min(1)
      .nullable()
      .optional()
      .describe(
        "Tunnel provider that adds a public HTTPS URL for the MCP Server. Requires auth.bearerTokens or auth.oauth to stay true. null means none.",
      ),
    publicUrl: z
      .url()
      .nullable()
      .optional()
      .describe(
        "Your own URL for a reverse proxy or domain in front of the daemon. null means none.",
      ),
    auth: DaemonMcpServerAuthConfigSchema.optional().describe(
      "Authentication settings for the MCP Server.",
    ),
  })
  .strict();

export type DaemonMcpServerAuthConfig = z.infer<typeof DaemonMcpServerAuthConfigSchema>;
export type DaemonMcpServerConfig = z.infer<typeof DaemonMcpServerConfigSchema>;

export const PersistedConfigSchema = z
  .object({
    $schema: z.string().optional(),

    // v1 schema marker
    version: z.literal(1).optional(),

    // v1 config layout
    daemon: z
      .object({
        listen: z.string().optional(),
        hostnames: z.union([z.literal(true), z.array(z.string())]).optional(),
        allowedHosts: z.union([z.literal(true), z.array(z.string())]).optional(),
        trustedProxies: z
          .union([z.literal(true), z.array(z.string())])
          .optional()
          .describe(
            'Express trusted proxy setting for X-Forwarded-* headers. Defaults to ["loopback"]. Use true only when the final trusted proxy overwrites client-supplied forwarded headers.',
          ),
        // COMPAT(legacyToolsConfig): added in v0.18.2, remove after 2027-06-01.
        mcp: z
          .object({
            enabled: z.boolean().optional(),
            injectIntoAgents: z.boolean().optional(),
            injectLabels: z.record(z.string(), z.string()).optional(),
          })
          .passthrough()
          .optional(),
        tools: z
          .object({
            enabled: z.boolean().optional(),
            groups: z
              .object({
                orchestration: z.boolean().optional(),
                schedules: z.boolean().optional(),
                changeRequests: z.boolean().optional(),
                browser: z.boolean().optional(),
              })
              .strict()
              .optional(),
          })
          .strict()
          .optional(),
        usage: z.object({ enabled: z.boolean().optional() }).optional(),
        // COMPAT(legacyToolsConfig): added in v0.18.2, remove after 2027-06-01.
        browserTools: z
          .object({
            enabled: z.boolean().optional(),
          })
          .passthrough()
          .optional(),
        git: z
          .object({
            maxProcessesPerSecond: z.number().int().positive().optional(),
            maxProcessConcurrency: z.number().int().positive().optional(),
            // FU-590: per-host background fetch. Read at daemon start. An older daemon rejects these keys,
            // so a host that may roll back sets PASEO_GIT_BACKGROUND_FETCH in its profile instead.
            backgroundFetch: z.boolean().optional(),
            backgroundFetchIntervalMs: z.number().int().positive().optional(),
          })
          .strict()
          .optional(),
        // FU-362: refuse a new agent start while this host is under memory pressure. Never written by default:
        // an older reader rejects an unknown daemon key, so a host writes this only when its owner sets it.
        memoryGuard: z
          .object({
            enabled: z.boolean().optional(),
            swapUsedPercent: z.number().min(1).max(100).optional(),
            freeMemoryPercent: z.number().min(1).max(100).optional(),
            swapDiskFreeGB: z.number().min(0).max(1000).optional(),
            // FU-609: a warn reading allows a start when this much memory is available. An older daemon rejects
            // this key, so a host that may roll back sets PASEO_MEMORY_WARN_ALLOW_AVAILABLE_GB instead.
            warnAllowAvailableGB: z.number().min(0).max(1000).optional(),
          })
          .strict()
          .optional(),
        autoArchiveAfterMerge: z.boolean().optional(),
        explainDailyLimit: z.number().int().min(0).max(1000).optional(),
        notificationMode: z.enum(["all", "primes", "off"]).optional(),
        enableTerminalAgentHooks: z.boolean().optional(),
        reportUpOnTurnEnd: z.boolean().optional(),
        nativeFinishNotices: z.boolean().optional(),
        receiptRetentionMs: ReceiptRetentionMsSchema.optional(),
        eventDispatcherEnabled: z.boolean().optional(),
        ledgerDispatchEnabled: z.boolean().optional(),
        projectDispatch: ProjectDispatchMapSchema.optional(),
        idleLeadNudge: z.boolean().optional(),
        idleLeadNudgeSkipOwners: z.array(z.string()).optional(),
        idleLeadNudgeMinIntervalMinutes: z.number().int().positive().optional(),
        reviveOnRestart: z.boolean().optional(),
        // FU-362: minutes an idle session waits before its provider process stops; 0 turns it off. Read-only default 20.
        idleSleepMinutes: z.number().int().min(0).max(10_080).optional(),
        // FU-362: providers whose idle sessions may sleep. Read-only default ["claude"]; Codex is off (background terminals).
        idleSleepProviders: z.array(z.string()).optional(),
        // FU-462: hours a closed session (no lead, no hold, no open ledger row) waits before the daemon archives it; 0 turns it off. Default 24.
        autoArchiveClosedAfterHours: z.number().min(0).max(8_760).optional(),
        // Transitional input only: migrate this introduced key to a sidecar before saving.
        autoResumeOnLimit: z.boolean().optional(),
        appendSystemPrompt: z.string().optional(),
        terminalProfiles: z.array(TerminalProfileSchema).optional(),
        agentProfiles: z.array(AgentProfileSchema).optional(),
        cors: z
          .object({
            allowedOrigins: z.array(z.string()).optional(),
          })
          .strict()
          .optional(),
        relay: z
          .object({
            enabled: z.boolean().optional(),
            pairingOfferTtlSeconds: z.number().int().optional(),
            requireProtectedSecurity: z
              .boolean()
              .optional()
              .describe(
                "Admit only relay clients that negotiate protected endpoint security (replay protection). Defaults to true; set to false to allow legacy relay clients.",
              ),
            endpoint: z.string().optional(),
            publicEndpoint: z.string().optional(),
            useTls: z.boolean().optional(),
            publicUseTls: z.boolean().optional(),
          })
          .strict()
          .optional(),
<<<<<<< HEAD
        directRoutes: z
          .object({
            advertise: z
              .array(
                z
                  .object({ host: z.string(), port: z.number(), tls: z.boolean().optional() })
                  .strict(),
              )
              .optional()
              .describe(
                "Direct routes to tell paired devices, when set. Replaces the auto list. For a daemon behind a proxy such as tailscale serve. Host: Tailscale or private IPv4, or a *.ts.net name. Max 8. tls: connect with TLS (default true for a *.ts.net name).",
              ),
          })
          .strict()
          .optional(),
=======
        // COMPAT(serviceProxyRemoved): added in v0.19.0, remove after 2027-06-01.
        // Parsed and ignored so existing config.json files do not fail strict validation on boot.
>>>>>>> refs/remotes/upstream/tags/v0.22.0
        serviceProxy: z
          .object({
            enabled: z
              .boolean()
              .optional()
              .describe("Deprecated and ignored. Removed in favor of tunnel providers."),
            listen: z
              .string()
              .optional()
              .describe("Deprecated and ignored. Removed in favor of tunnel providers."),
            publicBaseUrl: z
              .url()
              .optional()
              .describe("Deprecated and ignored. Removed in favor of tunnel providers."),
          })
          .strict()
          .optional()
          .describe(
            "Deprecated and ignored. Removed in favor of tunnel providers such as Cloudflare Tunnel and Tailscale Funnel.",
          ),
        auth: DaemonAuthSchema.optional(),
        mcpServer: DaemonMcpServerConfigSchema.optional().describe(
          "MCP Server: Paseo's tools over HTTP at /mcp for clients outside Paseo.",
        ),
      })
      .strict()
      .transform(({ allowedHosts, ...daemon }) => {
        const hostnames = daemon.hostnames ?? allowedHosts;
        return hostnames === undefined ? daemon : { ...daemon, hostnames };
      })
      .optional(),

    app: z
      .object({
        baseUrl: z.string().nullable().optional(),
      })
      .strict()
      .optional(),

    providers: ProvidersSchema.optional(),
    pluginRegistries: PluginRegistriesSchema.optional(),
    pluginsEnabled: z.boolean().optional(),
<<<<<<< HEAD
    plugins: z.record(PluginIdSchema, PluginSourceSchema).optional(),
    // Shared credential store sign-in. OAuth client ids are public identifiers, never secrets; a
    // connector without one offers token sign-in only (docs/integrations-auth.md).
    integrations: z
      .object({
        oauthClientIds: z
          .record(z.string().regex(/^[a-z][a-z0-9-]{1,31}$/), z.string().trim().min(1).max(200))
          .optional(),
      })
      .strict()
      .optional(),
=======
    plugins: z.record(PluginIdSchema, ConfigPluginSourceSchema).optional(),
>>>>>>> refs/remotes/upstream/tags/v0.22.0
    worktrees: WorktreesConfigSchema.optional(),
    agents: z
      .object({
        providers: z.preprocess(normalizeAgentProviders, ProviderOverridesSchema).optional(),
        idleRuntimeCleanup: z.boolean().optional(),
        resumeOnStartup: z.boolean().optional(),
        resumePrompt: z.string().optional(),
        catalogRefreshTimeoutMs: z.number().int().positive().max(2_147_483_647).optional(),
        metadataGeneration: AgentMetadataGenerationSchema.optional(),
<<<<<<< HEAD
        skills: z.object({ selection: AgentSkillSelectionSchema.optional() }).strict().optional(),
        // What deleting an agent does to its timeline history. Read at startup.
        history: z
          .object({ retention: z.enum(["keep", "purge"]).optional() })
=======
        skills: z
          .object({ selection: ConfigAgentSkillSelectionSchema.optional() })
>>>>>>> refs/remotes/upstream/tags/v0.22.0
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
    features: z
      .object({
        dictation: FeatureDictationSchema.optional(),
        voiceMode: FeatureVoiceModeSchema.optional(),
        webUi: FeatureWebUiSchema.optional(),
      })
      .strict()
      .optional(),

    log: LogConfigSchema.optional(),
  })
  .strict();

type PersistedConfigSchemaOutput = z.infer<typeof PersistedConfigSchema>;

export type PersistedConfig = Omit<PersistedConfigSchemaOutput, "agents"> & {
  agents?: Omit<NonNullable<PersistedConfigSchemaOutput["agents"]>, "providers"> & {
    providers?: AgentProviderRuntimeSettingsMap;
  };
};

const DEFAULT_PERSISTED_CONFIG = PersistedConfigSchema.parse({
  version: 1,
  daemon: {
    listen: DEFAULT_DAEMON_LISTEN,
    cors: {
      allowedOrigins: [],
    },
    relay: {
      enabled: false,
    },
  },
  app: {
    baseUrl: null,
  },
}) as PersistedConfig;

interface LoggerLike {
  child(bindings: Record<string, unknown>): LoggerLike;
  info(...args: unknown[]): void;
  warn?(...args: unknown[]): void;
}

function getConfigPath(paseoHome: string): string {
  return getDaemonConfigPath(paseoHome);
}

function getLogger(logger: LoggerLike | undefined): LoggerLike | undefined {
  return logger?.child({ module: "config" });
}

function isConfigRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function configRecord(value: unknown): Record<string, unknown> | undefined {
  return isConfigRecord(value) ? value : undefined;
}

// COMPAT(speechProviderConfig): added in v0.12.0, remove after 2027-04-26.
// Fold shared credentials once at the file boundary; consumers see only the strict
// per-site shape. Never include credential values in diagnostics.
function normalizeSpeechProviderConfig(parsed: unknown, logger?: LoggerLike): unknown {
  if (!isConfigRecord(parsed)) return parsed;
  const root = structuredClone(parsed);
  const providers = configRecord(root.providers);
  const legacy = configRecord(providers?.openai);
  const features = configRecord(root.features);
  const foldedKeys = new Set<string>();
  for (const [feature, kind] of [
    ["dictation", "stt"],
    ["voiceMode", "stt"],
    ["voiceMode", "tts"],
  ] as const) {
    const site = configRecord(configRecord(features?.[feature])?.[kind]);
    if (site) normalizeSpeechSite(site, kind, legacy, foldedKeys);
  }
  if (legacy) warnDiscardedSpeechKeys(legacy, foldedKeys, logger);
  if (providers) {
    delete providers.openai;
    const local = configRecord(providers.local);
    if (local) delete local.autoDownload;
  }
  return root;
}

function normalizeSpeechSite(
  site: Record<string, unknown>,
  kind: "stt" | "tts",
  legacy: Record<string, unknown> | undefined,
  foldedKeys: Set<string>,
) {
  site.provider =
    typeof site.provider === "string"
      ? site.provider.trim().toLowerCase()
      : (site.provider ?? "local");
  if (kind === "stt" && site.provider === "local") {
    delete site.confidenceThreshold;
  }
  if (kind === "tts") {
    if (site.provider === "local") delete site.voice;
    if (site.provider === "openai") {
      delete site.speakerId;
      delete site.speed;
    }
  }
  if (site.provider !== "openai" || !legacy) return;
  const endpoint = configRecord(legacy[kind]);
  for (const field of ["apiKey", "baseUrl"] as const) {
    if (site[field] !== undefined) continue;
    if (endpoint?.[field] !== undefined) {
      site[field] = endpoint[field];
      foldedKeys.add(`providers.openai.${kind}.${field}`);
    } else if (legacy[field] !== undefined) {
      site[field] = legacy[field];
      foldedKeys.add(`providers.openai.${field}`);
    }
  }
}

function warnDiscardedSpeechKeys(
  legacy: Record<string, unknown>,
  foldedKeys: Set<string>,
  logger?: LoggerLike,
) {
  const keys = [
    ["providers.openai.apiKey", legacy.apiKey],
    ...["stt", "tts"].map((kind) => [
      `providers.openai.${kind}.apiKey`,
      configRecord(legacy[kind])?.apiKey,
    ]),
  ] as const;
  for (const [keyPath, key] of keys) {
    if (key && typeof keyPath === "string" && !foldedKeys.has(keyPath)) {
      const message = `Dropped ${keyPath}: no use site in config.json selects OpenAI; re-enter it when selecting OpenAI.`;
      if (logger?.warn) logger.warn(message);
      else console.warn(message);
    }
  }
}

export function loadPersistedConfig(paseoHome: string, logger?: LoggerLike): PersistedConfig {
  const log = getLogger(logger);
  const configPath = getConfigPath(paseoHome);

  if (!existsSync(configPath)) {
    try {
      writePrivateFileAtomicSync(
        configPath,
        JSON.stringify(DEFAULT_PERSISTED_CONFIG, null, 2) + "\n",
      );
      log?.info(`Initialized config file at ${configPath}`);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      throw new Error(`[Config] Failed to initialize ${configPath}: ${message}`, { cause: err });
    }
  }

  let raw: string;
  try {
    ensurePrivateFile(configPath);
    raw = readFileSync(configPath, "utf-8");
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(`[Config] Failed to read ${configPath}: ${message}`, {
      cause: err,
    });
  }

<<<<<<< HEAD
  const config = applyPreferenceSidecars(
    paseoHome,
    configPath,
    raw,
    parseConfigFile(configPath, raw, log),
  );
=======
  const config = parsePersistedConfigFile(configPath, raw, log);
>>>>>>> refs/remotes/upstream/tags/v0.22.0
  log?.info(`Loaded from ${configPath}`);
  return config;
}

/** Runtime config IO. Startup and offline CLI consumers retain their synchronous entry points. */
export async function loadPersistedConfigAsync(
  paseoHome: string,
  logger?: LoggerLike,
): Promise<PersistedConfig> {
  const log = getLogger(logger);
  const configPath = getConfigPath(paseoHome);
  let raw: string;
  await ensurePrivateFileAsync(configPath);
  try {
    raw = await readFile(configPath, "utf-8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
      throw new Error(
        `[Config] Failed to read ${configPath}: ${error instanceof Error ? error.message : String(error)}`,
        { cause: error },
      );
    }
    try {
      raw = JSON.stringify(DEFAULT_PERSISTED_CONFIG, null, 2) + "\n";
      await writePrivateFileAtomic(configPath, raw);
      log?.info(`Initialized config file at ${configPath}`);
    } catch (initializationError) {
      throw new Error(
        `[Config] Failed to initialize ${configPath}: ${initializationError instanceof Error ? initializationError.message : String(initializationError)}`,
        { cause: initializationError },
      );
    }
  }
<<<<<<< HEAD
  const config = applyPreferenceSidecars(
    paseoHome,
    configPath,
    raw,
    parseConfigFile(configPath, raw, log),
  );
=======
  const config = parsePersistedConfigFile(configPath, raw, log);
>>>>>>> refs/remotes/upstream/tags/v0.22.0
  log?.info(`Loaded from ${configPath}`);
  return config;
}

/** Observe the file without initializing a home, identity, or default configuration. */
export function readPersistedConfig(
  paseoHome: string,
  options: { defaultsIfMissing?: boolean } = {},
): PersistedConfig {
  const configPath = getConfigPath(paseoHome);
  let raw: string;
  try {
    raw = readFileSync(configPath, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT")
      return options.defaultsIfMissing ? structuredClone(DEFAULT_PERSISTED_CONFIG) : {};
    throw error;
  }
<<<<<<< HEAD
  const config = parseConfigFile(configPath, raw);
  const notification = readNotificationSetting(paseoHome);
  if (notification !== undefined)
    config.daemon = { ...config.daemon, notificationMode: notification };
  const preference = readLimitResumeSetting(paseoHome);
  if (preference !== undefined) config.daemon = { ...config.daemon, autoResumeOnLimit: preference };
  return config;
=======
  return parsePersistedConfigFile(configPath, raw);
>>>>>>> refs/remotes/upstream/tags/v0.22.0
}

export function parsePersistedConfigFile(
  configPath: string,
  raw: string,
  logger?: LoggerLike,
): PersistedConfig {
  let parsed: unknown;
  try {
    parsed = parseConfigText(raw);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(`[Config] Invalid JSON in ${configPath}: ${message}`, {
      cause: err,
    });
  }

  const result = PersistedConfigSchema.safeParse(normalizeSpeechProviderConfig(parsed, logger));
  if (!result.success) {
    const issues = result.error.issues
      .map((i) => `  - ${i.path.join(".")}: ${i.message}`)
      .join("\n");
    throw new Error(`[Config] Invalid config in ${configPath}:\n${issues}`);
  }
  return result.data as PersistedConfig;
}

function configPathParts(field: string): string[] {
  const parts = field.split(".");
  let schema: z.ZodType = PersistedConfigSchema;
  for (const part of parts) {
    if (!part || ["__proto__", "prototype", "constructor"].includes(part)) {
      throw new Error(`Invalid configuration path: ${field}`);
    }
    while (
      schema instanceof z.ZodOptional ||
      schema instanceof z.ZodDefault ||
      schema instanceof z.ZodPipe
    )
      schema = (schema instanceof z.ZodPipe ? schema.in : schema.unwrap()) as z.ZodType;
    if (schema instanceof z.ZodUnion) {
      const variant = schema.options.find(
        (option) => option instanceof z.ZodObject && Object.hasOwn(option.shape, part),
      );
      if (variant instanceof z.ZodObject) schema = variant;
    }
    if (!(schema instanceof z.ZodObject) || !Object.hasOwn(schema.shape, part)) {
      throw new Error(
        `Unknown configuration path: ${field}. Replace its containing object with JSON for dynamic keys.`,
      );
    }
    schema = schema.shape[part];
  }
  return parts;
}

export function getPersistedConfigValue(config: PersistedConfig, field: string): unknown {
  return configPathParts(field).reduce<unknown>(
    (value, part) =>
      value && typeof value === "object" ? (value as Record<string, unknown>)[part] : undefined,
    config,
  );
}

function isExplicitPreference(
  field: string,
  edit: { value: unknown } | { unset: true },
  key: string,
): boolean {
  return (
    field === `daemon.${key}` ||
    (field === "daemon" &&
      "value" in edit &&
      edit.value !== null &&
      typeof edit.value === "object" &&
      Object.hasOwn(edit.value, key))
  );
}

function writeExplicitPreferences(
  paseoHome: string,
  field: string,
  edit: { value: unknown } | { unset: true },
  config: PersistedConfig,
): void {
  const notification = isExplicitPreference(field, edit, "notificationMode");
  const resume = isExplicitPreference(field, edit, "autoResumeOnLimit");
  if (!notification && !resume) return;
  PersistedConfigSchema.parse(config);
  if (notification)
    writeNotificationSetting(paseoHome, config.daemon?.notificationMode ?? "primes");
  if (resume) writeLimitResumeSetting(paseoHome, config.daemon?.autoResumeOnLimit ?? true);
}

export function editPersistedConfig(
  paseoHome: string,
  field: string,
  edit: { value: unknown } | { unset: true },
): PersistedConfig {
  const parts = configPathParts(field);
  if (field === "daemon.auth" || field.startsWith("daemon.auth.")) {
    throw new Error("Use daemon set-password to change the daemon password.");
  }
  const config = readPersistedConfig(paseoHome, { defaultsIfMissing: true });
  let object = config as Record<string, unknown>;
  for (const part of parts.slice(0, -1)) {
    object[part] ??= {};
    object = object[part] as Record<string, unknown>;
  }
  const key = parts.at(-1)!;
  if (field === "daemon") {
    const previousAuth = config.daemon?.auth;
    const nextAuth =
      "value" in edit && edit.value && typeof edit.value === "object"
        ? (edit.value as Record<string, unknown>).auth
        : undefined;
    if (JSON.stringify(previousAuth) !== JSON.stringify(nextAuth))
      throw new Error("Use daemon set-password to change the daemon password.");
  }
  if ("unset" in edit) delete object[key];
  else object[key] = edit.value;
  if (process.env.PASEO_AGENT_ID || process.env.FULCRA_AGENT_ID) {
    const previous = readPersistedConfig(paseoHome, { defaultsIfMissing: true });
    if (
      JSON.stringify(previous.daemon?.projectDispatch) !==
        JSON.stringify(config.daemon?.projectDispatch) ||
      previous.daemon?.ledgerDispatchEnabled !== config.daemon?.ledgerDispatchEnabled
    )
      throw new Error("Only the owner can edit ledger dispatch settings");
  }
  writeExplicitPreferences(paseoHome, field, edit, config);
  savePersistedConfig(paseoHome, config);
  return config;
}

export function savePersistedConfig(
  paseoHome: string,
  config: PersistedConfig,
  logger?: LoggerLike,
): void {
  const log = getLogger(logger);
  const configPath = getConfigPath(paseoHome);

  const data = serializePersistedConfig(paseoHome, config);

  try {
    writePrivateFileAtomicSync(configPath, data);
    log?.info(`Saved to ${configPath}`);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(`[Config] Failed to write ${configPath}: ${message}`, {
      cause: err,
    });
  }
}

function serializePersistedConfig(paseoHome: string, config: PersistedConfig): string {
  const result = PersistedConfigSchema.safeParse(config);
  if (!result.success) {
    const issues = result.error.issues
      .map((i) => `  - ${i.path.join(".")}: ${i.message}`)
      .join("\n");
    throw new Error(`[Config] Invalid config to save:\n${issues}`);
  }

  return (
    JSON.stringify(movePreferencesToSidecars(paseoHome, result.data as PersistedConfig), null, 2) +
    "\n"
  );
}

/**
 * FULCRA: notificationMode and autoResumeOnLimit live in their own files. A legacy main-file key moves there once and
 * leaves config.json. The sidecar values show in the loaded config.
 */
function applyPreferenceSidecars(
  paseoHome: string,
  configPath: string,
  raw: string,
  config: PersistedConfig,
): PersistedConfig {
  const legacyNotification = config.daemon?.notificationMode;
  let notification = readNotificationSetting(paseoHome);
  if (legacyNotification !== undefined && notification === undefined) {
    writeNotificationSetting(paseoHome, legacyNotification);
    notification = legacyNotification;
  }
  const legacy = config.daemon?.autoResumeOnLimit;
  let preference = readLimitResumeSetting(paseoHome);
  if (legacy !== undefined) {
    // A sidecar is newer than this legacy main-file key. Never overwrite that preference.
    if (preference === undefined) {
      writeLimitResumeSetting(paseoHome, legacy);
      preference = legacy;
    }
  }
  if (legacy !== undefined || legacyNotification !== undefined) {
    const original = parseConfigText(raw) as Record<string, unknown>;
    const daemon = { ...(original.daemon as Record<string, unknown>) };
    delete daemon.autoResumeOnLimit;
    delete daemon.notificationMode;
    writePrivateFileAtomicSync(configPath, `${JSON.stringify({ ...original, daemon }, null, 2)}\n`);
  }
  if (preference !== undefined) config.daemon = { ...config.daemon, autoResumeOnLimit: preference };
  if (notification !== undefined)
    config.daemon = { ...config.daemon, notificationMode: notification };
  return config;
}

function movePreferencesToSidecars(paseoHome: string, main: PersistedConfig): PersistedConfig {
  const notification = main.daemon?.notificationMode;
  if (notification !== undefined) {
    // Generic saves must not replace a newer sidecar with a stale virtual value.
    if (readNotificationSetting(paseoHome) === undefined)
      writeNotificationSetting(paseoHome, notification);
    delete main.daemon!.notificationMode;
  }
  const legacy = main.daemon?.autoResumeOnLimit;
  if (legacy !== undefined) {
    // Generic saves may carry a stale virtual preference; only explicit setting writes replace it.
    if (readLimitResumeSetting(paseoHome) === undefined) writeLimitResumeSetting(paseoHome, legacy);
    delete main.daemon!.autoResumeOnLimit;
  }
  return main;
}

export async function savePersistedConfigAsync(
  paseoHome: string,
  config: PersistedConfig,
  logger?: LoggerLike,
): Promise<void> {
  const configPath = getConfigPath(paseoHome);
  const data = serializePersistedConfig(paseoHome, config);
  try {
    await writePrivateFileAtomic(configPath, data);
    getLogger(logger)?.info(`Saved to ${configPath}`);
  } catch (error) {
    throw new Error(
      `[Config] Failed to write ${configPath}: ${error instanceof Error ? error.message : String(error)}`,
      { cause: error },
    );
  }
}
