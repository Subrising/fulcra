import { Pressable, Text, View } from "react-native";
import { useCallback, useMemo, useState } from "react";
import {
  useAgent,
  useAgents,
  type AgentRef,
  type PluginClientContext,
  type PluginSidebarViewProps,
} from "@getpaseo/plugin/client";
import { Icon } from "@getpaseo/plugin/client/ui";
import { useWorkDraft, useDraftRefs } from "./client/work-drafts.js";
import { WorkRow } from "./client/work-row.js";
import { AllSessions } from "./client/all-sessions.js";
import { compareLeads, leadTitle } from "./shared/order.js";

const roles = new Set(["lead", "owner", "planning", "orchestration", "prime"]);
export function isLead(labels: Readonly<Record<string, string>>) {
  return (
    labels["fulcra.seat"] === "main-assistant" || roles.has(labels["fulcra.role"]?.trim() ?? "")
  );
}

type Layout = PluginSidebarViewProps & { detailed?: boolean };

function Lead({ reference, view }: { reference: AgentRef; view: Layout }) {
  const draft = useWorkDraft(reference.key);
  const agent = useAgent(reference);
  const active = view.active.agent?.key === reference.key;
  const colors = view.theme.colors;
  const { navigation } = view;
  const open = useCallback(() => navigation.openAgent(reference), [navigation, reference]);
  const state = useMemo(() => ({ selected: active }), [active]);
  const styles = useMemo(
    () =>
      ({
        row: {
          flex: 1,
          minWidth: 0,
          minHeight: 48,
          paddingVertical: 6,
          paddingHorizontal: 12,
          justifyContent: "center",
          backgroundColor: active ? colors.surface2 : undefined,
          borderRadius: 10,
        },
        title: { color: active ? colors.accent : colors.foreground, fontSize: 15, lineHeight: 21 },
        status: { color: colors.foregroundMuted, fontSize: 13, lineHeight: 18 },
      }) as const,
    [active, colors],
  );
  const title = agent ? leadTitle(agent) : draft?.title;
  if (!title) return null;
  return (
    <WorkRow
      target={agent?.ref ?? reference}
      draft={draft}
      disabled={!agent}
      view={view}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={state}
      onPress={open}
      style={styles.row}
    >
      <Text numberOfLines={1} style={styles.title}>
        {title}
      </Text>
      {view.detailed && agent ? (
        <Text style={styles.status}>
          {agent.requiresAttention ? "Needs attention" : agent.status}
        </Text>
      ) : null}
    </WorkRow>
  );
}

const listStyle = { paddingHorizontal: 8 } as const;
const headerStyle = {
  minHeight: 48,
  paddingHorizontal: 8,
  flexDirection: "row",
  alignItems: "center",
  gap: 8,
} as const;

export function Leads(view: Layout) {
  return (
    <>
      <LeadList {...view} />
      <AllSessions {...view} />
    </>
  );
}

function LeadList(view: Layout) {
  const live = useAgents({
    where: (agent) => !agent.background && isLead(agent.labels),
    orderBy: compareLeads,
  });
  const refs = useDraftRefs(live);
  const [open, setOpen] = useState(true);
  const toggle = useCallback(() => setOpen((value) => !value), []);
  const state = useMemo(() => ({ expanded: open }), [open]);
  const muted = view.theme.colors.foregroundMuted;
  const size = view.theme.fontSize?.sm ?? 12;
  // The look of the app's own section titles (Plugins, Workspaces).
  const titleStyle = useMemo(
    () => ({ color: muted, fontSize: size, fontWeight: "normal" as const, lineHeight: 16 }),
    [muted, size],
  );
  if (!refs.length) return null;
  return (
    <View testID="fulcra-leads" accessibilityLabel="Leads" style={listStyle}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={state}
        onPress={toggle}
        style={headerStyle}
      >
        <Text style={titleStyle}>Leads ({refs.length})</Text>
        <Icon name={open ? "ChevronDown" : "ChevronRight"} size={14} color={muted} />
      </Pressable>
      {open &&
        refs.map((reference) => <Lead key={reference.key} reference={reference} view={view} />)}
    </View>
  );
}

function Detailed(view: PluginSidebarViewProps) {
  return <Leads {...view} detailed />;
}

export default function contribute(client: PluginClientContext) {
  const cleanups = [
    client.addSidebarView({ id: "compact", title: "Leads", Component: Leads }),
    client.addSidebarView({ id: "detailed", title: "Leads with status", Component: Detailed }),
  ];
  return () => {
    for (const cleanup of cleanups) void cleanup();
  };
}
