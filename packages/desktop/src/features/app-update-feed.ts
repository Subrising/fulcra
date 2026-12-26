import type { AppReleaseChannel } from "./app-update-types.js";

export interface AppUpdateRepository {
  owner: string;
  repo: string;
}

/**
 * The GitHub repository that publishes updates of this app. This fork publishes none. Do not put the
 * upstream repository here: the app would offer, and could install, upstream Paseo over Fulcra.
 */
const REPOSITORY: AppUpdateRepository | null = null;

/**
 * Configures an electron-updater instance for `releaseChannel`.
 *
 * Stable reads the latest GitHub release (`allowPrerelease = false`), which
 * never includes prereleases. Nightly reads per-Nightly `v*-nightly.*` GitHub
 * prereleases (`allowPrerelease = true`, `channel = "nightly"`). Neither allows
 * a downgrade, so switching from Nightly to Stable keeps the installed build
 * until a newer Stable ships.
 *
 * Applies properties in the required order: setting `channel` enables
 * downgrades inside electron-updater, so `allowDowngrade = false` must follow.
 */
export function configureAppUpdateFeed(
  updater: {
    setFeedURL(options: { provider: "github"; owner: string; repo: string }): void;
    allowPrerelease: boolean;
    channel: string | null;
    allowDowngrade: boolean;
  },
  releaseChannel: AppReleaseChannel,
  repository: AppUpdateRepository | null = REPOSITORY,
): void {
  // Without this, electron-updater reads the feed that the build wrote into app-update.yml.
  if (!repository) throw new Error("No update feed is configured.");
  const isNightly = releaseChannel === "nightly";
  updater.setFeedURL({ provider: "github", ...repository });
  updater.allowPrerelease = isNightly;
  // Setting the channel allows downgrades, so turn them off afterwards.
  updater.channel = isNightly ? "nightly" : "latest";
  updater.allowDowngrade = false;
}
