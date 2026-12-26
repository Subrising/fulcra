import { useRetainedPullRequestData } from "./pull-request/data";
import {
  pullRequestPanelPresentation,
  usePullRequestPanelDescriptor,
} from "./pull-request/descriptor";
import { Text, View } from "react-native";
import { StyleSheet } from "react-native-unistyles";
import { useTranslation } from "react-i18next";
import invariant from "tiny-invariant";
<<<<<<< HEAD
import { ArchitectureEntry } from "./architecture-entry";
=======
import { createLazyPanel } from "@/panels/lazy-panel";
import { PanelLoading } from "@/panels/panel-loading";
>>>>>>> refs/remotes/upstream/tags/v0.22.2
import { usePaneContext } from "@/panels/pane-context";
import { definePanel } from "@/panels/panel-registry";
import { useWorkspaceDirectory } from "@/stores/session-store-hooks";

// PullRequestContent pulls in the PR pane UI, so load it on first render rather than
// shipping it in the entry bundle.
const PullRequestContent = createLazyPanel(
  async () => (await import("@/panels/pull-request/content")).PullRequestContent,
  <PanelLoading testID="pull-request-panel-loading" />,
);

const CENTERED_PADDED_STYLE = {
  flex: 1,
  alignItems: "center",
  justifyContent: "center",
  padding: 16,
} as const;

function PullRequestPanel() {
  const { t } = useTranslation();
  const { workspace, target } = usePaneContext();
  const { serverId, workspaceId } = workspace;
  const cwd = useWorkspaceDirectory(serverId, workspaceId) ?? "";
  invariant(target.kind === "pull_request", "PullRequestPanel requires pull_request target");
  const prPane = useRetainedPullRequestData({ serverId, cwd }, "content");
  if (!cwd) {
    return (
      <View style={CENTERED_PADDED_STYLE}>
        <Text>{t("panels.file.directoryMissing")}</Text>
      </View>
    );
  }
  return (
    <View style={styles.root}>
      {prPane.prNumber !== null ? <ArchitectureEntry pullRequest={prPane.prNumber} /> : null}
      <PullRequestContent serverId={serverId} workspaceId={workspaceId} cwd={cwd} prPane={prPane} />
    </View>
  );
}

const styles = StyleSheet.create(() => ({ root: { flex: 1 } }));

export const pullRequestPanelRegistration = definePanel("pull_request", {
  component: PullRequestPanel,
  presentation: pullRequestPanelPresentation,
  useDescriptor: usePullRequestPanelDescriptor,
});
