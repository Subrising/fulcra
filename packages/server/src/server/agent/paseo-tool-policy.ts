import type { ProviderPaseoToolsPolicy } from "@getpaseo/protocol/provider-config";

// Preserve the old explicit allowlist. New and plugin tools are never granted by a preset.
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
  "supervisor_inbox",
  "supervisor_acknowledge",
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
