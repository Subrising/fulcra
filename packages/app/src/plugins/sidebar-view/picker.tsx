import { useCallback } from "react";
import { Text } from "react-native";
import { StyleSheet } from "react-native-unistyles";
import { useTranslation } from "react-i18next";
import { SettingsCard, SettingsRow, SettingsSection, SettingsSelect } from "@/components/settings";
import { Button } from "@/components/ui/button";
import { effectiveFulcraStart } from "../fulcra-start";
import { useInstalledPlugins } from "../registry";
import { useAppSettings } from "@/hooks/use-settings";
import { sidebarViews } from "./catalog";
import { useSidebarViewSelection } from "./selection";

export function SidebarViewPicker() {
  const { t } = useTranslation();
  const { settings, updateSettings } = useAppSettings();
  const start = effectiveFulcraStart(settings.fulcraStart);
  const changeFulcraLayout = useCallback(
    (fulcraLayout: typeof settings.fulcraLayout) => void updateSettings({ fulcraLayout }),
    [updateSettings],
  );
  const changeFulcraStart = useCallback(
    (fulcraStart: typeof settings.fulcraStart) => void updateSettings({ fulcraStart }),
    [updateSettings],
  );
  const changeFulcraContext = useCallback(
    (fulcraContext: typeof settings.fulcraContext) => void updateSettings({ fulcraContext }),
    [updateSettings],
  );
  const views = sidebarViews(useInstalledPlugins()).filter(
    (entry) => entry.plugin.id !== "fulcra-leads",
  );
  const { state, reload, setSelection, pending, error } = useSidebarViewSelection();
  let content;
  if (state.status === "loading") {
    content = (
      <SettingsRow label={t("settings.appearance.sidebar.view.label")}>
        <Text style={styles.message}>{t("common.loading")}</Text>
      </SettingsRow>
    );
  } else if (state.status === "error") {
    content = (
      <SettingsRow
        label={t("settings.appearance.sidebar.view.label")}
        hint={t("sidebar.view.readFailed")}
      >
        <Button onPress={reload}>{t("common.actions.retry")}</Button>
      </SettingsRow>
    );
  } else {
    const missing =
      state.selection !== "default" && !views.some((view) => view.id === state.selection);
    const value = missing ? "default" : state.selection;
    let hint: string | undefined;
    if (missing) hint = t("settings.appearance.sidebar.view.unavailable");
    if (error) hint = error.message;
    const options = [
      { value: "default", label: t("settings.appearance.sidebar.view.default") },
      ...views.map((view) => ({ value: view.id, label: view.title })),
    ];
    content = (
      <SettingsSelect
        label={t("settings.appearance.sidebar.view.label")}
        value={value}
        options={options}
        onValueChange={setSelection}
        disabled={pending}
        hint={hint}
      />
    );
  }
  return (
    <SettingsSection title={t("settings.appearance.sidebar.view.title")}>
      <SettingsCard>
        <SettingsSelect
          label="Sidebar layout"
          value={settings.fulcraLayout}
          options={[
            { value: "compact", label: "Compact · Archived" },
            { value: "detailed", label: "Lead status · History" },
          ]}
          onValueChange={changeFulcraLayout}
        />
        {start !== null ? (
          <SettingsSelect<typeof settings.fulcraStart>
            label="Start screen"
            value={start}
            options={[
              { value: "for-you", label: "For you" },
              { value: "home", label: "Home and Inbox" },
            ]}
            onValueChange={changeFulcraStart}
          />
        ) : null}
        <SettingsSelect
          label="Chat context"
          value={settings.fulcraContext}
          options={[
            { value: "show", label: "Show Context in chats" },
            { value: "hide", label: "Hide Context" },
          ]}
          onValueChange={changeFulcraContext}
        />
        {content}
      </SettingsCard>
    </SettingsSection>
  );
}
const styles = StyleSheet.create((theme) => ({ message: { color: theme.colors.foregroundMuted } }));
