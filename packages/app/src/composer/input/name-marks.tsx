import { useTranslation } from "react-i18next";
import { useCallback } from "react";
import { PressHighlight } from "@/components/ui/press-highlight";
import { ScrollView, Text } from "react-native";
import { StyleSheet } from "react-native-unistyles";
import type { DictationFinishResult } from "@/dictation/dictation-stream-sender";

export type NameEdit = NonNullable<DictationFinishResult["nameEdits"]>[number];
export interface MarkedDraft {
  text: string;
  edits: NameEdit[];
}

export function applyNameEdits(text: string, edits: NameEdit[]): MarkedDraft {
  let offset = 0;
  let nextStart = 0;
  const applied: NameEdit[] = [];
  for (const edit of edits) {
    const start = edit.start + offset;
    if (
      !Number.isInteger(start) ||
      edit.start < nextStart ||
      !edit.name ||
      !edit.original ||
      !text.startsWith(edit.original, start)
    )
      continue;
    text = text.slice(0, start) + edit.name + text.slice(start + edit.original.length);
    applied.push({ ...edit, start });
    nextStart = edit.start + edit.original.length;
    offset += edit.name.length - edit.original.length;
  }
  return { text, edits: applied };
}

export function undoName(draft: MarkedDraft, edit: NameEdit): MarkedDraft {
  const { start, name, original } = edit;
  const text = draft.text.slice(0, start) + original + draft.text.slice(start + name.length);
  return {
    text,
    edits: draft.edits
      .filter((item) => item !== edit)
      .map((item) =>
        item.start > start
          ? {
              name: item.name,
              original: item.original,
              start: item.start + original.length - name.length,
            }
          : item,
      ),
  };
}

export function NameMarks({
  draft,
  onUndo,
}: {
  draft: MarkedDraft | null;
  onUndo: (next: MarkedDraft, edit: NameEdit) => void;
}) {
  if (!draft) return null;
  return (
    <ScrollView
      horizontal
      style={styles.row}
      keyboardShouldPersistTaps="always"
      showsHorizontalScrollIndicator={false}
    >
      {draft.edits.map((edit) => (
        <NameMark key={edit.start} draft={draft} edit={edit} onUndo={onUndo} />
      ))}
    </ScrollView>
  );
}

function NameMark({
  draft,
  edit,
  onUndo,
}: {
  draft: MarkedDraft;
  edit: NameEdit;
  onUndo: (next: MarkedDraft, edit: NameEdit) => void;
}) {
  const { t } = useTranslation();
  const restore = useCallback(() => onUndo(undoName(draft, edit), edit), [draft, edit, onUndo]);
  return (
    <PressHighlight
      accessibilityRole="button"
      accessibilityLabel={t("message.dictation.restoreName", {
        original: edit.original,
        name: edit.name,
      })}
      style={styles.button}
      onPress={restore}
    >
      <Text style={styles.text}>↶ {edit.name}</Text>
    </PressHighlight>
  );
}

const styles = StyleSheet.create((theme) => ({
  row: { flexGrow: 0, flexShrink: 0 },
  button: {
    minWidth: 48,
    minHeight: 48,
    justifyContent: "center",
    paddingHorizontal: theme.spacing[8],
  },
  text: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.foregroundMuted,
    textDecorationLine: "underline",
  },
}));
