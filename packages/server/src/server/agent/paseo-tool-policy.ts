import type { ProviderPaseoToolsPolicy } from "@getpaseo/protocol/provider-config";
import type { BuiltInToolGroup } from "@getpaseo/protocol/tool-groups";

import type { ResolvedDaemonToolsConfig } from "../tools-config.js";
import {
  BUILTIN_TOOL_METADATA,
  isBuiltInToolGroup,
  isToolAllowedInScope,
  type BuiltInToolName,
} from "./tools/tool-metadata.js";

// Only these named tools enter the preset. Work actions also check ownership on every call.
const LEAD_PASEO_TOOLS = [
  "create_agent",
  "send_agent_prompt",
  "list_agents",
  "get_agent_status",
  "get_agent_activity",
  "archive_agent",
  "update_agent",
  "cancel_agent",
  "list_pending_permissions",
  "respond_to_permission",
  "work_review",
  "work_release_wait",
] as const;

const PASEO_TOOL_GROUPS = {
  browser: [
    "browser_list_tabs",
    "browser_new_tab",
    "browser_snapshot",
    "browser_click",
    "browser_fill",
    "browser_wait",
    "browser_type",
    "browser_keypress",
    "browser_navigate",
    "browser_back",
    "browser_forward",
    "browser_reload",
    "browser_screenshot",
    "browser_upload",
    "browser_hover",
    "browser_select",
    "browser_drag",
    "browser_logs",
    "browser_evaluate",
    "browser_scroll",
    "browser_resize",
    "browser_close_tab",
  ],
  terminals: [
    "list_terminals",
    "create_terminal",
    "capture_terminal",
    "send_terminal_keys",
    "kill_terminal",
  ],
  schedules: [
    "create_schedule",
    "list_schedules",
    "inspect_schedule",
    "update_schedule",
    "pause_schedule",
    "resume_schedule",
    "delete_schedule",
    "run_schedule_once",
    "schedule_logs",
  ],
  heartbeats: ["create_heartbeat", "delete_heartbeat"],
  workspaces: ["create_workspace", "list_workspaces", "rename_workspace", "archive_workspace"],
  scripts: ["list_workspace_scripts", "start_workspace_script", "stop_workspace_script"],
  discovery: ["list_providers", "list_models", "list_profiles", "inspect_provider"],
  artifacts: ["produce_artifact"],
  lifecycle: ["kill_agent", "set_agent_mode"],
} as const;

export function matchesInjectionLabels(
  labels: Record<string, string> | undefined,
  required: Readonly<Record<string, string>>,
) {
  return Object.entries(required).every(
    ([key, value]) =>
      !!labels &&
      Object.hasOwn(labels, key) &&
      (labels[key] === value || (key === "fulcra.mcp" && value === "on" && labels[key] === "lead")),
  );
}

export function sessionToolPolicy(
  policy: ProviderPaseoToolsPolicy | undefined,
  labels: Record<string, string> | undefined,
  required: Readonly<Record<string, string>>,
): ProviderPaseoToolsPolicy | undefined {
  const groups = labels?.["fulcra.mcp.groups"];
  const preset = labels?.["fulcra.mcp"];
  if (groups && preset !== "lead") throw new Error("Tool groups require the lead preset.");
  if (!matchesInjectionLabels(labels, required) || preset === "off") return { enabled: false };
  if (preset !== "lead") return policy;
  const allowed = new Set<string>(LEAD_PASEO_TOOLS);
  for (const name of groups?.split(",").map((s) => s.trim()) ?? []) {
    if (!Object.hasOwn(PASEO_TOOL_GROUPS, name)) throw new Error("Unknown Fulcra MCP tool group.");
    for (const tool of PASEO_TOOL_GROUPS[name as keyof typeof PASEO_TOOL_GROUPS]) allowed.add(tool);
  }
  return {
    ...policy,
    allowedTools: [...allowed].filter(
      (tool) => !policy?.allowedTools || policy.allowedTools.includes(tool),
    ),
  };
}

interface ProviderPaseoToolSettings {
  paseoTools?: ProviderPaseoToolsPolicy;
}

export function resolvePaseoToolPolicy(
  providerId: string,
  providerSettings: Readonly<Record<string, ProviderPaseoToolSettings>> | undefined,
): ProviderPaseoToolsPolicy | undefined {
  return providerSettings?.[providerId]?.paseoTools;
}

export function isPaseoToolEnabled(
  policy: ProviderPaseoToolsPolicy | undefined,
  toolName: string,
): boolean {
  if (toolName === "speak") {
    return true;
  }
  if (!isPaseoToolPolicyEnabled(policy)) {
    return false;
  }
  return (
    (!policy?.allowedTools || policy.allowedTools.includes(toolName)) &&
    !policy?.disabledTools?.includes(toolName)
  );
}

export function isPaseoToolPolicyEnabled(policy: ProviderPaseoToolsPolicy | undefined): boolean {
  return policy?.enabled !== false;
}

/**
 * Whether a catalog carries a built-in tool. Tool registration and the default system prompt both
 * ask here, so the prompt cannot name a tool group the catalog left out.
 */
export function offersBuiltinTool(
  name: BuiltInToolName,
  catalog: {
    scope: "agent" | "top-level";
    toolsConfig: ResolvedDaemonToolsConfig;
    policy: ProviderPaseoToolsPolicy | undefined;
  },
): boolean {
  const { scope, toolsConfig, policy } = catalog;
  const metadata = BUILTIN_TOOL_METADATA[name];
  if (!isToolAllowedInScope(metadata.scope, scope)) return false;
  // Voice mode delivers `speak` on its own, whether or not agent tools are enabled.
  if (scope === "agent" && !toolsConfig.enabled && metadata.group !== "voice") return false;
  if (isBuiltInToolGroup(metadata.group) && !toolsConfig.groups[metadata.group]) return false;
  return isPaseoToolEnabled(policy, name);
}

/** Whether an agent's catalog carries at least one of the group's tools. */
export function offersAnyAgentToolInGroup(
  group: BuiltInToolGroup,
  catalog: {
    toolsConfig: ResolvedDaemonToolsConfig;
    policy: ProviderPaseoToolsPolicy | undefined;
  },
): boolean {
  return (Object.keys(BUILTIN_TOOL_METADATA) as BuiltInToolName[]).some(
    (name) =>
      BUILTIN_TOOL_METADATA[name].group === group &&
      offersBuiltinTool(name, { scope: "agent", ...catalog }),
  );
}
