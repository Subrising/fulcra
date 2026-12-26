import { useCallback, useMemo, useState } from "react";
import { PressHighlight } from "@/components/ui/press-highlight";
import { ScrollView, Text, View } from "react-native";
import { StyleSheet } from "react-native-unistyles";
import { getIncomingAgentMessage, type StreamItem } from "@/types/stream";

const sections = ["Outputs", "Reports", "Resources"] as const;
type Section = (typeof sections)[number];
interface Entry {
  id: string;
  text: string;
  path?: string;
}

// Only workspace files are actionable. Never open paths supplied in a message body.
function workspacePath(raw: string, root: string) {
  const prefix = root.replaceAll("\\", "/").replace(/\/+$/, "") + "/";
  let path = raw.replaceAll("\\", "/");
  if (!root || Array.from(raw).some((char) => char.charCodeAt(0) < 32)) return;
  if (path.startsWith(prefix)) path = path.slice(prefix.length);
  path = path.replace(/^\.\//, "");
  if (
    /^[/~]|:/.test(path) ||
    path.split("/").some((part) => !part || part === ".." || part === ".")
  )
    return;
  return path;
}

export function chatContext(items: readonly StreamItem[], root: string, section: Section) {
  const entries: Entry[] = [];
  const seen = new Set<string>();
  for (let i = items.length - 1; i >= 0 && entries.length < 50; i--) {
    const item = items[i]!;
    if (section === "Reports") {
      const message = getIncomingAgentMessage(item);
      const text = message?.text ?? (item.kind === "assistant_message" ? item.text : "");
      if (text.trim()) entries.push({ id: item.id, text });
      continue;
    }
    if (item.kind !== "tool_call" || item.payload.source !== "agent") continue;
    const { detail, status, error } = item.payload.data;
    if (status !== "completed" || error) continue;
    if (detail.type !== "read" && detail.type !== "write" && detail.type !== "edit") continue;
    if ((detail.type === "read") !== (section === "Resources")) continue;
    const path = workspacePath(detail.filePath, root);
    if (!path || seen.has(path)) continue;
    seen.add(path);
    entries.push({ id: item.id, text: path, path });
  }
  return entries;
}

function ContextTab({
  name,
  selected,
  select,
}: {
  name: Section;
  selected: boolean;
  select: (name: Section) => void;
}) {
  const state = useMemo(() => ({ selected }), [selected]);
  const choose = useCallback(() => select(name), [select, name]);
  return (
    <PressHighlight
      accessibilityRole="tab"
      accessibilityState={state}
      onPress={choose}
      style={styles.tab}
    >
      <Text style={selected ? styles.active : styles.muted}>{name}</Text>
    </PressHighlight>
  );
}

function EntryRow({ entry, onOpen }: { entry: Entry; onOpen: (path: string) => void }) {
  const open = useCallback(() => {
    if (entry.path) onOpen(entry.path);
  }, [entry.path, onOpen]);
  return entry.path ? (
    <PressHighlight accessibilityRole="button" onPress={open} style={styles.row}>
      <Text style={styles.active}>{entry.text}</Text>
    </PressHighlight>
  ) : (
    <View style={styles.row}>
      <Text selectable style={styles.body}>
        {entry.text}
      </Text>
    </View>
  );
}

export function ChatContext({
  items,
  root,
  onOpen,
}: {
  items: readonly StreamItem[];
  root: string;
  onOpen: (path: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [section, select] = useState<Section>("Outputs");
  const state = useMemo(() => ({ expanded: open }), [open]);
  const toggle = useCallback(() => setOpen((value) => !value), []);
  const entries = useMemo(
    () => (open ? chatContext(items, root, section) : []),
    [items, root, open, section],
  );
  return (
    <View style={styles.panel} testID="chat-context">
      <PressHighlight
        accessibilityRole="button"
        accessibilityState={state}
        style={styles.toggle}
        onPress={toggle}
      >
        <Text style={styles.body}>Context</Text>
        <Text style={styles.muted}>{open ? "Hide" : "Show"}</Text>
      </PressHighlight>
      {open && (
        <ScrollView key={section} style={styles.scroll}>
          <View style={styles.tabs}>
            {sections.map((name) => (
              <ContextTab key={name} name={name} selected={name === section} select={select} />
            ))}
          </View>
          <Text style={styles.note}>Latest {section.toLowerCase()} in the loaded chat</Text>
          {entries.length ? (
            entries.map((entry) => <EntryRow key={entry.id} entry={entry} onOpen={onOpen} />)
          ) : (
            <Text style={styles.note}>No {section.toLowerCase()} here.</Text>
          )}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  panel: {
    maxHeight: "60%",
    backgroundColor: theme.colors.surface1,
    borderBottomWidth: 1,
    borderColor: theme.colors.border,
  },
  toggle: {
    flexDirection: "row",
    minHeight: 48,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "space-between",
  },
  tabs: { flexDirection: "row", flexWrap: "wrap" },
  tab: {
    flexGrow: 1,
    minWidth: 48,
    minHeight: 48,
    paddingHorizontal: 10,
    justifyContent: "center",
    alignItems: "center",
  },
  scroll: { flexShrink: 1 },
  body: { color: theme.colors.foreground, fontSize: theme.fontSize.base },
  active: { color: theme.colors.accent, fontWeight: "600" },
  muted: { color: theme.colors.foregroundMuted },
  note: { color: theme.colors.foregroundMuted, paddingHorizontal: 16, paddingVertical: 6 },
  row: {
    minHeight: 48,
    paddingVertical: 8,
    paddingHorizontal: 16,
    justifyContent: "center",
    borderTopWidth: 1,
    borderColor: theme.colors.border,
  },
}));
