import { memo, useState, useMemo, useCallback } from "react";
import { Pressable, Text, View } from "react-native";
import { defineSettings } from "@getpaseo/plugin";
import {
  useAgent,
  useAgents,
  useHosts,
  useSettings,
  type AgentRef,
  type PluginSidebarViewProps,
} from "@getpaseo/plugin/client";
import { Icon } from "@getpaseo/plugin/client/ui";
import { z } from "zod";
import { previewSize, sessions, sessionText } from "./sessions.js";

const fold = defineSettings({
  id: "all-sessions",
  scope: "device",
  version: 1,
  schema: z.object({ open: z.boolean().default(true) }),
});
const button = {
  minHeight: 48,
  minWidth: 48,
  justifyContent: "center",
  paddingHorizontal: 8,
} as const;
const list = { paddingHorizontal: 8 } as const;
const heading = { flexDirection: "row", alignItems: "center", gap: 8 } as const;

type ViewProps = PluginSidebarViewProps;
const SessionRow = memo(function SessionRow({
  reference,
  active,
  colors,
  open,
}: {
  reference: AgentRef;
  active: boolean;
  colors: ViewProps["theme"]["colors"];
  open: ViewProps["navigation"]["openAgent"];
}) {
  const chat = useAgent(reference, sessionText);
  const onPress = useCallback(() => open(reference), [open, reference]);
  const styles = useMemo(
    () => ({
      state: { selected: active },
      row: {
        ...button,
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 10,
        backgroundColor: active ? colors.surface2 : undefined,
      },
      title: {
        minWidth: 0,
        maxWidth: "100%" as const,
        color: active ? colors.accent : colors.foreground,
        fontSize: 15,
        lineHeight: 21,
      },
      status: { color: colors.foregroundMuted, fontSize: 13, lineHeight: 18 },
    }),
    [active, colors],
  );
  if (!chat) return null;
  return (
    <Pressable
      testID="fulcra-session"
      accessibilityRole="button"
      accessibilityState={styles.state}
      onPress={onPress}
      style={styles.row}
    >
      <Text numberOfLines={1} style={styles.title}>
        {chat.title}
      </Text>
      <Text style={styles.status}>{chat.state}</Text>
    </Pressable>
  );
});

export function AllSessions({ theme, navigation, active }: ViewProps) {
  const settings = useSettings(fold);
  const hosts = useHosts();
  const groups = useAgents({
    ...sessions,
    hosts: hosts.filter((host) => host.status === "online").map((host) => host.serverId),
  });
  const [expanded, setExpanded] = useState<string[]>([]);
  const [fallback, setFallback] = useState<boolean>();
  const items = new Map(groups.map((group) => [group.key, group.items]));
  const count = (key: string) => items.get(key)?.length ?? 0;
  const running = count("running"),
    background = count("background"),
    idle = count("idle");
  const total = running + background + idle;
  const open = fallback ?? (settings.status === "ready" ? settings.values.open : true);
  const toggle = useCallback(async () => {
    if (settings.status === "loading") return;
    const saved =
      settings.status !== "error" && (await settings.save({ open: !open }, settings.revision));
    setFallback(saved ? undefined : !open);
  }, [open, settings]);
  const state = useMemo(() => ({ expanded: open }), [open]);
  const label = useMemo(
    () => ({
      color: theme.colors.foregroundMuted,
      fontSize: theme.fontSize?.sm ?? 12,
      lineHeight: 16,
    }),
    [theme],
  );
  const hostLabel = useMemo(() => ({ ...label, padding: 8 }), [label]);
  const toggleHost = (serverId: string) => () =>
    setExpanded((ids) =>
      ids.includes(serverId) ? ids.filter((id) => id !== serverId) : [...ids, serverId],
    );
  if (!total || settings.status === "loading") return null;
  return (
    <View testID="fulcra-all-sessions" style={list}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={state}
        aria-expanded={open}
        onPress={toggle}
        disabled={settings.saving}
        style={button}
      >
        <View style={heading}>
          <Text style={label}>All sessions ({total})</Text>
          <Icon name={open ? "ChevronDown" : "ChevronRight"} size={14} color={label.color} />
        </View>
        <Text style={label}>
          {running} running · {background} working in background · {idle} idle
        </Text>
      </Pressable>
      {open &&
        hosts.map(({ serverId, label: name }) => {
          const rows = items.get("host:" + serverId);
          if (!rows) return null;
          const limit = previewSize(count("priority:" + serverId));
          const all = expanded.includes(serverId);
          return (
            <View key={serverId}>
              <Text numberOfLines={1} style={hostLabel}>
                {name}
              </Text>
              {rows.slice(0, all ? rows.length : limit).map((reference) => (
                <SessionRow
                  key={reference.key}
                  reference={reference}
                  colors={theme.colors}
                  active={active.agent?.key === reference.key}
                  open={navigation.openAgent}
                />
              ))}
              {rows.length > limit && (
                <Pressable accessibilityRole="button" style={button} onPress={toggleHost(serverId)}>
                  <Text style={label}>
                    {all ? "Show fewer sessions" : `${rows.length - limit} more`}
                  </Text>
                </Pressable>
              )}
            </View>
          );
        })}
    </View>
  );
}
