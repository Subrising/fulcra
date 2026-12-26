/* oxlint-disable no-nested-ternary, react-perf/jsx-no-new-function-as-prop, react-perf/jsx-no-new-object-as-prop -- For you screens, ported as they run in 0.2.48: a rewrite for these rules needs a new check of every screen. Exception for this file only. */
// After the last card: what finished, newest first, and one search field over results and sessions.
import { createElement, useMemo, useState } from "react";
import { Image, Pressable, ScrollView, Text, View } from "react-native";
import { TextInput } from "@getpaseo/plugin/client/ui";
import { openExternalUrl } from "@getpaseo/plugin/client";
import type { PluginTheme as Theme } from "@getpaseo/plugin";
import type { FinishedItem } from "../../shared/for-you/rpc.js";
import { Quiet, type Size } from "./card-view.js";
import { dayName, findIn } from "./finished-model.mjs";

function Thumbnail({ item, theme, web }: { item: FinishedItem; theme: Theme; web: boolean }) {
  const c = theme.colors,
    m = item.media;
  const [broken, setBroken] = useState(false);
  const fill = { width: 88, height: 56 } as const;
  return (
    <View
      style={{
        ...fill,
        borderRadius: 10,
        overflow: "hidden",
        backgroundColor: c.surface2,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {m?.kind === "image" && !broken ? (
        <Image
          source={{ uri: m.url }}
          resizeMode="cover"
          onError={() => setBroken(true)}
          style={fill}
        />
      ) : m?.kind === "video" && web && !broken ? (
        createElement("video", {
          src: `${m.url}#t=1`,
          preload: "metadata",
          muted: true,
          playsInline: true,
          "aria-hidden": true,
          onError: () => setBroken(true),
          style: { ...fill, objectFit: "cover" },
        } as never)
      ) : (
        <Text style={{ color: c.foregroundMuted, fontSize: 14 }}>
          {m?.kind === "audio" ? "Sound" : item.kind === "session" ? "Chat" : "Done"}
        </Text>
      )}
    </View>
  );
}

export function Finished({
  items,
  state,
  gap,
  theme,
  size,
  web,
  heading,
  notes,
  back,
  small,
  onRetry,
  openAgent,
}: {
  items: readonly FinishedItem[];
  state: "loading" | "failed" | "ready";
  gap: string | null;
  theme: Theme;
  size: Size;
  web: boolean;
  heading: string;
  notes: string[];
  back: { label: string; onPress(): void } | null;
  /** The questions that can wait. A quiet button; nothing else points to them. */
  small: { label: string; onPress(): void } | null;
  onRetry(): void;
  openAgent?: (agentId: string) => void;
}) {
  const c = theme.colors,
    pad = size.width >= 760 ? 24 : 16;
  const [query, setQuery] = useState("");
  const shown = useMemo(() => findIn(items, query).slice(0, 60), [items, query]);
  let day = "";
  return (
    <ScrollView
      testID="for-you-finished"
      keyboardShouldPersistTaps="handled"
      style={{ flex: 1 }}
      contentContainerStyle={{
        width: "100%",
        maxWidth: 720,
        alignSelf: "center",
        paddingHorizontal: pad,
        paddingBottom: 32,
        gap: 12,
      }}
    >
      <Text
        accessibilityRole="header"
        style={{
          color: c.foreground,
          fontSize: 28,
          lineHeight: 34,
          fontWeight: "500",
          letterSpacing: -0.3,
        }}
      >
        {heading}
      </Text>
      {notes.map((note) => (
        <Text key={note} style={{ color: c.foregroundMuted, fontSize: 16, lineHeight: 22 }}>
          {note}
        </Text>
      ))}
      {back && (
        <Quiet
          theme={theme}
          align="flex-start"
          label={back.label}
          onPress={back.onPress}
          testID="for-you-back"
        />
      )}
      {small && (
        <Quiet
          theme={theme}
          align="flex-start"
          label={small.label}
          onPress={small.onPress}
          testID="for-you-small"
        />
      )}
      <TextInput
        testID="for-you-search"
        accessibilityLabel="Where is"
        value={query}
        onChangeText={setQuery}
        placeholder="Where is…"
        placeholderTextColor={c.foregroundMuted}
        style={{
          minHeight: 52,
          marginTop: 12,
          paddingHorizontal: 16,
          borderRadius: 14,
          borderWidth: 1,
          borderColor: c.border,
          backgroundColor: c.surface1,
          color: c.foreground,
          fontSize: 17,
        }}
      />
      <Text
        accessibilityRole="header"
        style={{ color: c.foreground, fontSize: 20, fontWeight: "500", marginTop: 8 }}
      >
        {query.trim() ? "Found" : "Finished"}
      </Text>
      {state === "loading" && (
        <Text style={{ color: c.foregroundMuted, fontSize: 16 }}>Loading what finished...</Text>
      )}
      {state === "failed" && (
        <View style={{ alignItems: "flex-start" }}>
          <Text style={{ color: c.foregroundMuted, fontSize: 16, lineHeight: 22 }}>
            The finished list needs a connection to the host.
          </Text>
          <Quiet theme={theme} align="flex-start" label="Try again" onPress={onRetry} />
        </View>
      )}
      {state === "ready" && !shown.length && (
        <Text style={{ color: c.foregroundMuted, fontSize: 16, lineHeight: 22 }}>
          {query.trim() ? "Nothing has those words. Try one word." : "Nothing finished yet."}
        </Text>
      )}
      {gap && <Text style={{ color: c.foregroundMuted, fontSize: 14 }}>{gap}</Text>}
      {shown.map((item) => {
        const name = dayName(item.at);
        const first = name !== day;
        day = name;
        const open =
          item.agentId && openAgent
            ? () => openAgent(item.agentId!)
            : item.media
              ? () => void openExternalUrl(item.media!.url).catch(() => {})
              : undefined;
        return (
          <View key={item.id} style={{ gap: 8 }}>
            {first && (
              <Text style={{ color: c.foregroundMuted, fontSize: 14, marginTop: 8 }}>{name}</Text>
            )}
            <Pressable
              testID="for-you-result"
              accessibilityRole={open ? "button" : undefined}
              accessibilityLabel={open ? `Open ${item.title}` : item.title}
              disabled={!open}
              onPress={open}
              style={{ flexDirection: "row", alignItems: "center", gap: 14, minHeight: 64 }}
            >
              <Thumbnail item={item} theme={theme} web={web} />
              <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                <Text style={{ color: c.foreground, fontSize: 16, lineHeight: 22 }}>
                  {item.title}
                </Text>
                {item.project && (
                  <Text style={{ color: c.foregroundMuted, fontSize: 14 }}>{item.project}</Text>
                )}
              </View>
            </Pressable>
          </View>
        );
      })}
    </ScrollView>
  );
}
