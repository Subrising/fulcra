import { ComposerDockBackground } from "@/composer/dock";
import { useMemo, type ReactNode } from "react";
import type { LayoutChangeEvent } from "react-native";
import { View, useWindowDimensions, type StyleProp, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StyleSheet, useUnistyles } from "react-native-unistyles";
import {
  HEADER_INNER_HEIGHT,
  HEADER_INNER_HEIGHT_MOBILE,
  COMPACT_FORM_FACTOR_MAX_HEIGHT,
  HEADER_TOP_PADDING_MOBILE,
  useIsCompactFormFactor,
} from "@/constants/layout";
import { WindowChromeSafeArea } from "@/utils/desktop-window";
<<<<<<< HEAD
import { TitlebarDragRegion } from "@/components/desktop/titlebar-drag-region";
import { TOUCH_TARGET, useTouchTargets } from "@/hooks/use-touch-targets";
=======
import { TitlebarDragSurface } from "@/components/desktop/titlebar-drag-surface";
>>>>>>> refs/remotes/upstream/tags/v0.21.0

interface ScreenHeaderProps {
  left?: ReactNode;
  right?: ReactNode;
  leftStyle?: StyleProp<ViewStyle>;
  rightStyle?: StyleProp<ViewStyle>;
  borderless?: boolean;
  testID?: string;
  onRowLayout?: (event: LayoutChangeEvent) => void;
}

/**
 * Shared frame for the home/back headers so we only maintain padding, border,
 * and safe-area logic in one place.
 */
export function ScreenHeader({
  left,
  right,
  leftStyle,
  rightStyle,
  borderless,
  testID = "composer-dock-header",
  onRowLayout,
}: ScreenHeaderProps) {
  const { theme } = useUnistyles();
  const insets = useSafeAreaInsets();
  const isMobile = useIsCompactFormFactor();
  // Only add extra padding on mobile for better touch targets; on desktop, only use safe area insets
  // A phone held sideways has little height to spare: the header shrinks to its 48 px buttons.
  const shortViewport = useWindowDimensions().height < COMPACT_FORM_FACTOR_MAX_HEIGHT;
  const topPadding = isMobile && !shortViewport ? HEADER_TOP_PADDING_MOBILE : 0;
  const baseHorizontalPadding = isMobile ? theme.spacing[2] : theme.spacing[3];

  const innerStyle = useMemo(
    () => [styles.inner, { paddingTop: insets.top + topPadding }],
    [insets.top, topPadding],
  );
<<<<<<< HEAD
  // FU-73: on a touch screen the header holds 48 px buttons, so a tablet gets the phone's header height.
  const touch = useTouchTargets();
  const rowStyle = useMemo(
    () => [
      styles.row,
      touch && styles.touchRow,
      touch && shortViewport && styles.shortTouchRow,
      borderless && styles.borderless,
    ],
    [borderless, shortViewport, touch],
=======
  const rowStyle = useMemo(
    () => [
      styles.row,
      isMobile ? styles.rowCompact : styles.rowWide,
      borderless && styles.borderless,
    ],
    [borderless, isMobile],
>>>>>>> refs/remotes/upstream/tags/v0.21.0
  );
  const leftCombinedStyle = useMemo(() => [styles.left, leftStyle], [leftStyle]);
  const rightCombinedStyle = useMemo(() => [styles.right, rightStyle], [rightStyle]);

  return (
    <ComposerDockBackground style={styles.header} testID={testID}>
      <View style={innerStyle}>
        <TitlebarDragSurface style={styles.dragSurface}>
          <WindowChromeSafeArea
            placement="inline"
            horizontalPadding={baseHorizontalPadding}
            onLayout={onRowLayout}
            style={rowStyle}
          >
            <View style={leftCombinedStyle}>{left}</View>
            <View style={rightCombinedStyle}>{right}</View>
          </WindowChromeSafeArea>
        </TitlebarDragSurface>
      </View>
    </ComposerDockBackground>
  );
}

const styles = StyleSheet.create((theme) => ({
  header: {
    backgroundColor: theme.colors.surface0,
  },
  inner: {},
  dragSurface: {
    position: "relative",
  },
  row: {
    minHeight: 48,
    position: "relative",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: theme.borderWidth[1],
    borderBottomColor: theme.colors.border,
    userSelect: "none",
  },
  rowCompact: {
    height: HEADER_INNER_HEIGHT_MOBILE,
  },
  rowWide: {
    height: HEADER_INNER_HEIGHT,
  },
  left: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing[2],
    minWidth: 0,
  },
  right: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing[2],
    flexShrink: 0,
  },
  touchRow: {
    height: HEADER_INNER_HEIGHT_MOBILE,
  },
  shortTouchRow: {
    height: TOUCH_TARGET,
  },
  borderless: {
    borderBottomColor: "transparent",
  },
}));
