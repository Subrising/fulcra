import {
  useHosts,
  usePaseo,
  type AgentRef,
  type PluginSidebarViewProps,
} from "@getpaseo/plugin/client";
import { useMemo, useCallback, useState, type ComponentProps } from "react";
import { KeyboardAvoidingView, Pressable, Text, TextInput, View } from "react-native";
import { createWorkSender } from "./send-work.js";

const action = {
  minWidth: 48,
  minHeight: 48,
  alignItems: "center",
  justifyContent: "center",
} as const;
const horizontal = { flexDirection: "row" } as const;
const box = { paddingHorizontal: 12 };
const actions = { ...horizontal, justifyContent: "flex-end", gap: 12 } as const;
interface Props {
  target: AgentRef;
  title: string;
  view: PluginSidebarViewProps;
}

export function WorkRow({
  target,
  accessibilityLabel: title,
  view,
  ...button
}: Omit<Props, "title"> & ComponentProps<typeof Pressable> & { accessibilityLabel: string }) {
  const [open, setOpen] = useState(false);
  const show = useCallback(() => setOpen(true), []);
  const close = useCallback(() => setOpen(false), []);
  const plus = useMemo(
    () => ({ color: view.theme.colors.foreground, fontSize: 22 }),
    [view.theme.colors.foreground],
  );
  const online = useHosts().some(
    (host) => host.serverId === target.hostId && host.status === "online",
  );
  return (
    <>
      <View style={horizontal}>
        <Pressable accessibilityLabel={title} {...button} />
        {online && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`New work for ${title}`}
            style={action}
            onPress={show}
          >
            <Text style={plus}>+</Text>
          </Pressable>
        )}
      </View>
      {open && <WorkBox target={target} title={title} view={view} online={online} close={close} />}
    </>
  );
}

function WorkBox({
  target,
  title,
  view,
  online,
  close,
}: Props & { online: boolean; close(): void }) {
  const paseo = usePaseo();
  const [submit] = useState(createWorkSender);
  const [text, setText] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "failed">("idle");
  const busy = state === "sending";
  const disabled = busy || !online || !text.trim();
  const colors = view.theme.colors;
  const styles = useMemo(
    () => ({
      muted: { color: colors.foregroundMuted, fontSize: 13 },
      send: { fontSize: 15, color: disabled ? colors.foregroundMuted : colors.accent },
      input: {
        height: 64,
        padding: 8,
        borderRadius: 10,
        backgroundColor: colors.surface2,
        color: colors.foreground,
        fontSize: 15,
      },
    }),
    [colors, disabled],
  );
  const send = useCallback(async () => {
    if (disabled) return;
    setState("sending");
    try {
      if (!(await submit(paseo, target, text, online))) return;
    } catch {
      setState("failed");
      return;
    }
    close();
    view.navigation.openAgent(target);
  }, [disabled, submit, paseo, target, text, online, close, view.navigation]);
  return (
    <KeyboardAvoidingView behavior="padding" style={box}>
      <TextInput
        autoFocus
        multiline
        editable={!busy}
        value={text}
        onChangeText={setText}
        accessibilityLabel={`New work for ${title}`}
        placeholder="What should it work on?"
        placeholderTextColor={colors.foregroundMuted}
        style={styles.input}
      />
      {!online && <Text style={styles.muted}>This computer is offline.</Text>}
      {state === "failed" && (
        <Text style={styles.muted}>Not confirmed. Look in the chat before you send again.</Text>
      )}
      <View style={actions}>
        <Pressable accessibilityRole="button" style={action} disabled={busy} onPress={close}>
          <Text style={styles.muted}>Cancel</Text>
        </Pressable>
        <Pressable accessibilityRole="button" style={action} disabled={disabled} onPress={send}>
          <Text style={styles.send}>{busy ? "Sending…" : "Send"}</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}
