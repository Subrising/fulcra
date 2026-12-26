/* oxlint-disable complexity, no-nested-ternary, react-perf/jsx-no-new-array-as-prop, react-perf/jsx-no-new-function-as-prop, react-perf/jsx-no-new-object-as-prop, oxc/no-map-spread, promise/always-return -- For you screens, ported as they run in 0.2.48: a rewrite for these rules needs a new check of every screen. Exception for this file only. */
// For you: the first screen of Fulcra. One sentence, one card at a time, then what finished.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { PluginSurfaceProps } from "@getpaseo/plugin/client";
import { Text, useWindowDimensions, View } from "react-native";
import { useQuery } from "../read-on-open.js";
import { useContract } from "../use-contract.js";
import { randomId } from "../random-id.js";
import type { AnswerBody, CardView } from "../../shared/for-you/card.mjs";
import { choiceLabel, needsYou, smallOnes } from "../../shared/for-you/card.mjs";
import {
  forYouAnswerRpc,
  forYouDeliverRpc,
  forYouFinishedRpc,
  forYouListRpc,
  forYouUndoRpc,
} from "../../shared/for-you/rpc.js";
import { CARDS_KEY, createOutbox, type OutboxEntry } from "./outbox.mjs";
import { deviceStorage, onKeys, onOnline } from "./seams.js";
import { CardScreen, layoutOf, Quiet, type Size } from "./card-view.js";
import { Finished } from "./finished.js";
import { useShapes } from "./media.js";

const RETRY_MS = 5000;
const viaOf = (platform: string) =>
  platform === "ios" ? "app-ios" : platform === "android" ? "app-android" : "app-web";

