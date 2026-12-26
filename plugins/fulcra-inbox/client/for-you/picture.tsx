/* oxlint-disable react-perf/jsx-no-new-function-as-prop, react-perf/jsx-no-new-object-as-prop -- For you screens, ported as they run in 0.2.48: a rewrite for these rules needs a new check of every screen. Exception for this file only. */
// A picture as large as the screen allows, and closer: tap a place to go in, tap again to come back.
import { createElement, useEffect, useRef, useState } from "react";
import { Image, Pressable, ScrollView, View } from "react-native";
import type { PluginTheme as Theme } from "@getpaseo/plugin";
import type { CardMedia } from "../../shared/for-you/card.mjs";
import { Quiet, type Size } from "./card-view.js";

const STEPS = [1, 2.5, 5];
interface Box {
  scrollLeft: number;
  scrollTop: number;
}
export function PictureView({
  media,
  theme,
  web,
  size,
  onBack,
}: {
  media: CardMedia;
  theme: Theme;
  web: boolean;
  size: Size;
  onBack(): void;
}) {
  const [step, setStep] = useState(0);
  const [natural, setNatural] = useState<Size | null>(null);
  const [view, setView] = useState<Size>(size);
  // The part of the picture in the middle of the view, from 0 to 1.
  const middle = useRef({ x: 0.5, y: 0.5 });
  const box = useRef<Box | null>(null);
  const across = useRef<ScrollView | null>(null);
  const down = useRef<ScrollView | null>(null);
  useEffect(() => {
    let open = true;
    Image.getSize(
      media.url,
      (width, height) => open && setNatural({ width, height }),
      () => {},
    );
    return () => {
      open = false;
    };
  }, [media.url]);
  const ratio = natural ? natural.width / natural.height : view.width / view.height;
  const width = Math.min(view.width, view.height * ratio) * STEPS[step]!;
  const height = width / ratio;
  useEffect(() => {
    const x = Math.max(0, middle.current.x * width - view.width / 2);
    const y = Math.max(0, middle.current.y * height - view.height / 2);
    if (box.current) {
      box.current.scrollLeft = x;
      box.current.scrollTop = y;
    }
    across.current?.scrollTo({ x, animated: false });
    down.current?.scrollTo({ y, animated: false });
  }, [step, width, height, view.width, view.height]);
  const closer = (next: number) => setStep(Math.max(0, Math.min(STEPS.length - 1, next)));
  const picture = (
    <Pressable
      testID="for-you-picture"
      accessibilityRole="button"
      accessibilityLabel={step ? "Show the whole picture" : "Show this part closer"}
      onPress={(event) => {
        const at = event.nativeEvent as unknown as Record<string, number | undefined>;
        const x = at.locationX ?? at.offsetX,
          y = at.locationY ?? at.offsetY;
        if (!step && x !== undefined && y !== undefined)
          middle.current = { x: x / width, y: y / height };
        closer(step ? 0 : 1);
      }}
      style={{ width, height, flexShrink: 0 }}
    >
      <Image
        source={{ uri: media.url }}
        accessibilityLabel={media.label ?? ""}
        resizeMode="contain"
        style={{ width, height }}
      />
    </Pressable>
  );
  // The picture sits in the middle when it is smaller than the view, and moves both ways when it is larger.
  const centre = {
    minWidth: "100%",
    minHeight: "100%",
    alignItems: "center",
    justifyContent: "center",
  } as const;
  return (
    <View testID="for-you-zoom" style={{ flex: 1, minHeight: 0 }}>
      <View
        style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 8, minHeight: 48 }}
      >
        <Quiet theme={theme} testID="for-you-zoom-back" label="Back" onPress={onBack} />
        <View style={{ flex: 1 }} />
        <Quiet
          theme={theme}
          label="Smaller"
          disabled={step === 0}
          onPress={() => closer(step - 1)}
        />
        <Quiet
          theme={theme}
          testID="for-you-zoom-closer"
          label="Closer"
          disabled={step === STEPS.length - 1}
          onPress={() => closer(step + 1)}
        />
      </View>
      <View
        onLayout={(event) => {
          const { width: w, height: h } = event.nativeEvent.layout;
          if (w && h && (w !== view.width || h !== view.height)) setView({ width: w, height: h });
        }}
        style={{ flex: 1, minHeight: 0, overflow: "hidden" }}
      >
        {web ? (
          createElement(
            "div",
            {
              ref: box,
              "data-testid": "for-you-pan",
              onScroll: (event: { currentTarget: Box }) => {
                middle.current = {
                  x:
                    (event.currentTarget.scrollLeft + view.width / 2) / Math.max(width, view.width),
                  y:
                    (event.currentTarget.scrollTop + view.height / 2) /
                    Math.max(height, view.height),
                };
              },
              style: {
                position: "absolute",
                inset: 0,
                overflow: "auto",
                display: "flex",
                overscrollBehavior: "contain",
                touchAction: "pan-x pan-y pinch-zoom",
              },
            } as never,
            <View style={{ margin: "auto" }}>{picture}</View>,
          )
        ) : (
          <ScrollView ref={down} contentContainerStyle={centre}>
            <ScrollView ref={across} horizontal contentContainerStyle={centre}>
              {picture}
            </ScrollView>
          </ScrollView>
        )}
      </View>
    </View>
  );
}
