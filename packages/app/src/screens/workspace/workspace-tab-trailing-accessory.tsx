import { touchTargetStyles, useTouchTargets } from "@/hooks/use-touch-targets";
import { Fragment, useMemo, type ReactElement } from "react";
import { useTranslation } from "react-i18next";
import { Text } from "react-native";
import { StyleSheet, withUnistyles } from "react-native-unistyles";
<<<<<<< HEAD
import {
  ArrowLeftToLine,
  ArrowRightToLine,
  Copy,
  CopyX,
  Ellipsis,
  Pencil,
  Bell,
  BellOff,
  RotateCw,
  X,
} from "lucide-react-native";
=======
import ArrowLeftToLine from "lucide-react-native/icons/arrow-left-to-line";
import ArrowRightToLine from "lucide-react-native/icons/arrow-right-to-line";
import Copy from "lucide-react-native/icons/copy";
import CopyX from "lucide-react-native/icons/copy-x";
import Ellipsis from "lucide-react-native/icons/ellipsis";
import Pencil from "lucide-react-native/icons/pencil";
import RotateCw from "lucide-react-native/icons/rotate-cw";
import X from "lucide-react-native/icons/x";
>>>>>>> refs/remotes/upstream/tags/v0.20.1
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { FilePanelOpenWithMenu } from "@/file-panels";
import type { WorkspaceTabMenuEntry } from "@/screens/workspace/workspace-tab-menu";
import type { Theme } from "@/styles/theme";

const ThemedEllipsis = withUnistyles(Ellipsis);
const ThemedCopy = withUnistyles(Copy);
const ThemedRotateCw = withUnistyles(RotateCw);
const ThemedBell = withUnistyles(Bell);
const ThemedBellOff = withUnistyles(BellOff);
const ThemedArrowLeftToLine = withUnistyles(ArrowLeftToLine);
const ThemedArrowRightToLine = withUnistyles(ArrowRightToLine);
const ThemedCopyX = withUnistyles(CopyX);
const ThemedPencil = withUnistyles(Pencil);
const ThemedX = withUnistyles(X);

const mutedColorMapping = (theme: Theme) => ({ color: theme.colors.foregroundMuted });

function mobileTabMenuTriggerStyle({ open, pressed }: { open?: boolean; pressed?: boolean }) {
  return [
    styles.mobileTabMenuTrigger,
    (Boolean(open) || Boolean(pressed)) && styles.mobileTabMenuTriggerActive,
  ];
}

function touchMobileTabMenuTriggerStyle(state: { open?: boolean; pressed?: boolean }) {
  return [mobileTabMenuTriggerStyle(state), touchTargetStyles.icon];
}

function MobileTabDropdownMenuItem({
  entry,
}: {
  entry: Extract<WorkspaceTabMenuEntry, { kind: "item" }>;
}) {
  const leading = useMemo(() => {
    switch (entry.icon) {
      case "copy":
        return <ThemedCopy size={16} uniProps={mutedColorMapping} />;
      case "bell":
        return <ThemedBell size={16} uniProps={mutedColorMapping} />;
      case "bell-off":
        return <ThemedBellOff size={16} uniProps={mutedColorMapping} />;
      case "rotate-cw":
        return <ThemedRotateCw size={16} uniProps={mutedColorMapping} />;
      case "arrow-left-to-line":
        return <ThemedArrowLeftToLine size={16} uniProps={mutedColorMapping} />;
      case "arrow-right-to-line":
        return <ThemedArrowRightToLine size={16} uniProps={mutedColorMapping} />;
      case "copy-x":
        return <ThemedCopyX size={16} uniProps={mutedColorMapping} />;
      case "pencil":
        return <ThemedPencil size={16} uniProps={mutedColorMapping} />;
      case "x":
        return <ThemedX size={16} uniProps={mutedColorMapping} />;
      default:
        return undefined;
    }
  }, [entry.icon]);
  const trailing = useMemo(
    () => (entry.hint ? <Text style={styles.menuItemHint}>{entry.hint}</Text> : undefined),
    [entry.hint],
  );
  return (
    <DropdownMenuItem
      testID={entry.testID}
      disabled={entry.disabled}
      destructive={entry.destructive}
      onSelect={entry.onSelect}
      tooltip={entry.tooltip}
      leading={leading}
      trailing={trailing}
    >
      {entry.label}
    </DropdownMenuItem>
  );
}

export function MobileTabTrailingAccessory({
  menuTestIDBase,
  presentationLabel,
  menuEntries,
  openWith,
  fileMenu,
}: {
  menuTestIDBase: string;
  presentationLabel: string;
  menuEntries: WorkspaceTabMenuEntry[];
  /** A file tab's "Open with…" row and its page. */
  openWith?: FilePanelOpenWithMenu;
  /** A file tab's reveal, open, download and copy rows. */
  fileMenu?: ReactElement | null;
}): ReactElement {
  const { t } = useTranslation();
  const touch = useTouchTargets();
  return (
    <DropdownMenu compactMode="sheet">
      <DropdownMenuTrigger
        testID={`${menuTestIDBase}-trigger`}
        accessibilityRole="button"
        accessibilityLabel={t("workspace.tabs.menu.openFor", { label: presentationLabel })}
        hitSlop={8}
        style={touch ? touchMobileTabMenuTriggerStyle : mobileTabMenuTriggerStyle}
      >
        <ThemedEllipsis size={14} uniProps={mutedColorMapping} />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        side="bottom"
        align="end"
        width={220}
        sheetTitle={presentationLabel}
        pages={openWith?.pages}
        testID={menuTestIDBase}
      >
        {menuEntries.map((entry) => {
          if (entry.kind === "separator") return <DropdownMenuSeparator key={entry.key} />;
          if (entry.kind === "file-actions") {
            return <Fragment key={entry.key}>{fileMenu}</Fragment>;
          }
          if (entry.kind === "file-panel-open-with") {
            return <Fragment key={entry.key}>{openWith?.trigger}</Fragment>;
          }
          return <MobileTabDropdownMenuItem key={entry.key} entry={entry} />;
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

const styles = StyleSheet.create((theme) => ({
  mobileTabMenuTrigger: {
    width: 28,
    height: 28,
    borderRadius: theme.borderRadius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  mobileTabMenuTriggerActive: {
    backgroundColor: theme.colors.surface2,
  },
  menuItemHint: {
    color: theme.colors.foregroundMuted,
    fontSize: theme.fontSize.sm,
  },
}));
