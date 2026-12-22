import { Pressable, Text, View } from "react-native";
import { useState } from "react";
import {
  useAgent,
  useAgents,
  type AgentRef,
  type PluginClientContext,
  type PluginSidebarViewProps,
} from "@getpaseo/plugin/client";

const roles = new Set(["lead", "owner", "planning", "orchestration", "prime"]);
export function isLead(labels: Readonly<Record<string, string>>) {
  return (
    labels["fulcra.seat"] === "main-assistant" || roles.has(labels["fulcra.role"]?.trim() ?? "")
  );
}

type Layout = PluginSidebarViewProps & { detailed?: boolean };

function Lead({ reference, view }: { reference: AgentRef; view: Layout }) {
  const agent = useAgent(reference);
  if (!agent) return null;
  const active = view.active.agent?.key === reference.key;
  const colors = view.theme.colors;
  const title =
    agent.title?.trim() ||
    (agent.labels["fulcra.seat"] === "main-assistant" ? "Main assistant" : "Lead");
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ selected: active }}
      onPress={() => view.navigation.openAgent(reference)}
      style={{
        minHeight: 48,
        paddingVertical: 6,
        paddingHorizontal: 12,
        justifyContent: "center",
        backgroundColor: active ? colors.surface2 : undefined,
        borderRadius: 10,
      }}
    >
      <Text
        style={{ color: active ? colors.accent : colors.foreground, fontSize: 15, lineHeight: 21 }}
      >
        {title}
      </Text>
      {view.detailed ? (
        <Text style={{ color: colors.foregroundMuted, fontSize: 13, lineHeight: 18 }}>
          {agent.requiresAttention ? "Needs attention" : agent.status}
        </Text>
      ) : null}
    </Pressable>
  );
}

export function Leads(view: Layout) {
  const refs = useAgents({
    where: (agent) => !agent.background && isLead(agent.labels),
    orderBy: ["lastActivityAt", "desc"],
  });
  const [open, setOpen] = useState(true);
  if (!refs.length) return null;
  return (
    <View testID="fulcra-leads" accessibilityLabel="Leads" style={{ paddingHorizontal: 8 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(!open)}
        style={{
          minHeight: 48,
          paddingHorizontal: 12,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <Text style={{ color: view.theme.colors.foreground, fontSize: 16, fontWeight: "600" }}>
          Leads ({refs.length})
        </Text>
        <Text style={{ color: view.theme.colors.foregroundMuted }}>{open ? "Hide" : "Show"}</Text>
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
