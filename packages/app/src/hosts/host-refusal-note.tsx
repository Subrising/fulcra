import { useCallback } from "react";
import { useRouter, type Href } from "expo-router";
import { useTranslation } from "react-i18next";
import { Text } from "react-native";
import { StyleSheet } from "react-native-unistyles";
import { PressHighlight } from "@/components/ui/press-highlight";
import { resolveHostRefusal } from "@/hosts/host-refusal";
import { useHostRuntimeHelloRejection } from "@/runtime/host-runtime";
import { buildSettingsHostRoute } from "@/utils/host-routes";

/**
 * A short line at a host that refuses this device, such as "Pairing required". A red dot alone says
 * nothing on a phone. It opens the host settings page, which has the full text and the way to fix it.
 */
export function HostRefusalNote({ serverId }: { serverId: string | null }) {
  const { t } = useTranslation();
  const router = useRouter();
  const rejection = useHostRuntimeHelloRejection(serverId ?? "");
  const openHostSettings = useCallback(() => {
    if (serverId) router.push(buildSettingsHostRoute(serverId) as Href);
  }, [router, serverId]);

  if (!serverId || !rejection) return null;
  const label = resolveHostRefusal({ rejection, hostName: serverId, t }).shortStatus;

  return (
    <PressHighlight
      accessibilityRole="button"
      highlightStyle={styles.pressed}
      onPress={openHostSettings}
      style={styles.note}
      testID="host-refusal-note"
    >
      <Text numberOfLines={1} style={styles.text}>
        {label}
      </Text>
    </PressHighlight>
  );
}

const styles = StyleSheet.create((theme) => ({
  note: {
    minHeight: 48,
    justifyContent: "center",
    paddingHorizontal: theme.spacing[3],
    borderRadius: theme.borderRadius.md,
  },
  pressed: {
    backgroundColor: theme.colors.surface2,
  },
  text: {
    color: theme.colors.destructive,
    fontSize: theme.fontSize.sm,
  },
}));
