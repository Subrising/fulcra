import { useCallback, useMemo } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import type { PluginScreenProps } from "@getpaseo/plugin/client";
import { isDisabledInboxScreen } from "../shared/for-you/enabled.js";
import { centreRpc } from "../shared/centre.js";
import { useContract } from "./use-contract.js";
import { useQuery } from "./read-on-open.js";

const statusText = {
  ok: "Ready",
  limited: "At limit",
  disabled: "Disabled",
  revoked: "Not usable: token revoked, add its token again",
  "auth-expired": "Sign-in expired",
  "signing-in": "Signing in",
};

export function Centre(props: PluginScreenProps) {
  const read = useContract(centreRpc);
  const query = useQuery({ queryKey: ["fulcra-centre", props.host.id], queryFn: () => read({}) });
  const c = props.theme.colors;
  const styles = useMemo(
    () =>
      ({
        content: { padding: 18 },
        column: { width: "100%", maxWidth: 780, alignSelf: "center", gap: 8 },
        title: { fontWeight: "600", fontSize: 26, color: c.foreground },
        actions: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between" },
        link: { color: c.accent, fontSize: 17 },
        label: { fontSize: 16, color: c.foreground },
        group: { gap: 8 },
        heading: { fontWeight: "600" as const, color: c.foreground, fontSize: 19, marginTop: 12 },
        muted: { color: c.foregroundMuted, lineHeight: 21 },
        row: { backgroundColor: c.surface1, borderRadius: 12, gap: 4, padding: 14, minHeight: 52 },
        button: { minHeight: 48, minWidth: 80, justifyContent: "center" as const },
      }) as const,
    [c],
  );
  const openQuestions = useCallback(() => props.openScreen({ screenId: "for-you" }), [props]);
  const refresh = useCallback(() => void query.refetch(), [query]);
  const openChat = (agentId: string) => () => props.navigation?.openAgent({ agentId });
  const data = query.data;
  const sessions = data?.sessions ?? [];
  const names = new Map(sessions.map((s) => [s.id, s.title]));
  const { heading, muted, row, button } = styles;
  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.column}>
        <Text style={styles.title}>Command Centre</Text>
        <View style={styles.actions}>
          {isDisabledInboxScreen("for-you") ? null : (
            <Pressable accessibilityRole="button" style={button} onPress={openQuestions}>
              <Text style={styles.link}>For you</Text>
            </Pressable>
          )}
          <Pressable
            accessibilityRole="button"
            style={button}
            disabled={query.isFetching}
            onPress={refresh}
          >
            <Text style={styles.link}>{query.isFetching ? "Loading…" : "Refresh"}</Text>
          </Pressable>
        </View>
        {query.isError ? <Text style={muted}>Could not refresh this host.</Text> : null}
        {data ? (
          <>
            <Text style={heading}>Accounts</Text>
            {!data.accounts?.length ? (
              <Text style={muted}>
                {data.accounts ? "No pool accounts." : "Could not read accounts."}
              </Text>
            ) : null}
            {data.accounts?.map((account) => (
              <View key={account.slot} style={row}>
                <Text style={styles.label}>
                  {account.provider === "claude" ? "Claude" : "Codex"} · {account.slot} ·{" "}
                  {account.planRefused
                    ? "Not usable: its plan ended or a payment is due"
                    : statusText[account.status]}
                </Text>
                <Text style={muted}>
                  {account.sessions} {account.sessions === 1 ? "session" : "sessions"} ·{" "}
                  {account.weekly === null
                    ? "Weekly use unavailable"
                    : Math.round(account.weekly) + "% used this week"}
                </Text>
              </View>
            ))}
            {[true, false].map((lead) => {
              const group = sessions.filter((s) => s.lead === lead);
              return (
                <View key={String(lead)} style={styles.group}>
                  <Text style={heading}>
                    {lead ? "Team leads" : "Other sessions"} · {group.length}
                  </Text>
                  {group.map((s) => {
                    const parent = s.reportsTo && names.get(s.reportsTo);
                    return (
                      <Pressable
                        key={s.id}
                        style={row}
                        accessibilityRole="button"
                        onPress={openChat(s.id)}
                      >
                        <Text style={styles.label}>{s.title}</Text>
                        <Text style={muted}>
                          {s.main ? "Main · " : ""}
                          {s.status}
                          {parent ? " · Reports to " + parent : ""}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              );
            })}
          </>
        ) : null}
      </View>
    </ScrollView>
  );
}
