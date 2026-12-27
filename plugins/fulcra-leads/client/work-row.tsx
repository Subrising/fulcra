import {
  useHosts,
  usePaseo,
  type AgentRef,
  type PluginSidebarViewProps,
} from "@getpaseo/plugin/client";
import { Icon } from "@getpaseo/plugin/client/ui";
import { changeDraft, type WorkDraft } from "./work-drafts.js";
import { useMemo, useCallback, type ComponentProps } from "react";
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
  draft?: WorkDraft;
  view: PluginSidebarViewProps;
}

export function WorkRow({
  target,
  accessibilityLabel: title,
  view,
  draft,
  ...button
}: Props & ComponentProps<typeof Pressable> & { accessibilityLabel: string }) {
  const show = useCallback(() => {
    if (!draft)
      changeDraft(target.key, {
        target,
        title,
        text: "",
        state: "idle",
        submit: createWorkSender(),
      });
  }, [draft, target, title]);
  const close = useCallback(() => changeDraft(target.key, null), [target.key]);
  const online = useHosts().some(
    (host) => !button.disabled && host.serverId === target.hostId && host.status === "online",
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
            <Icon name="Plus" size={18} color={view.theme.colors.foreground} />
          </Pressable>
        )}
      </View>
      {draft && <WorkBox draft={draft} view={view} online={online} close={close} />}
    </>
  );
}

function WorkBox({
  draft,
  view,
  online,
  close,
}: {
  draft: WorkDraft;
  view: PluginSidebarViewProps;
  online: boolean;
  close(): void;
}) {
  const paseo = usePaseo();
  const { target, title, state, text, submit } = draft;
  const setText = useCallback(
    (value: string) => changeDraft(target.key, { ...draft, text: value }),
    [draft, target.key],
  );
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
    changeDraft(target.key, { ...draft, state: "sending" });
    try {
      if (!(await submit(paseo, target, text, online))) return;
    } catch {
      changeDraft(target.key, { ...draft, state: "failed" });
      return;
    }
    close();
    view.navigation.openAgent(target);
  }, [draft, disabled, submit, paseo, target, text, online, close, view.navigation]);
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
