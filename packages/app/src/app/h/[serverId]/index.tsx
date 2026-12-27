import { useState } from "react";
import { Redirect } from "expo-router";
import { effectiveFulcraStart, wasPluginPageShown } from "@/plugins/fulcra-start";
import { useAppSettings } from "@/hooks/use-settings";
import { useInstalledPlugins } from "@/plugins/registry";
import { buildPluginSurfaceRoute } from "@/plugins/routes";
import { useHostRouteServerId } from "@/navigation/host-route-context";
import {
  resolveHostIndexRoute,
  resolveWorkspaceSelectionStatus,
} from "@/navigation/host-runtime-bootstrap";
import { StartupSplashScreen } from "@/screens/startup-splash-screen";
import { useHasHydratedWorkspaces, useWorkspaceExists } from "@/stores/session-store-hooks";
import {
  useIsLastWorkspaceSelectionHydrated,
  useLastWorkspaceSelection,
} from "@/stores/navigation-active-workspace-store";

export default function HostIndexRoute() {
  const serverId = useHostRouteServerId();
  const [openStartPage] = useState(() => !wasPluginPageShown());
  const { settings, isLoading } = useAppSettings();
  const start = effectiveFulcraStart(settings.fulcraStart);
  const inbox = useInstalledPlugins().find(
    (plugin) => plugin.id === "fulcra-inbox" && plugin.serverId === serverId,
  );
  const workspaceSelection = useLastWorkspaceSelection();
  const isWorkspaceSelectionLoaded = useIsLastWorkspaceSelectionHydrated();
  const workspaceSelectionWorkspaceId =
    workspaceSelection?.serverId === serverId ? workspaceSelection.workspaceId : null;
  const hasHydratedWorkspaces = useHasHydratedWorkspaces(serverId);
  const workspaceSelectionExists = useWorkspaceExists(serverId, workspaceSelectionWorkspaceId);

  if (!serverId || !isWorkspaceSelectionLoaded || isLoading) {
    return <StartupSplashScreen />;
  }

  // The loading screen stays up until the target route paints; a redirect alone renders nothing.
  return (
    <>
      <StartupSplashScreen />
      <Redirect
        href={
          openStartPage && start !== null && inbox?.surfaces.some((screen) => screen.id === start)
            ? buildPluginSurfaceRoute(serverId, inbox.id, {
                kind: "surface",
                id: start,
              })
            : resolveHostIndexRoute({
                serverId,
                workspaceSelection,
                workspaceSelectionStatus: resolveWorkspaceSelectionStatus({
                  hasHydratedWorkspaces,
                  workspaceExists: workspaceSelectionExists,
                }),
              })
        }
      />
    </>
  );
}
