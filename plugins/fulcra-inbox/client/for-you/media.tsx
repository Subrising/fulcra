/* oxlint-disable complexity, no-nested-ternary, typescript/no-explicit-any, react-perf/jsx-no-new-function-as-prop, react-perf/jsx-no-new-object-as-prop, unicorn/prefer-add-event-listener -- For you screens, ported as they run in 0.2.48: a rewrite for these rules needs a new check of every screen. Exception for this file only. */
// Media on a card: plays in place, one at a time, in a frame that has its size before the file loads.
import {
  createElement,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { openExternalUrl } from "@getpaseo/plugin/client";
import { Image, Pressable, Text, View } from "react-native";
import type { PluginTheme as Theme } from "@getpaseo/plugin";
import type { CardMedia } from "../../shared/for-you/card.mjs";
import { clockTime } from "../../shared/for-you/card.mjs";

/** The part of an HTML media element this file uses; the plugin compiles without the DOM types. */
interface Player {
  currentTime: number;
  duration: number;
  paused: boolean;
  videoWidth?: number;
  videoHeight?: number;
  play(): Promise<void>;
  pause(): void;
  requestFullscreen?(): Promise<void>;
  webkitEnterFullscreen?(): void;
}
export interface Playing {
  url: string;
  time(): number;
  toggle(): void;
  pause(): void;
}
/** The players of one card. Starting one stops the others; the keys and "Mark this moment" use the last one. */
export class Stage {
  private players = new Map<string, Player>();
  last: string | null = null;
  add(url: string, player: Player | null) {
    if (player) this.players.set(url, player);
    else this.players.delete(url);
  }
  started(url: string) {
    this.last = url;
    for (const [other, player] of this.players) if (other !== url) player.pause();
  }
  pause() {
    for (const player of this.players.values()) player.pause();
  }
  toggle(url = this.last ?? [...this.players.keys()][0]) {
    const player = url ? this.players.get(url) : undefined;
    if (!player || !url) return false;
    if (player.paused) player.play().catch(() => {});
    else player.pause();
    return true;
  }
  now(): { url: string; seconds: number } | null {
    const url = this.last ?? [...this.players.keys()][0];
    const player = url ? this.players.get(url) : undefined;
    return player && url ? { url, seconds: player.currentTime } : null;
  }
  seek(url: string, seconds: number) {
    const player = this.players.get(url);
    if (player) player.currentTime = seconds;
  }
}

export type Shape = "wide" | "tall";
const shapes = new Map<string, Shape>();
const shapeOf = (w: number, h: number): Shape => (w >= h * 1.05 ? "wide" : "tall");
/** Reads only the size of each picture or video. The card is drawn when every shape is known, or after the limit. */
export function useShapes(media: readonly CardMedia[], web: boolean, limitMs = 5000) {
  const visual = media.filter((m) => m.kind === "video" || m.kind === "image");
  const key = visual.map((m) => m.url).join(" ");
  const known = () => visual.every((m) => shapes.has(m.url));
  const [ready, setReady] = useState<string | null>(() => (known() ? key : null));
  useEffect(() => {
    if (known()) {
      setReady(key);
      return;
    }
    let open = true;
    const done = () => {
      if (open && known()) setReady(key);
    };
    const set = (url: string, shape: Shape) => {
      if (!shapes.has(url)) shapes.set(url, shape);
      done();
    };
    const page = (globalThis as { document?: { createElement(tag: string): any } }).document;
    const probes = visual
      .filter((m) => !shapes.has(m.url))
      .map((m) => {
        if (m.kind === "image" || !web || !page) {
          if (m.kind === "image")
            Image.getSize(
              m.url,
              (w, h) => set(m.url, shapeOf(w, h)),
              () => set(m.url, "wide"),
            );
          else set(m.url, "wide");
          return null;
        }
        const video = page.createElement("video");
        video.preload = "metadata";
        video.muted = true;
        video.onloadedmetadata = () => set(m.url, shapeOf(video.videoWidth, video.videoHeight));
        video.onerror = () => set(m.url, "wide");
        video.src = m.url;
        return video;
      });
    const timer = setTimeout(() => {
      for (const m of visual) if (!shapes.has(m.url)) shapes.set(m.url, "wide");
      done();
    }, limitMs);
    return () => {
      open = false;
      clearTimeout(timer);
      for (const video of probes) if (video) video.onloadedmetadata = video.onerror = null;
    };
    // The list is named by its addresses.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, web, limitMs]);
  return {
    ready: ready === key,
    tall: visual.length > 0 && visual.every((m) => shapes.get(m.url) === "tall"),
  };
}

/** The browser draws the slider for a dark or a light page; the theme says which one this is. */
const isDark = (hex: string) =>
  /^#[0-9a-f]{6}/i.test(hex) &&
  [1, 3, 5].reduce((sum, i) => sum + Number.parseInt(hex.slice(i, i + 2), 16), 0) < 384;
/** The height of one row of player controls. */
const CONTROLS = 56;
const NAMES = { video: "video", audio: "sound", image: "picture", link: "page" } as const;
function Frame({
  theme,
  height,
  children,
  testID,
}: {
  theme: Theme;
  height: number;
  children: ReactNode;
  testID?: string;
}) {
  return (
    <View
      testID={testID}
      style={{
        height,
        width: "100%",
        borderRadius: 14,
        overflow: "hidden",
        backgroundColor: theme.colors.surface2,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {children}
    </View>
  );
}
function Loading({ theme }: { theme: Theme }) {
  return (
    <Text
      style={{
        position: "absolute",
        bottom: 12,
        color: theme.colors.foregroundMuted,
        fontSize: 14,
      }}
    >
      Loading...
    </Text>
  );
}
function OpenLink({ media, theme }: { media: CardMedia; theme: Theme }) {
  const label = `Open the ${NAMES[media.kind]}`;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={media.label ? `${label}: ${media.label}` : label}
      onPress={() => void openExternalUrl(media.url).catch(() => {})}
      style={{ minHeight: 48, minWidth: 48, justifyContent: "center", paddingHorizontal: 12 }}
    >
      <Text style={{ color: theme.colors.accent, fontSize: 16, textAlign: "center" }}>{label}</Text>
    </Pressable>
  );
}

export function MediaView({
  media,
  theme,
  stage,
  height,
  narrow = false,
  compact = false,
  web,
  onPicture,
}: {
  media: CardMedia;
  theme: Theme;
  stage: Stage;
  height: number;
  /** Too narrow for the controls in one row. */
  narrow?: boolean;
  /** One of several: a page to open is one row. */
  compact?: boolean;
  web: boolean;
  onPicture(media: CardMedia): void;
}) {
  const c = theme.colors;
  const [broken, setBroken] = useState(false);
  const [loaded, setLoaded] = useState(false);
  if (broken && media.kind === "audio")
    return (
      <View
        testID="for-you-media"
        style={{
          minHeight: CONTROLS,
          flexDirection: "row",
          flexWrap: "wrap",
          alignItems: "center",
        }}
      >
        <Text style={{ color: c.foregroundMuted, fontSize: 15 }}>
          This sound does not open here.
        </Text>
        <OpenLink media={media} theme={theme} />
      </View>
    );
  // A narrow picture has only its name under it, on as many lines as it needs.
  const caption = media.kind === "image" && (
    <Text
      numberOfLines={narrow ? undefined : 1}
      style={{ color: c.foregroundMuted, fontSize: 14, lineHeight: 22, paddingTop: 6 }}
    >
      {narrow
        ? (media.label ?? "Tap to see it closer.")
        : media.label
          ? `${media.label}. Tap to see it closer.`
          : "Tap to see it closer."}
    </Text>
  );
  if (broken && media.kind === "image")
    return (
      <View>
        <Frame theme={theme} height={height} testID="for-you-media">
          <Text style={{ color: c.foregroundMuted, fontSize: 15, textAlign: "center", padding: 8 }}>
            This picture does not open here.
          </Text>
          <OpenLink media={media} theme={theme} />
        </Frame>
        {caption}
      </View>
    );
  // A file that does not open keeps the space of the player, so that no answer moves under a finger.
  const space =
    broken && media.kind === "video"
      ? height + (narrow ? CONTROLS * 2 : CONTROLS)
      : Math.min(height, 200);
  if (media.kind === "link" && compact)
    return (
      <Pressable
        testID="for-you-media"
        accessibilityRole="button"
        accessibilityLabel={`Open the page: ${media.label ?? "a page to look at"}`}
        onPress={() => void openExternalUrl(media.url).catch(() => {})}
        style={{
          width: "100%",
          minHeight: 56,
          paddingHorizontal: 14,
          borderRadius: 14,
          backgroundColor: c.surface2,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
        }}
      >
        <Text style={{ color: c.foreground, fontSize: 16, lineHeight: 22, flex: 1, minWidth: 0 }}>
          {media.label ?? "A page to look at"}
        </Text>
        <Text style={{ color: c.accent, fontSize: 16 }}>Open the page</Text>
      </Pressable>
    );
  if (media.kind === "link" || broken || (!web && media.kind !== "image"))
    return (
      <Frame theme={theme} height={space} testID="for-you-media">
        <Text style={{ color: c.foregroundMuted, fontSize: 15, textAlign: "center", padding: 8 }}>
          {broken
            ? `This ${NAMES[media.kind]} does not open here.`
            : media.kind === "link"
              ? (media.label ?? "A page to look at")
              : `This app cannot play a ${NAMES[media.kind]} here yet.`}
        </Text>
        <OpenLink media={media} theme={theme} />
      </Frame>
    );
  if (media.kind === "image")
    return (
      <Pressable
        testID="for-you-media"
        accessibilityRole="button"
        accessibilityLabel={`Show ${media.label ?? "the picture"} closer`}
        onPress={() => onPicture(media)}
      >
        <Frame theme={theme} height={height}>
          {!loaded && <Loading theme={theme} />}
          <Image
            onLoad={() => setLoaded(true)}
            source={{ uri: media.url }}
            accessibilityLabel={media.label ?? ""}
            resizeMode="contain"
            onError={() => setBroken(true)}
            style={{ width: "100%", height: "100%" }}
          />
        </Frame>
        {caption}
      </Pressable>
    );
  return (
    <PlayerView
      media={media}
      theme={theme}
      stage={stage}
      height={height}
      narrow={narrow}
      onBroken={() => setBroken(true)}
    />
  );
}

function PlayerView({
  media,
  theme,
  stage,
  height,
  narrow,
  onBroken,
}: {
  media: CardMedia;
  theme: Theme;
  stage: Stage;
  height: number;
  narrow: boolean;
  onBroken(): void;
}) {
  const c = theme.colors,
    video = media.kind === "video";
  const player = useRef<Player | null>(null);
  const wanted = useRef<number | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [length, setLength] = useState(media.seconds ?? 0);
  const ref = useCallback(
    (element: Player | null) => {
      player.current = element;
      stage.add(media.url, element);
    },
    [media.url, stage],
  );
  const element = useMemo(
    () =>
      createElement(video ? "video" : "audio", {
        ref,
        // Safari draws no picture before play unless the address asks for a time.
        src: video && !media.url.includes("#") ? `${media.url}#t=0.1` : media.url,
        preload: "metadata",
        playsInline: true,
        "aria-label": media.label ?? NAMES[media.kind],
        style: video
          ? { width: "100%", height: "100%", objectFit: "contain", display: "block" }
          : { display: "none" },
        onPlay: () => {
          stage.started(media.url);
          setPlaying(true);
        },
        onPause: () => setPlaying(false),
        onEnded: () => setPlaying(false),
        onTimeUpdate: () => setTime(player.current?.currentTime ?? 0),
        onSeeked: () => setTime(player.current?.currentTime ?? 0),
        onLoadedData: () => {
          setLoaded(true);
          // Safari goes back to the first picture when it loads; a place that the person chose before that stays.
          if (wanted.current !== null && player.current)
            player.current.currentTime = wanted.current;
        },
        onLoadedMetadata: () => {
          const d = player.current?.duration ?? 0;
          if (Number.isFinite(d) && d > 0) setLength(d);
        },
        onError: onBroken,
      } as never),
    // The element is made once per address; a render on every time update must not touch it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [media.url, ref, stage, video],
  );
  const name = media.label ?? `the ${NAMES[media.kind]}`;
  const toggle = () => stage.toggle(media.url);
  const full = () => {
    const p = player.current;
    if (p?.requestFullscreen) void p.requestFullscreen().catch(() => {});
    else p?.webkitEnterFullscreen?.();
  };
  const row = { flexDirection: "row", alignItems: "center", gap: 8, height: CONTROLS } as const;
  const playButton = (
    <Pressable
      testID="for-you-play"
      accessibilityRole="button"
      accessibilityLabel={`${playing ? "Pause" : "Play"} ${name}`}
      onPress={toggle}
      style={{
        minWidth: 64,
        height: 48,
        borderRadius: 24,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: c.surface2,
      }}
    >
      <Text style={{ color: c.foreground, fontSize: 15, fontWeight: "500" }}>
        {playing ? "Pause" : "Play"}
      </Text>
    </Pressable>
  );
  const position = (
    <>
      <View style={{ flex: 1, minWidth: 48, height: 48, justifyContent: "center" }}>
        <View
          style={{ height: 4, borderRadius: 2, backgroundColor: c.foregroundMuted, opacity: 0.35 }}
        />
        <View
          style={{
            position: "absolute",
            left: 0,
            height: 4,
            borderRadius: 2,
            backgroundColor: c.accent,
            width: `${Math.min(100, (time / Math.max(1, length)) * 100)}%`,
          }}
        />
        {createElement("input", {
          type: "range",
          min: 0,
          max: Math.max(1, length),
          step: 0.1,
          value: Math.min(time, Math.max(1, length)),
          "aria-label": `Position in ${name}`,
          "aria-valuetext": clockTime(time),
          onChange: (event: { target: { value: string } }) => {
            const next = Number(event.target.value);
            setTime(next);
            stage.last = media.url;
            wanted.current = loaded ? null : next;
            stage.seek(media.url, next);
          },
          style: {
            position: "absolute",
            inset: 0,
            width: "100%",
            height: 48,
            margin: 0,
            appearance: "none",
            WebkitAppearance: "none",
            accentColor: c.accent,
            colorScheme: isDark(c.surface0) ? "dark" : "light",
            background: "transparent",
            cursor: "pointer",
          },
        } as never)}
      </View>
      <Text
        style={{
          color: c.foregroundMuted,
          fontSize: 14,
          fontVariant: ["tabular-nums"],
          minWidth: 34,
          textAlign: "right",
        }}
      >
        {clockTime(playing || time >= 0.5 ? time : length)}
      </Text>
    </>
  );
  const fullButton = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Show ${name} on the full screen`}
      onPress={full}
      style={{ minWidth: 48, height: 48, alignItems: "center", justifyContent: "center" }}
    >
      <Text style={{ color: c.foregroundMuted, fontSize: 14 }}>Full</Text>
    </Pressable>
  );
  return (
    <View>
      {video ? (
        <Pressable
          testID="for-you-media"
          accessibilityRole="button"
          accessibilityLabel={`${playing ? "Pause" : "Play"} ${name}`}
          onPress={toggle}
        >
          <Frame theme={theme} height={height}>
            {!loaded && <Loading theme={theme} />}
            {element}
          </Frame>
        </Pressable>
      ) : (
        element
      )}
      {narrow ? (
        <>
          <View style={{ ...row, justifyContent: "space-between" }}>
            {playButton}
            {video && fullButton}
          </View>
          <View style={row}>{position}</View>
        </>
      ) : (
        <View style={row}>
          {playButton}
          {position}
          {video && height >= 120 && fullButton}
        </View>
      )}
    </View>
  );
}
