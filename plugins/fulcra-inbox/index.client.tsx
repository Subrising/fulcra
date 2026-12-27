import { isDisabledInboxScreen } from "./shared/for-you/enabled.js";
import { useCallback, useMemo, useState } from "react";
import { Centre } from "./client/centre.js";
import { Pressable, ScrollView, Text, View } from "react-native";
import type {
  PluginClientContext,
  PluginScreenProps,
  PluginSidebarItemProps,
} from "@getpaseo/plugin/client";
import { SidebarRow } from "@getpaseo/plugin/client/ui";
import { ForYouSurface } from "./client/for-you/index.js";
import { useContract } from "./client/use-contract.js";
import { useQuery } from "./client/read-on-open.js";
import { forYouFinishedRpc, forYouListRpc } from "./shared/for-you/rpc.js";

function Home(props: PluginScreenProps) {
  const list = useContract(forYouListRpc);
  const finished = useContract(forYouFinishedRpc);
  const query = useQuery({
    queryKey: ["fulcra-home", props.host.id],
    queryFn: async () => {
      const inbox = await list({});
      const recent = await finished({});
      return { inbox, recent };
    },
  });
  const c = props.theme.colors;
  const styles = useMemo(
    () =>
      ({
        content: { padding: 20, gap: 16 },
        title: { fontSize: 26, fontWeight: "600", color: c.foreground },
        text: { color: c.foreground },
        button: { minHeight: 48, justifyContent: "center" },
        link: { fontSize: 18, color: c.accent },
        muted: { color: c.foregroundMuted },
      }) as const,
    [c],
  );
  const openInbox = useCallback(() => props.openScreen({ screenId: "inbox" }), [props]);
  const openAgent = (agentId: string) => () => props.navigation?.openAgent({ agentId });
  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.title}>Home</Text>
      {query.isError ? <Text style={styles.text}>Could not read this host.</Text> : null}
      <Pressable accessibilityRole="button" style={styles.button} onPress={openInbox}>
        <Text style={styles.link}>Inbox · {query.data?.inbox.cards.length ?? "…"}</Text>
      </Pressable>
      <Text style={styles.muted}>Finished</Text>
      {query.data?.recent.items.map((item) =>
        item.agentId ? (
          <Pressable
            key={item.id}
            accessibilityRole="button"
            style={styles.button}
            onPress={openAgent(item.agentId)}
          >
            <Text style={styles.text}>{item.title}</Text>
          </Pressable>
        ) : (
          <Text key={item.id} style={styles.text}>
            {item.title}
          </Text>
        ),
      )}
    </ScrollView>
  );
}

function Inbox(props: PluginScreenProps) {
  const [reading, setReading] = useState(false);
  const list = useContract(forYouListRpc);
  const query = useQuery({ queryKey: ["for-you", props.host.id], queryFn: () => list({}) });
  const c = props.theme.colors;
  const styles = useMemo(
    () =>
      ({
        content: { padding: 20, gap: 16 },
        title: { fontSize: 26, fontWeight: "600", color: c.foreground },
        muted: { color: c.foregroundMuted },
        question: { color: c.foreground, fontSize: 17 },
        button: { minHeight: 48, justifyContent: "center" },
        link: { color: c.accent },
      }) as const,
    [c],
  );
  const review = useCallback(() => setReading(true), []);
  const count = query.data ? query.data.cards.length + " open questions" : "Loading…";
  if (reading) return <ForYouSurface {...props} />;
  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.title}>Inbox</Text>
      <Text style={styles.muted}>{query.isError ? "Could not read the inbox." : count}</Text>
      {query.data?.cards.map((card) => (
        <View key={card.id}>
          <Text style={styles.muted}>{card.project}</Text>
          <Text style={styles.question}>{card.question}</Text>
        </View>
      ))}
      <Pressable accessibilityRole="button" onPress={review} style={styles.button}>
        <Text style={styles.link}>Review questions and answers</Text>
      </Pressable>
    </ScrollView>
  );
}

export default function contribute(client: PluginClientContext) {
  for (const [id, title, Component, icon] of [
    ["for-you", "For you", ForYouSurface, "Star"],
    ["home", "Home", Home, "House"],
    ["inbox", "Inbox", Inbox, "Inbox"],
    ["command-centre", "Command Centre", Centre, "Users"],
  ] as const) {
    if (isDisabledInboxScreen(id)) continue;
    client.addScreen({ id, title, Component });
    client.addSidebarHeaderItem({
      id,
      title,
      Component: ({ currentScreen, openScreen }: PluginSidebarItemProps) => {
        const open = useCallback(() => openScreen({ screenId: id }), [openScreen]);
        return <SidebarRow icon={icon} active={currentScreen?.screenId === id} onPress={open} />;
      },
    });
  }
  return () => {};
}
