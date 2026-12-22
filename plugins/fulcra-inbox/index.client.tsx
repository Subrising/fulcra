import { useState } from "react";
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
  return (
    <ScrollView contentContainerStyle={{ padding: 20, gap: 16 }}>
      <Text style={{ fontSize: 26, fontWeight: "600", color: c.foreground }}>Home</Text>
      {query.isError ? (
        <Text style={{ color: c.foreground }}>Could not read this host.</Text>
      ) : null}
      <Pressable
        accessibilityRole="button"
        style={{ minHeight: 48, justifyContent: "center" }}
        onPress={() => props.openScreen({ screenId: "inbox" })}
      >
        <Text style={{ fontSize: 18, color: c.accent }}>
          Inbox · {query.data?.inbox.cards.length ?? "…"}
        </Text>
      </Pressable>
      <Text style={{ color: c.foregroundMuted }}>Finished</Text>
      {query.data?.recent.items.map((item) =>
        item.agentId ? (
          <Pressable
            key={item.id}
            accessibilityRole="button"
            style={{ minHeight: 48, justifyContent: "center" }}
            onPress={() => props.navigation?.openAgent({ agentId: item.agentId! })}
          >
            <Text style={{ color: c.foreground }}>{item.title}</Text>
          </Pressable>
        ) : (
          <Text key={item.id} style={{ color: c.foreground }}>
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
  if (reading) return <ForYouSurface {...props} />;
  return (
    <ScrollView contentContainerStyle={{ padding: 20, gap: 16 }}>
      <Text style={{ fontSize: 26, fontWeight: "600", color: c.foreground }}>Inbox</Text>
      <Text style={{ color: c.foregroundMuted }}>
        {query.isError
          ? "Could not read the inbox."
          : query.data
            ? query.data.cards.length + " open questions"
            : "Loading…"}
      </Text>
      {query.data?.cards.map((card) => (
        <View key={card.id}>
          <Text style={{ color: c.foregroundMuted }}>{card.project}</Text>
          <Text style={{ color: c.foreground, fontSize: 17 }}>{card.question}</Text>
        </View>
      ))}
      <Pressable
        accessibilityRole="button"
        onPress={() => setReading(true)}
        style={{ minHeight: 48, justifyContent: "center" }}
      >
        <Text style={{ color: c.accent }}>Review questions and answers</Text>
      </Pressable>
    </ScrollView>
  );
}

export default function contribute(client: PluginClientContext) {
  for (const [id, title, Component, icon] of [
    ["for-you", "For you", ForYouSurface, "Star"],
    ["home", "Home", Home, "House"],
    ["inbox", "Inbox", Inbox, "Inbox"],
  ] as const) {
    client.addScreen({ id, title, Component });
    client.addSidebarHeaderItem({
      id,
      title,
      Component: ({ currentScreen, openScreen }: PluginSidebarItemProps) => (
        <SidebarRow
          icon={icon}
          active={currentScreen?.screenId === id}
          onPress={() => openScreen({ screenId: id })}
        />
      ),
    });
  }
  return () => {};
}
