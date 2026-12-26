/* oxlint-disable complexity, no-nested-ternary, react/no-array-index-key, react-perf/jsx-no-new-function-as-prop, react-perf/jsx-no-new-object-as-prop -- For you screens, ported as they run in 0.2.48: a rewrite for these rules needs a new check of every screen. Exception for this file only. */
// One card at a time: what to see or hear, the question, the answers, and "Say something" / "Not now".
import { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { TextInput } from "@getpaseo/plugin/client/ui";
import type { PluginTheme as Theme } from "@getpaseo/plugin";
import type { AnswerBody, CardMedia, CardView, Mark } from "../../shared/for-you/card.mjs";
import { asksForWords, CARD_LIMITS, clockTime, NEITHER } from "../../shared/for-you/card.mjs";
import { DictationButton, onKeys } from "./seams.js";
import { MediaView, Stage, useShapes } from "./media.js";
import { PictureView } from "./picture.js";

export interface Size {
  width: number;
  height: number;
}
const TOUCH = 48;

/** Where the parts of a card go. The line at the top uses the same width. */
export function layoutOf(card: CardView | null, size: Size) {
  const short = size.height < 520 && size.width >= 560;
  const pick = card?.kind === "pick";
  const media = Boolean(card?.media?.length || card?.options.some((o) => o.media));
  // A sideways phone and a wide window put the media beside the question; a pick keeps its options in one row there.
  const beside = (short || size.width >= 1100) && !pick && media;
  return {
    short,
    beside,
    media,
    column: pick || beside ? 1040 : 720,
    pad: size.width >= 760 ? 24 : 16,
  };
}

/** A text button with a full-size touch area. */
export function Quiet({
  theme,
  label,
  onPress,
  testID,
  strong,
  disabled,
  align = "center",
}: {
  theme: Theme;
  label: string;
  onPress(): void;
  testID?: string;
  strong?: boolean;
  disabled?: boolean;
  align?: "center" | "flex-start";
}) {
  const c = theme.colors;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={{
        minHeight: TOUCH,
        minWidth: TOUCH,
        paddingHorizontal: strong ? 18 : align === "flex-start" ? 0 : 12,
        borderRadius: 12,
        alignItems: align,
        justifyContent: "center",
        opacity: disabled ? 0.5 : 1,
        backgroundColor: strong ? c.accent : "transparent",
      }}
    >
      <Text
        style={{
          color: strong ? c.accentForeground : c.foreground,
          fontSize: 16,
          fontWeight: "500",
          textAlign: "center",
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function Choice({
  theme,
  label,
  result,
  recommended,
  number,
  chosen,
  testID,
  onPress,
  grow,
}: {
  theme: Theme;
  label: string;
  result?: string;
  recommended?: boolean;
  /** The key on a computer, or null. */
  number: number | null;
  /** It waits for the words. */
  chosen?: boolean;
  testID: string;
  onPress(): void;
  grow?: boolean;
}) {
  const c = theme.colors;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={`${label}${recommended ? ", recommended" : ""}`}
      accessibilityHint={result}
      onPress={onPress}
      style={{
        minHeight: 56,
        flexGrow: grow ? 1 : 0,
        paddingHorizontal: 14,
        paddingVertical: 10,
        gap: 2,
        borderRadius: 14,
        borderWidth: 1,
        justifyContent: "center",
        borderColor: recommended || chosen ? c.accent : c.border,
        backgroundColor: c.surface1,
      }}
    >
      <View
        style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", columnGap: 10 }}
      >
        <Text
          style={{
            color: c.foreground,
            fontSize: 18,
            fontWeight: "500",
            lineHeight: 24,
            flexShrink: 1,
          }}
        >
          {label}
        </Text>
        {(chosen || recommended) && (
          <Text style={{ color: c.accent, fontSize: 14, lineHeight: 24 }}>
            {chosen ? "Say it below" : "Recommended"}
          </Text>
        )}
        {number !== null && (
          <Text
            style={{ color: c.foregroundMuted, fontSize: 14, lineHeight: 24, marginLeft: "auto" }}
          >
            {number}
          </Text>
        )}
      </View>
      {result ? (
        <Text style={{ color: c.foregroundMuted, fontSize: 15, lineHeight: 20 }}>{result}</Text>
      ) : null}
    </Pressable>
  );
}

export function CardScreen({
  card,
  theme,
  size,
  web,
  keys,
  serverId,
  draft,
  onAnswer,
  onLater,
  onUndoKey,
}: {
  card: CardView;
  theme: Theme;
  size: Size;
  web: boolean;
  /** A computer: show the number keys. */
  keys: boolean;
  serverId: string | null;
  /** What was written before, when an answer came back. */
  draft?: AnswerBody;
  onAnswer(answer: AnswerBody): void;
  onLater(): void;
  onUndoKey(): boolean;
}) {
  const c = theme.colors;
  const stage = useMemo(() => new Stage(), []);
  const [words, setWords] = useState(draft?.words ?? "");
  const [marks, setMarks] = useState<Mark[]>(draft?.marks ?? []);
  const [marking, setMarking] = useState<{ mediaUrl: string; atSeconds: number } | null>(null);
  const [note, setNote] = useState("");
  const [chosen, setChosen] = useState<string | null>(null);
  const [writing, setWriting] = useState(Boolean(draft?.words));
  const [picture, setPicture] = useState<CardMedia | null>(null);
  const [allDetail, setAllDetail] = useState(false);

  const optionMedia = card.options.flatMap((o) => (o.media ? [o.media] : []));
  const all = [...(card.media ?? []), ...optionMedia];
  const { ready, tall } = useShapes(all, web);
  const timed = all.some((m) => m.kind === "video" || m.kind === "audio") && web;

  const wide = size.width >= 760;
  const { short, beside, media: hasMedia, column, pad } = layoutOf(card, size);
  const inner = Math.min(size.width, column) - pad * 2;
  const mediaWidth = beside ? Math.floor((inner - 24) * (short ? 0.5 : 0.58)) : inner;
  const several = (card.media?.length ?? 0) > 1;
  // On a sideways phone the player and its controls fit between the top line and the bottom row.
  const most = short
    ? size.height - 190
    : Math.round(size.height * (beside ? 0.52 : wide ? 0.48 : several ? 0.32 : 0.42));
  const mediaHeight = Math.max(
    120,
    Math.min(most, tall ? most : Math.round((mediaWidth * 9) / 16)),
  );
  // Several things to look at share the space, so that the question is not far below them.
  const looks = (card.media ?? []).filter((m) => m.kind === "video" || m.kind === "image");
  const looksColumns =
    looks.length > 1 && (tall || wide || looks.length > 2) && mediaWidth >= 300 ? 2 : 1;
  const lookWidth = Math.floor((mediaWidth - 12 * (looksColumns - 1)) / looksColumns);
  const lookHeight =
    looks.length > 1
      ? Math.max(
          120,
          Math.min(most, Math.round(tall ? (lookWidth * 16) / 9 : (lookWidth * 9) / 16)),
        )
      : mediaHeight;
  const pickColumns = card.kind !== "pick" ? 1 : wide || short ? card.options.length : tall ? 2 : 1;
  const tile = Math.floor((inner - 12 * (pickColumns - 1)) / pickColumns);
  const tileHeight = Math.max(
    96,
    Math.min(
      Math.round(size.height * (short ? 0.34 : wide ? 0.46 : pickColumns === 1 ? 0.24 : 0.4)),
      Math.round(tall ? (tile * 16) / 9 : (tile * 9) / 16),
    ),
  );

  const allMarks = marking ? [...marks, { ...marking, words: note.trim() }] : marks;
  const answer = (choice: string | null, extra: string | null = words) =>
    onAnswer({ choice, words: extra?.trim() || null, marks: allMarks });
  const mark = () => {
    const at = stage.now();
    if (!at) return false;
    stage.pause();
    if (marking) setMarks(allMarks);
    setNote("");
    setWriting(false);
    setMarking({ mediaUrl: at.url, atSeconds: Math.floor(at.seconds) });
    return true;
  };
  const keepMark = () => {
    setMarks(allMarks);
    setMarking(null);
    setNote("");
  };
  /** An answer goes out at once. One that needs words opens the text field first. */
  const choose = (option: CardView["options"][number]) => {
    if (asksForWords(option) && !words.trim() && !allMarks.length) {
      setChosen(option.key);
      setWriting(true);
    } else answer(option.key);
  };
  const keyState = useRef({ mark, choose, onUndoKey });
  keyState.current = { mark, choose, onUndoKey };
  useEffect(
    () =>
      onKeys(web, (key) => {
        const now = keyState.current;
        if (key === "space") return stage.toggle();
        if (key === "m") return card.kind === "review" && timed && now.mark();
        if (key === "u") return now.onUndoKey();
        const option = /^[1-4]$/.test(key) ? card.options[Number(key) - 1] : undefined;
        if (!option) return false;
        now.choose(option);
        return true;
      }),
    [web, card, stage, timed],
  );
  useEffect(() => () => stage.pause(), [stage]);

  const field = {
    minHeight: TOUCH,
    maxHeight: 120,
    flex: 1,
    minWidth: 0,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: c.border,
    backgroundColor: c.surface1,
    color: c.foreground,
    fontSize: 16,
    lineHeight: 22,
  } as const;
  const dictate = (add: (text: string) => void) =>
    typeof DictationButton === "function" && serverId ? (
      <DictationButton serverId={serverId} onText={add} />
    ) : null;
  const joined = (before: string, text: string) =>
    before.trim() ? `${before.trim()} ${text}` : text;

  if (!ready)
    return (
      <View
        testID="for-you-preparing"
        style={{ flex: 1, alignItems: "center", justifyContent: "center" }}
      >
        <Text style={{ color: c.foregroundMuted, fontSize: 16 }}>Opening the next one...</Text>
      </View>
    );
  // With more than one clip, a time alone does not say which one.
  const clip = (url: string) =>
    all.filter((m) => m.kind === "video" || m.kind === "audio").length > 1
      ? all.find((m) => m.url === url)?.label
      : undefined;
  const markButton = card.kind === "review" && timed && (
    <Pressable
      testID="for-you-mark-moment"
      accessibilityRole="button"
      accessibilityLabel="Mark this moment"
      onPress={mark}
      style={{
        minHeight: short ? TOUCH : 52,
        paddingHorizontal: 18,
        borderRadius: 14,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: c.surface2,
      }}
    >
      <Text style={{ color: c.foreground, fontSize: 17, fontWeight: "500" }}>
        Mark this moment{keys ? "  (M)" : ""}
      </Text>
    </Pressable>
  );
  const media = (card.media ?? []).map((m) => (
    <View key={m.url} style={{ width: looks.includes(m) ? lookWidth : "100%" }}>
      <MediaView
        media={m}
        theme={theme}
        stage={stage}
        height={looks.includes(m) ? lookHeight : 140}
        narrow={looks.includes(m) && lookWidth < 240}
        compact={several}
        web={web}
        onPicture={setPicture}
      />
    </View>
  ));
  // The note takes the bottom row while it is written: near the thumb, and never behind another control.
  const markForm = marking && (
    <View testID="for-you-mark-form" style={{ flex: 1, minWidth: 0, gap: 6 }}>
      <Text style={{ color: c.foreground, fontSize: 16 }}>
        What is wrong at {clockTime(marking.atSeconds)}
        {clip(marking.mediaUrl) ? ` in ${clip(marking.mediaUrl)}` : ""}?
      </Text>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <TextInput
          testID="for-you-mark-words"
          accessibilityLabel={`What is wrong at ${clockTime(marking.atSeconds)}`}
          value={note}
          onChangeText={setNote}
          maxLength={CARD_LIMITS.markWords}
          multiline
          autoFocus
          placeholder="Say it in your own words"
          placeholderTextColor={c.foregroundMuted}
          style={field}
        />
        {dictate((text) => setNote((before) => joined(before, text)))}
        <Quiet theme={theme} label="Keep" testID="for-you-mark-keep" onPress={keepMark} />
      </View>
    </View>
  );
  const marksList = (allMarks.length > 0 || (markButton && !short)) && (
    <View style={{ gap: 4 }}>
      {marks.map((m, i) => (
        <View
          key={`${m.mediaUrl}-${m.atSeconds}-${i}`}
          testID="for-you-mark"
          style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: TOUCH }}
        >
          <Text style={{ color: c.accent, fontSize: 16, fontVariant: ["tabular-nums"] }}>
            {clockTime(m.atSeconds)}
          </Text>
          <Text style={{ color: c.foreground, fontSize: 16, lineHeight: 22, flex: 1, minWidth: 0 }}>
            {clip(m.mediaUrl) ? `${clip(m.mediaUrl)}: ` : ""}
            {m.words || "Marked"}
          </Text>
          <Quiet
            theme={theme}
            label="Remove"
            onPress={() => setMarks(marks.filter((_, k) => k !== i))}
          />
        </View>
      ))}
      {!marking && !short && markButton}
    </View>
  );
  const longDetail = (card.detail?.length ?? 0) > 280;
  const text = (
    <View style={{ gap: 8 }}>
      <Text style={{ color: c.foregroundMuted, fontSize: 14, lineHeight: 18 }}>{card.project}</Text>
      <Text
        accessibilityRole="header"
        testID="for-you-question"
        style={{
          color: c.foreground,
          fontSize: short ? 22 : 26,
          lineHeight: short ? 28 : 32,
          fontWeight: "500",
          letterSpacing: -0.3,
        }}
      >
        {card.question}
      </Text>
      {card.returned && (
        <Text
          accessibilityLiveRegion="polite"
          style={{ color: c.statusWarning, fontSize: 15, lineHeight: 21 }}
        >
          Your answer came back. {card.returned}
        </Text>
      )}
      {card.why && (
        <Text style={{ color: c.foregroundMuted, fontSize: 16, lineHeight: 22 }}>{card.why}</Text>
      )}
      {card.detail && (
        <Text style={{ color: c.foreground, fontSize: 16, lineHeight: 23 }}>
          {longDetail && !allDetail ? `${card.detail.slice(0, 260).trimEnd()}…` : card.detail}
        </Text>
      )}
      {longDetail && (
        <Quiet
          theme={theme}
          align="flex-start"
          label={allDetail ? "Show less" : "Read all of it"}
          onPress={() => setAllDetail(!allDetail)}
        />
      )}
    </View>
  );
  const choice = (o: CardView["options"][number], i: number, grow = false) => (
    <Choice
      key={o.key}
      theme={theme}
      testID={`for-you-option-${o.key}`}
      label={o.label}
      result={o.result}
      recommended={o.recommended}
      number={keys ? i + 1 : null}
      grow={grow}
      chosen={chosen === o.key && writing}
      onPress={() => choose(o)}
    />
  );
  const neither = card.kind === "pick" && (
    <Choice
      theme={theme}
      testID="for-you-neither"
      label={card.options.length > 2 ? "None of these" : "Neither"}
      number={null}
      onPress={() => answer(NEITHER)}
    />
  );
  const answers =
    card.kind === "pick" ? (
      <View style={{ gap: 12 }}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
          {card.options.map((o, i) => (
            <View key={o.key} style={{ width: tile, gap: 4 }}>
              {o.media && (
                <MediaView
                  media={o.media}
                  theme={theme}
                  stage={stage}
                  height={tileHeight}
                  narrow={tile < 240}
                  web={web}
                  onPicture={setPicture}
                />
              )}
              {choice(o, i, true)}
            </View>
          ))}
        </View>
        {neither}
      </View>
    ) : (
      <View style={{ gap: 10 }}>{card.options.map((o, i) => choice(o, i))}</View>
    );
  const sendMarks = allMarks.length > 0 && !card.wordsNeedChoice && (
    <Quiet
      theme={theme}
      strong
      testID="for-you-send-marks"
      label={allMarks.length === 1 ? "Send 1 note" : `Send ${allMarks.length} notes`}
      onPress={() => answer(null)}
    />
  );
  const skipped = (
    <Text style={{ color: c.foregroundMuted, fontSize: 14, lineHeight: 20 }}>
      If you skip this: {card.ifSkipped}
    </Text>
  );
  const body = { width: "100%", maxWidth: column, alignSelf: "center" } as const;
  return (
    <View testID="for-you-card" style={{ flex: 1 }}>
      {picture ? (
        <PictureView
          media={picture}
          theme={theme}
          web={web}
          size={size}
          onBack={() => setPicture(null)}
        />
      ) : (
        <ScrollView
          testID="for-you-scroll"
          keyboardShouldPersistTaps="handled"
          style={{ flex: 1 }}
          contentContainerStyle={{
            ...body,
            paddingHorizontal: pad,
            paddingBottom: 16,
            gap: 18,
            flexGrow: 1,
            // On a phone a card with only words sits low, where one thumb reaches the answers.
            justifyContent: wide || short || hasMedia ? "flex-start" : "flex-end",
          }}
        >
          {beside ? (
            <View style={{ flexDirection: "row", gap: 24 }}>
              <View style={{ width: mediaWidth, gap: 8 }}>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>{media}</View>
                {marksList}
                {sendMarks}
              </View>
              <View style={{ flex: 1, minWidth: 0, gap: 14 }}>
                {text}
                {answers}
                {skipped}
              </View>
            </View>
          ) : (
            <>
              {media.length > 0 && (
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>{media}</View>
              )}
              {marksList}
              {sendMarks}
              {text}
              {answers}
              {skipped}
            </>
          )}
        </ScrollView>
      )}
      <View
        style={{
          ...body,
          paddingHorizontal: pad,
          paddingVertical: 8,
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
          minHeight: 64,
        }}
      >
        {markForm ? (
          markForm
        ) : writing ? (
          <>
            <TextInput
              testID="for-you-words"
              accessibilityLabel="Say something"
              value={words}
              onChangeText={setWords}
              maxLength={card.wordsMax ?? CARD_LIMITS.words}
              multiline
              autoFocus
              placeholder={
                chosen
                  ? "Say it in your own words"
                  : card.wordsNeedChoice
                    ? "Write, then choose an answer"
                    : "Say something"
              }
              placeholderTextColor={c.foregroundMuted}
              style={chosen && !short ? { ...field, minHeight: 116, maxHeight: 240 } : field}
            />
            {dictate((t) => setWords((before) => joined(before, t)))}
            {words.trim() && (chosen || !card.wordsNeedChoice) ? (
              <Quiet
                theme={theme}
                strong
                testID="for-you-send"
                label="Send"
                onPress={() => answer(chosen)}
              />
            ) : (
              <Quiet
                theme={theme}
                label="Close"
                onPress={() => {
                  setWriting(false);
                  setChosen(null);
                }}
              />
            )}
          </>
        ) : (
          <>
            {short && markButton}
            <Pressable
              testID="for-you-say"
              accessibilityRole="button"
              accessibilityLabel="Say something"
              onPress={() => setWriting(true)}
              style={{ ...field, justifyContent: "center" }}
            >
              <Text numberOfLines={1} style={{ color: c.foregroundMuted, fontSize: 16 }}>
                {words.trim() || "Say something"}
              </Text>
            </Pressable>
            <Quiet theme={theme} testID="for-you-later" label="Not now" onPress={onLater} />
          </>
        )}
      </View>
    </View>
  );
}
