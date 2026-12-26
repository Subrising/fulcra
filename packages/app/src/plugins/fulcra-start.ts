import { buildNewWorkspaceRoute } from "@/utils/host-routes";

/**
 * "For you" (or Home) opens when the app starts. It must not open again after a person was on a plugin
 * page, or a phone with no history can only go back to it and never reaches the sidebar.
 */
let pluginPageShown = false;

export function markPluginPageShown(): void {
  pluginPageShown = true;
}

export function wasPluginPageShown(): boolean {
  return pluginPageShown;
}

/** Back from a plugin page. With no history it goes to a page that has the menu. */
export function closePluginPage(
  router: {
    canGoBack(): boolean;
    back(): void;
    replace(href: ReturnType<typeof buildNewWorkspaceRoute>): void;
  },
  serverId: string,
): void {
  if (router.canGoBack()) router.back();
  else router.replace(buildNewWorkspaceRoute({ serverId }));
}
