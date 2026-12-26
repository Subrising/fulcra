import { StyleSheet } from "react-native";
import { describe, expect, it } from "vitest";
import {
  FLOATING_CAPSULE_BUTTON_HIT_SLOP,
  FLOATING_CAPSULE_END_INSET,
  FLOATING_CAPSULE_PITCH,
  FLOATING_CONTROL_CONTENT_SIZE,
} from "./floating-control";
import {
  iconButtonChromeFrameStyle,
  iconButtonChromeHitSlop,
  iconButtonChromeStyle,
} from "./icon-button-chrome";

describe("iconButtonChrome", () => {
  it("sizes floating buttons as a 48×48 circle that fills the capsule, with no extra hitSlop", () => {
    const frame = StyleSheet.flatten(iconButtonChromeFrameStyle("floating", true));
    expect(frame.width).toBe(FLOATING_CAPSULE_PITCH);
    expect(frame.height).toBe(FLOATING_CAPSULE_PITCH);
    expect(frame.width).toBe(frame.height);
    expect(frame.borderRadius).toBeGreaterThanOrEqual(FLOATING_CAPSULE_PITCH / 2);

    const pressed = StyleSheet.flatten(
      iconButtonChromeStyle({ size: "floating", compact: true, state: { pressed: true } }),
    );
    expect(pressed.width).toBe(48);
    expect(pressed.height).toBe(48);
    expect(pressed.backgroundColor).toBeTruthy();

    const hitSlop = iconButtonChromeHitSlop("floating");
    expect(hitSlop).toEqual(FLOATING_CAPSULE_BUTTON_HIT_SLOP);
    expect(hitSlop).toEqual({
      top: FLOATING_CAPSULE_END_INSET,
      bottom: FLOATING_CAPSULE_END_INSET,
    });
    expect(hitSlop).toEqual({ top: 0, bottom: 0 });
    // 48 is our minimum target: the button may cover the capsule's hairline, never less.
    expect(FLOATING_CAPSULE_PITCH).toBeGreaterThanOrEqual(FLOATING_CONTROL_CONTENT_SIZE);
  });

  it("keeps large and small icon buttons square and omits floating hitSlop", () => {
    for (const compact of [true, false]) {
      const large = StyleSheet.flatten(iconButtonChromeFrameStyle("large", compact));
      expect(large.width).toBe(large.height);
      const small = StyleSheet.flatten(iconButtonChromeFrameStyle("small", compact));
      expect(small.width).toBe(small.height);
    }
    expect(iconButtonChromeHitSlop("large")).toBeUndefined();
    expect(iconButtonChromeHitSlop("small")).toBeUndefined();
  });
});
