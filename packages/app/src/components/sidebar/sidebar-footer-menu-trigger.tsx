import type { ReactElement, RefObject } from "react";
import { Text, View } from "react-native";
import { StyleSheet } from "react-native-unistyles";
import { FOOTER_CONTROL_HEIGHT } from "@/components/ui/control-geometry";
import { DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Icon, type IconName } from "@/components/ui/icon";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
<<<<<<< HEAD
import { SidebarFooterIconHighlight } from "./sidebar-footer-icon-highlight";
=======
import { density } from "@/styles/density";
import {
  SidebarFooterIconHighlight,
  useSidebarFooterIconChrome,
} from "./sidebar-footer-icon-highlight";
>>>>>>> refs/remotes/upstream/tags/v0.23.2

/**
 * A footer icon that opens a menu. Sized and drawn like the footer's other icon buttons; the
 * tooltip stays out of the way while the menu is open.
 */
export function SidebarFooterMenuTrigger({
  icon,
  label,
  menuOpen,
  testID,
  buttonRef,
}: {
  icon: IconName;
  label: string;
  menuOpen: boolean;
  testID: string;
  buttonRef?: RefObject<View | null>;
}): ReactElement {
  const chrome = useSidebarFooterIconChrome({ bareStyle: styles.trigger });
  return (
    <Tooltip delayDuration={300} enabledOnDesktop={!menuOpen}>
      <TooltipTrigger asChild>
        <View ref={buttonRef} collapsable={false}>
          <DropdownMenuTrigger
            style={chrome.style}
            hitSlop={chrome.hitSlop}
            testID={testID}
            accessibilityRole="button"
            accessibilityLabel={label}
          >
            {({ hovered, pressed, open }) => (
              <>
                {chrome.showBareHighlight ? (
                  <SidebarFooterIconHighlight visible={pressed || open} />
                ) : null}
                <Icon name={icon} tone={hovered ? "foreground" : undefined} />
              </>
            )}
          </DropdownMenuTrigger>
        </View>
      </TooltipTrigger>
      <TooltipContent side="top" align="center" offset={8}>
        <Text style={styles.tooltipText}>{label}</Text>
      </TooltipContent>
    </Tooltip>
  );
}

const styles = StyleSheet.create((theme) => ({
  trigger: {
    width: FOOTER_CONTROL_HEIGHT,
    height: FOOTER_CONTROL_HEIGHT,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: theme.spacing[1],
    paddingHorizontal: theme.spacing[1],
  },
  tooltipText: {
    fontSize: theme.fontSize.base,
    color: theme.colors.popoverForeground,
  },
}));
