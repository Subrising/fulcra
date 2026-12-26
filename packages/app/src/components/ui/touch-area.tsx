import { View } from "react-native";
import { StyleSheet } from "react-native-unistyles";
import { bySizing, TOUCH_TARGET } from "@/components/ui/control-sizing";

/**
 * FULCRA: put this inside a small control to give it a full touch target without a change to how it looks.
 * It is a clear view, at least TOUCH_TARGET high and wide, centred on the control. A press on it is a press
 * on the control, on the web too, where `hitSlop` does nothing. On pointer-sized screens it has no size.
 * The control must not clip its overflow, and its neighbour must be far enough away.
 */
export function TouchArea() {
  return (
    <View style={styles.frame} aria-hidden>
      <View style={styles.area} />
    </View>
  );
}

const size = bySizing({ touch: TOUCH_TARGET, pointer: 0 });

const styles = StyleSheet.create({
  frame: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center" },
  area: {
    flexShrink: 0,
    alignSelf: "center",
    width: "100%",
    minWidth: size,
    height: size,
  },
});