export function ForYouSurface({
  theme,
  layout,
  host,
  navigation,
  savedOnly = false,
}: Pick<PluginSurfaceProps, "theme" | "layout" | "host" | "navigation"> & {
  /** The preview: answers are only saved, and the screen says so. */
  savedOnly?: boolean;
}) {
  const c = theme.colors,
    web = layout.platform === "web",
    hostId = host?.id ?? "";
  const list = useContract(forYouListRpc),
    answerRpc = useContract(forYouAnswerRpc),
    undoRpc = useContract(forYouUndoRpc),
    deliverRpc = useContract(forYouDeliverRpc),
    finishedRpc = useContract(forYouFinishedRpc);
  const rpc = useRef({ answerRpc, undoRpc, deliverRpc });
  rpc.current = { answerRpc, undoRpc, deliverRpc };

  const [, redraw] = useState(0);
  const storage = useMemo(() => deviceStorage(web), [web]);
  const outbox = useMemo(
    () =>
      createOutbox({
        storage,
        scope: hostId,
        remote: {
          answer: ({ id, cardId, choice, words, marks, undoMs }) =>
            rpc.current.answerRpc({
              id,
              cardId,
              choice,
              words,
              marks,
              undoMs,
              via: viaOf(layout.platform),
            }),
          undo: (id) => rpc.current.undoRpc({ id }),
        },
        onChange: () => redraw((n) => n + 1),
      }),
    [storage, hostId, layout.platform],
  );

  // The last list stays on the device, so the cards are there without a connection.
  const [saved, setSaved] = useState<CardView[] | null>(null);
  const [outboxReady, setOutboxReady] = useState(false);
  useEffect(() => {
    let open = true;
    void Promise.all([
      outbox.loaded,
      Promise.resolve()
        .then(() => storage.get(`${CARDS_KEY}:${hostId}`))
        .then((raw) => {
          const cards = raw ? JSON.parse(raw) : null;
          if (open && Array.isArray(cards)) setSaved(cards);
        })
        .catch(() => {}),
    ]).then(() => open && setOutboxReady(true));
    return () => {
      open = false;
    };
  }, [outbox, storage, hostId]);
  const query = useQuery({
    queryKey: ["for-you", hostId],
    queryFn: async () => {
      const read = await list({});
      try {
        await storage.set(`${CARDS_KEY}:${hostId}`, JSON.stringify(read.cards));
      } catch {
        /* the list still shows; it is only not there without a connection */
      }
      return read;
    },
  });
  const [finding, setFinding] = useState(false);
  // "Not now" lasts until the screen opens again. The small ones show only after the person asks for them.
  const [notNow, setNotNow] = useState<ReadonlySet<string>>(new Set());
  const [showSmall, setShowSmall] = useState(false);
  const [last, setLast] = useState<OutboxEntry | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [answeredHere, setAnsweredHere] = useState(0);
  const drafts = useRef(new Map<string, AnswerBody & { reason: string | null }>());

  const cards = ((query.data?.cards ?? saved ?? []) as CardView[])
    .filter((card) => !outbox.hides(card.id, query.dataUpdatedAt))
    .map((card) => {
      const reason = drafts.current.get(card.id)?.reason;
      return reason ? { ...card, returned: reason } : card;
    });
  const important = cards.filter((card) => !card.later);
  const small = cards.filter((card) => card.later);
  const queue = [...important, ...(showSmall ? small : [])].filter((card) => !notNow.has(card.id));
  const current = queue[0] ?? null;
  // The shapes of the next two cards are read now, so that each opens at once on a slow connection.
  const ahead = queue
    .slice(1, 3)
    .flatMap((card) => [...(card.media ?? []), ...card.options.flatMap((o) => o.media ?? [])]);
  useShapes(ahead, web, 60_000);
  const done = !current && (query.data !== undefined || saved !== null);

  const refetch = query.refetch;
  const push = useCallback(
    async (owed: boolean) => {
      await outbox.loaded;
      const had = owed || outbox.waiting() > 0;
      const refused = await outbox.flush();
      for (const { entry, message, sent } of refused) {
        if (sent) setNotice(message);
        else {
          // The host did not take it. The words go back on the card; they are never dropped.
          drafts.current.set(entry.cardId, { ...entry, reason: message });
          setNotice(null);
          redraw((n) => n + 1);
        }
      }
      // Opening the screen only reads. Delivery is asked for when an answer is owed.
      if (outbox.offline() || !had) return;
      try {
        await rpc.current.deliverRpc({});
        await outbox.flush();
        await refetch();
      } catch {
        /* the host keeps every answer it has; the next open delivers them */
      }
    },
    [outbox, refetch],
  );
  useEffect(() => {
    void push(false);
  }, [push]);
  const hostWaits = (query.data?.waiting ?? 0) > 0;
  useEffect(() => {
    if (hostWaits) void push(true);
  }, [hostWaits, push]);
  useEffect(() => onOnline(web, () => void push(true)), [web, push]);
  const waiting = outbox.waiting();
  const offline = outbox.offline() || (query.isError && query.fetchStatus !== "fetching");
  useEffect(() => {
    if (!waiting || !outbox.offline()) return;
    const timer = setInterval(() => void push(true), RETRY_MS);
    return () => clearInterval(timer);
  }, [waiting, offline, outbox, push]);
  useEffect(() => {
    if (!last) return;
    const timer = setTimeout(() => setLast(null), Math.max(0, last.undoUntil - Date.now()));
    return () => clearTimeout(timer);
  }, [last]);

  const answer = (card: CardView, body: AnswerBody) => {
    const label =
      choiceLabel(card, body.choice) ??
      (body.marks.length
        ? body.marks.length === 1
          ? "1 note"
          : `${body.marks.length} notes`
        : "Your words");
    drafts.current.delete(card.id);
    setNotice(null);
    setAnsweredHere((n) => n + 1);
    setLast(outbox.add({ id: randomId(), cardId: card.id, label, ...body }));
    void push(true);
  };
  const undo = () => {
    if (!last) return false;
    drafts.current.set(last.cardId, {
      choice: null,
      words: last.words,
      marks: last.marks,
      reason: null,
    });
    outbox.undo(last.id);
    setAnsweredHere((n) => Math.max(0, n - 1));
    setNotNow((before) => new Set([...before].filter((id) => id !== last.cardId)));
    if (query.data?.cards.some((card) => card.id === last.cardId && card.later)) setShowSmall(true);
    setFinding(false);
    setLast(null);
    void push(true);
    return true;
  };
  const undoKey = useRef(undo);
  undoKey.current = undo;
  useEffect(
    () =>
      current && !finding ? undefined : onKeys(web, (key) => key === "u" && undoKey.current()),
    [web, current, finding],
  );

  const showFinished = finding || done;
  const finished = useQuery({
    queryKey: ["for-you-finished", hostId],
    queryFn: () => finishedRpc({}),
    enabled: showFinished,
  });

  const window = useWindowDimensions();
  const [size, setSize] = useState<Size>({ width: window.width, height: window.height });
  const shell = (children: ReactNode) => (
    <View
      testID="for-you"
      onLayout={(event) => {
        const { width, height } = event.nativeEvent.layout;
        if (width !== size.width || height !== size.height) setSize({ width, height });
      }}
      style={{ flex: 1, backgroundColor: c.surface0 }}
    >
      {children}
    </View>
  );
  const status = statusLine({
    offline,
    waiting,
    storageFailed: outbox.storageFailed(),
    savedOnly,
    answered: answeredHere,
    notice,
    unclear: query.data?.unclear ?? 0,
    gap: query.data?.gap ?? null,
  });
  const { short, column, pad } = layoutOf(showFinished ? null : current, size);
  const statusText = (
    <Text
      testID="for-you-status"
      accessibilityLiveRegion="polite"
      numberOfLines={1}
      style={{ color: c.foregroundMuted, fontSize: 14, lineHeight: 20, height: 20 }}
    >
      {status}
    </Text>
  );
  const header = (
    <View
      style={{
        width: "100%",
        maxWidth: column,
        alignSelf: "center",
        paddingHorizontal: pad,
        paddingTop: short ? 2 : 6,
        paddingBottom: short ? 4 : 12,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, height: 48 }}>
        <Text
          testID="for-you-sentence"
          accessibilityLiveRegion="polite"
          numberOfLines={2}
          style={{ color: c.foreground, fontSize: 17, lineHeight: 22, flex: 1, minWidth: 0 }}
        >
          {last
            ? `You answered: ${last.label}.`
            : showFinished && done
              ? ""
              : current?.later
                ? `${smallOnes(small)}.`
                : needsYou(important)}
        </Text>
        {short && statusText}
        {last ? (
          <Quiet theme={theme} testID="for-you-undo" label="Undo" onPress={() => void undo()} />
        ) : (
          !showFinished &&
          (current?.later ? (
            <Quiet
              theme={theme}
              testID="for-you-stop"
              label="Stop here"
              onPress={() => setShowSmall(false)}
            />
          ) : (
            <Quiet
              theme={theme}
              testID="for-you-find"
              label="Find"
              onPress={() => setFinding(true)}
            />
          ))
        )}
      </View>
      {!short && statusText}
    </View>
  );

  if (!outboxReady || (query.isPending && !saved))
    return shell(
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 24 }}>
        <Text style={{ color: c.foregroundMuted, fontSize: 17 }}>
          Looking for what needs you...
        </Text>
      </View>,
    );
  if (query.isError && !saved && !finding)
    return shell(
      <View
        style={{ flex: 1, justifyContent: "center", alignItems: "center", padding: 24, gap: 8 }}
      >
        <Text
          accessibilityRole="header"
          style={{
            color: c.foreground,
            fontSize: 24,
            lineHeight: 30,
            fontWeight: "500",
            textAlign: "center",
          }}
        >
          Fulcra cannot reach your computer.
        </Text>
        <Text
          style={{ color: c.foregroundMuted, fontSize: 16, lineHeight: 22, textAlign: "center" }}
        >
          {waiting
            ? `${waiting === 1 ? "1 answer is" : `${waiting} answers are`} saved here and will go out by itself.`
            : "Your questions show again when the connection is back."}
        </Text>
        <Quiet theme={theme} strong label="Try again" onPress={() => void refetch()} />
      </View>,
    );
  if (showFinished) {
    const kept = important.length;
    const notes = [
      ...(done && kept
        ? [`${kept === 1 ? "1 question is" : `${kept} questions are`} for later.`]
        : []),
      ...(query.data?.more ? [`${query.data.more} more will show next time you open this.`] : []),
      ...(query.data?.needDevice
        ? [
            `${query.data.needDevice === 1 ? "1 approval needs" : `${query.data.needDevice} approvals need`} a paired device.`,
          ]
        : []),
    ];
    return shell(
      <>
        {header}
        <Finished
          items={finished.data?.items ?? []}
          state={finished.data ? "ready" : finished.isError ? "failed" : "loading"}
          gap={finished.data?.gap ?? null}
          theme={theme}
          size={size}
          web={web}
          heading={
            done && !kept
              ? small.length
                ? "That's everything important."
                : "That's everything."
              : done
                ? "That's everything for now."
                : "Find something"
          }
          notes={notes}
          back={
            kept || !done
              ? {
                  label: done ? "Show them now" : "Back to the questions",
                  onPress: () => {
                    setNotNow(new Set());
                    setFinding(false);
                  },
                }
              : null
          }
          small={
            done && small.length
              ? {
                  label: smallOnes(small),
                  onPress: () => {
                    setNotNow(
                      (before) =>
                        new Set([...before].filter((id) => !small.some((s) => s.id === id))),
                    );
                    setShowSmall(true);
                    setFinding(false);
                  },
                }
              : null
          }
          onRetry={() => void finished.refetch()}
          openAgent={navigation ? (agentId) => navigation.openAgent({ agentId }) : undefined}
        />
      </>,
    );
  }
  return shell(
    <>
      {header}
      {current && (
        <CardScreen
          key={current.id}
          card={current}
          theme={theme}
          size={size}
          web={web}
          keys={web && !layout.compact}
          serverId={host?.id ?? null}
          draft={drafts.current.get(current.id)}
          onAnswer={(body) => answer(current, body)}
          onLater={() => setNotNow((before) => new Set([...before, current.id]))}
          onUndoKey={() => undoKey.current()}
        />
      )}
    </>,
  );
}

/** One quiet line. The most useful fact wins; an answer that waits is always told. */
export function statusLine(s: {
  offline: boolean;
  waiting: number;
  storageFailed: boolean;
  savedOnly: boolean;
  answered: number;
  notice: string | null;
  unclear: number;
  gap: string | null;
}): string {
  const answers = s.waiting === 1 ? "1 answer" : `${s.waiting} answers`;
  if (s.waiting && s.storageFailed) return `${answers} not sent yet. Keep this screen open.`;
  if (s.offline)
    return s.waiting
      ? `No connection. ${answers} not sent yet.`
      : "No connection. You can still answer.";
  if (s.notice) return s.notice;
  if (s.waiting) return `${answers} not sent yet.`;
  if (s.savedOnly && s.answered) return "Saved";
  if (s.unclear)
    return s.unclear === 1
      ? "1 older answer may not have arrived."
      : `${s.unclear} older answers may not have arrived.`;
  return s.gap ?? "";
}
