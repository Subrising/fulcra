export type * from "./trusted.js";
export type {
  UsageSourceRegistration,
  UsageReport,
  UsageWindow,
  UsageBalance,
  UsageDetail,
} from "./usage.js";
export type {
  PluginCredentialRequest,
  PluginCredentialResponse,
  PluginCredentials,
  PluginHandlerContext,
  PluginNotifyInput,
  PluginNotifyResult,
  PluginSecrets,
  PluginServerContext,
  PluginServerContribution,
  PluginSettings,
  PluginSettingsState,
  PluginSubscriptionContext,
} from "./contracts.js";
export type {
  PluginHooks,
  PluginHookEvents,
  PluginHookRequests,
  PluginHookPayload,
  PluginHookResult,
  PluginHookContext,
  PluginHookChecks,
  PluginArchiveWarning,
  PluginHookWorkspace,
  PluginHookWorktree,
  PluginWorktreeCreateRequest,
  PluginLaunchWrap,
  PluginTerminalCreateRequest,
  PluginCommandRunRequest,
  PluginHookAgent,
  PluginSessionOpenCapabilities,
  PluginSessionOpenRequest,
  PluginTurnOutcome,
  PluginLifecycleEvents,
  PluginBeforeRequests,
  PluginLifecycleRegistration,
} from "./lifecycle.js";

export type * from "./management.js";
export { spawnProcess, execCommand, terminateProcess } from "./process.js";
export type { SpawnProcessOptions } from "./process.js";

export { defineAgentTool } from "./agent-tools.js";
export type { AgentToolDefinition, AgentToolResult, AgentToolContext } from "./agent-tools.js";
export type {
  PluginNotifications,
  PluginNotificationSendInput,
  PluginNotificationSendResult,
  PluginNotificationOpenTarget,
} from "./notifications.js";
export type {
  TunnelEvent,
  TunnelOpenContext,
  TunnelProviderRegistration,
  TunnelProviderStatus,
  TunnelStability,
  TunnelStatusContext,
  TunnelTarget,
} from "./tunnel.js";
export type {
  PluginWorktreeContext,
  PluginWorktreeCreateInput,
  PluginWorktreeCreateResult,
  PluginWorktreeRemoveRequest,
  PluginWorktreeRemoveResult,
  PluginWorktreeRestoreTarget,
  PluginWorktreeRestoreRequest,
  PluginWorktreeRestoreResult,
  WorktreeManagerRegistration,
} from "./worktree.js";
