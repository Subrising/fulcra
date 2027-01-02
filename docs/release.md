# Release

All workspaces share one version and release together. Normal PRs merge into `main` at any time; each release builds in a short-lived release workspace.

## Two steps and safety boundaries

1. **Preparation** (reversible, on `release/vX.Y.Z` or `release/vX.Y.Z-beta.N`): resolve base and inventory, classify patch or minor, draft and approve changelogs, run the stable sanity check, run `npm run release:prep:<mode>`, push the release branch, open the unmerged reconcile PR, wait for `CI` and `Desktop Packages` on the release branch (never `main` CI), and complete [pre-release dependency checks](#pre-release-dependency-checks).
2. **Ship** (after explicit user approval): run `npm run release:push` to tag and push, merge the green reconcile PR after verifying it against the tag, and create the release heartbeat to track every gate to completion.

Rules for both steps:

<<<<<<< HEAD
Preparation is reversible and runs on the release branch before the user authorizes shipping.

1. Resolve the [release base](#release-base-and-source) and get the [release inventory](#release-inventory) approved when one applies.
2. Classify the diff from the previous stable release to the release source as patch or minor, then show the target version and rationale to the user.
3. Draft `CHANGELOG.md` and `CHANGELOG.zh-CN.md`, show the draft to the user, and wait for approval.
4. Run the [pre-release sanity check](#pre-release-sanity-check) for stable releases, and report any findings to the user.
5. Commit the approved changelog and any requested ACP update, then run `npm run format`, `npm run lint`, and `npm run typecheck`.
6. Run `npm run release:prep:<mode>` to create the `chore(release): cut <version>` commit without a tag.
7. Push `release/vX.Y.Z` or `release/vX.Y.Z-beta.N`.
8. Right after the push, open the unmerged [reconcile `main`](#reconcile-main) PR from `reconcile/vX.Y.Z` or `reconcile/vX.Y.Z-beta.N`, so its CI runs in parallel with the release branch's `CI` and `Desktop Packages`. Do not merge it during Preparation.
9. Wait for `CI` and `Desktop Packages` on the release branch to pass (never wait on `main` CI), and run the [pre-release dependency checks](#pre-release-dependency-checks) on the release commit. Because `release:prep:<mode>` updates `package-lock.json`, `CI`'s `quality` job verifies `nix/npm-deps.hash` on `release/**` branches and prints the exact `printf '%s\n' '<hash>' > nix/npm-deps.hash` command if stale.

### Ship

Ship starts after the user says "go ahead". Release builds build from the checked-out tag commit with local workspace packages, so none of them install `@getpaseo/*` from the public npm registry.

1. Run `npm run release:push` first to verify the clean release branch and push `vX.Y.Z` or `vX.Y.Z-beta.N`. For stable releases, start `Release Mobile` manually in EAS at the tagged commit.
2. Watch `NPM Release`. It publishes the seven `@getpaseo/*` packages through Trusted Publishing and checks npm visibility after publishing all packages.
3. Check the green [reconcile `main`](#reconcile-main) PR against the pushed tag, then merge it right after `npm run release:push` finishes, in parallel with npm publication and the release builds. Wait for its checks only if the tag check produced changes.
4. Create the release heartbeat immediately with `create_heartbeat` to track every ship step to completion.

### Sync gates

Wait until every gate below passes before deleting the remote release branch or reporting the release as shipped:

- All seven `@getpaseo/*` npm packages are visible on `latest` (stable). A beta publishes no npm packages.
- All tag-triggered GitHub Actions workflows are green (`NPM Release`, `Desktop Release`, `Android APK Release`, `Docker`, `Release Notes Sync`, and `Deploy App` for stable), and `Deploy Website` ran after stable publication.
- The GitHub Release is published and non-draft (marked prerelease for beta) with the synced changelog body, all macOS, Linux, and Windows assets, the Android APK asset, and all three channel manifests (`latest-mac.yml`, `latest-linux.yml`, `latest.yml` for stable; `beta-mac.yml`, `beta-linux.yml`, `beta.yml` for beta).
- For stable releases, EAS `Release Mobile` is green with all six build, distribution, screenshot, and review-submission jobs. Beta tags do not launch EAS iOS builds (`Release iOS Beta` is retired; early iOS builds ship through Nightly).
- The reconcile PR is merged into `main`.

Once all sync gates pass, delete the remote release branch (`git push origin --delete release/vX.Y.Z` or `release/vX.Y.Z-beta.N`), delete the heartbeat, and report the release as shipped.

Rules that apply to both steps:

- Last-minute changes always need approval. Every time.
- No code changes bundled into the changelog commit or the release commit. Code shims live in their own commit, reviewed on their own merits.
- A sanity-check finding is information, not a directive. The agent surfaces it; the user decides.
- Invoking a release skill is intent to start the flow, not blanket authorization to publish.
- An approval the user already gave covers what it names, such as an explicit PR selection or authorization to release autonomously. Do not ask for it again.
- If the user asks for a release preview, show the prospective changelog/release contents and answer questions, but do not commit, tag, publish, or run release commands until they explicitly authorize the release.

## npm Trusted Publishing setup

Before the first release using this workflow, configure each of `@getpaseo/highlight`, `@getpaseo/relay`, `@getpaseo/protocol`, `@getpaseo/client`, `@getpaseo/plugin`, `@getpaseo/server`, and `@getpaseo/cli` on npmjs.com:

1. Add a GitHub Actions trusted publisher with organization `getpaseo`, repository `paseo`, and workflow filename `npm-release.yml`.
2. Enable **Allow npm dist-tag** for the publisher.
3. Set publishing access to **Require two-factor authentication and disallow tokens**.
4. Publish within two days of adding the publisher, or recreate it before the first publish.

The tag push starts `NPM Release`. Rerun the failed workflow from GitHub Actions if publication fails. npm generates provenance for successful trusted publishes.

For manual Desktop or Android release runs, select the release tag as the workflow ref. The checked-out commit must match the workflow commit for the GitHub attestation. The Android attestation records the workflow that requested and downloaded the EAS build; it does not independently attest the EAS builder.

### Test Trusted Publishing with a canary

In GitHub Actions, open **NPM Release** and select **Run workflow** on `main`.
Choose `@getpaseo/highlight` or `all`, then run the workflow. The default suffix uses the run ID and attempt.
Set `dry_run` to preview publication without publishing. For a live run, verify provenance on npmjs.com.

To clean up, run `npm dist-tag rm <pkg> canary` for each published package.
Check [npm's unpublish policy](https://docs.npmjs.com/policies/unpublish/) before running `npm unpublish <pkg>@<version>`.
If npm does not permit removal, run `npm deprecate <pkg>@<version> "Canary test"` instead.

## Main stays open

Merge normal PRs into `main` at any time, including while a beta soaks or a release is being
finalized. Each release builds in a short-lived release workspace, and its published tag records
the shipped source.

## Choosing a path

The user decides when the changes on `main` warrant a release and how much risk it takes:

1. **Direct stable release** for a low-risk batch of polish and bug fixes. Stable desktop updates
   start with a 5% canary and ramp over 18 hours (see [Staged rollout](#staged-rollout-stable-channel)), and store
   review often takes about a day, with no guaranteed timing.
2. **[Nightly](#nightly)**, the way testers get changes early. It publishes `main` to desktop,
   npm, Android APK, and iOS TestFlight each night `main` has changed, with no release decision.
3. **Beta flow**, only when you need a manual prerelease desktop or Android APK build before
   promoting to Stable. Nightly replaced Beta for desktop, npm, and iOS TestFlight.

A beta follows these defaults, which the user can explicitly override:

- Soak a beta at least 24 hours before promotion. Soak longer for risky or breaking changes, or
  while feedback is open. Changes added in a later beta get their own soak; earlier soak time does
  not count for them.
- A follow-up beta carries regressions, fixes, and polish for what that beta delivers. Unrelated
  work on `main` and pre-existing bugs wait for a later release unless the user explicitly selects
  them.
- Promotion ships the tested beta's product content unchanged and does not pull from `main`.
  Adding a product change needs the user's explicit selection and a new beta, which soaks again.
- During a soak, ship urgent stable regressions and compatibility or provider model updates as a
  [stable hotfix](#release-base-and-source) from the latest stable tag. The beta keeps its own
  pace.

npm dist-tags are independent pointers:

- A stable release publishes to `latest`.
- A Nightly publishes to `nightly`.
- `beta` stays at the last beta it pointed to. `NPM Release` skips beta tags, and stable releases
  no longer move it. `public-docs/installation.md` documents the Stable and Nightly release tracks.
=======
- Last-minute changes always need approval.
- Never bundle code changes into changelog or release commits.
- Never move or force-push a `v*` tag, and never bump the version to retry a failed build.
- Never select a major version autonomously.

npm dist-tags are independent pointers:

- Stable publishes to `latest`.
- Nightly publishes to `nightly`.
- `beta` stays at the last beta it pointed to. `NPM Release` skips beta tags, `--beta` is retired in `scripts/publish-release-packages.mjs`, and stable releases do not move `beta`.
>>>>>>> refs/remotes/upstream/tags/v0.23.2

## Release base and source

| Release                                                  | Base                                                     | Changes on top               |
| -------------------------------------------------------- | -------------------------------------------------------- | ---------------------------- |
| Starting release: first beta of a line, or direct stable | `origin/main`, captured once                             | None                         |
| Follow-up beta                                           | Selected published beta tag, normally the series' latest | Approved commits from `main` |
| Promotion                                                | The beta tag being promoted                              | None by default              |
| Stable hotfix                                            | The latest appropriate stable tag                        | Approved commits from `main` |

1. Fetch `origin` with tags, create a Paseo worktree on `release/vX.Y.Z` (or `release/vX.Y.Z-beta.N`), and cherry-pick approved commits in `main` order with `git cherry-pick -x`.
2. When starting from an older tag, verify `.github/workflows/npm-release.yml` exists (`git cat-file -e HEAD:.github/workflows/npm-release.yml`); cherry-pick release tooling from `main` if missing.
3. Commit approved `CHANGELOG.md`, `CHANGELOG.zh-CN.md`, and any requested ACP catalog update (`npm run acp:version-drift:update`), run `format`/`lint`/`typecheck`, then run `npm run release:prep:<mode>` (updates `package-lock.json` and `nix/npm-deps.hash` check runs in `CI`).
4. Push `release/*` before tagging so `npm run release:push` does not trigger a second branch CI run.
5. Right after pushing `release/*`, branch `reconcile/vX.Y.Z` (or `-beta.N`) from current `origin/main` (not from `release/*`, because `scripts/reconcile-release.mjs` edits the current checkout) and open the unmerged reconcile PR using `npm run release:reconcile -- --ref origin/release/...`. At Ship, re-run with `--tag vX.Y.Z` after `release:push`; if `git status` is clean, merge in parallel with `NPM Release` and tag builds.

<<<<<<< HEAD
An explicit user instruction can select another base.

1. Fetch `origin` with tags and resolve the base to one commit.
2. Create the release workspace through Paseo MCP on a new branch from the base, named
   `release/vX.Y.Z` or `release/vX.Y.Z-beta.N` for the version being cut. `release:push` refuses
   `main` and any branch outside `release/*`.
3. Cherry-pick the approved commits in their `main` order with `git cherry-pick -x`, so each
   commit records the `main` commit it came from. Include the prerequisites the inventory listed.
   Resolve conflicts within the approved changes and report how. A resolution that needs new
   behavior is a scope addition: surface it for selection.
4. Commit the approved `CHANGELOG.md`, `CHANGELOG.zh-CN.md`, and any explicitly requested ACP
   catalog update on the release branch. Run `npm run format`, `npm run lint`, and
   `npm run typecheck`, then run `npm run release:prep:<mode>`. This checks the packages, bumps all
   workspace versions, generates stable F-Droid changelogs, updates `package-lock.json`, and creates
   `chore(release): cut <version>` without a tag.
5. Push the release branch (`git push -u origin HEAD`). Pushing any `release/**` branch triggers
   `CI` (all 21 jobs) and `Desktop Packages` (Linux user-namespace smoke) in their own concurrency
   groups, isolated from `main` traffic. Never wait on `main` CI, because `main` runs queue behind
   each other and a newer merge replaces the pending one.
   Open the [reconcile `main`](#reconcile-main) PR now so its CI runs in parallel with these two.
   Wait for both runs on the release branch commit to pass before shipping.
   Complete the [pre-release dependency checks](#pre-release-dependency-checks) on that commit.
   Pushing a `release/**` branch without a `v*` tag triggers no publish workflows.
6. After go-ahead, push the tag first with `npm run release:push` so remote builds start right away.
   Because the release branch is already pushed at `HEAD`, no second branch CI run starts, and only
   the tag release workflows run.
7. After `npm run release:push` finishes, merge the green [reconcile `main`](#reconcile-main) PR and create the release heartbeat. Watch `NPM Release` alongside the other release workflows.

When a release starts from an older tag, check for the npm workflow before pushing the release tag:

```bash
git cat-file -e HEAD:.github/workflows/npm-release.yml
```

If the check fails, cherry-pick the release publishing tooling from `main` onto the release branch before preparation and CI. The release tag must include the workflow and package repository metadata.

A stable hotfix can take the version a patch beta line would promote to, such as `0.13.3`
shipping while `0.13.3-beta.2` soaks. Never republish or reuse a shipped version. Continue the line
as the next unused patch beta, `0.13.4-beta.1`, from the tested beta tag. No `version:all:*` mode
computes that from a prerelease, so run `npm run release:check`, bump with
`npm version 0.13.4-beta.1 --include-workspace-root --no-git-tag-version && git commit -m "chore(release): cut 0.13.4-beta.1"`,
push the release branch for `CI` and `Desktop Packages`, and complete the
[pre-release dependency checks](#pre-release-dependency-checks) before shipping with
`npm run release:push`.
Record the tested beta tag as its source so its soak still counts for the unchanged content.

## Release inventory

When the user asks for a follow-up beta or a promotion, list what `main` has that the base does
not, then get the batch approved. There is no release label or queue.

1. Find the commits on `origin/main` whose patches are not in the base tag:

   ```bash
   git log --cherry-pick --right-only --no-merges --format='%h %s' <base-tag>...origin/main
   ```

   Patch equivalence recognizes commits already cherry-picked into the tag, so trust the tag
   content over PR state or branch names.

2. Present a short include/defer list. Link each PR and give one plain reason. List separately the
   prerequisites an included PR depends on and anything that adds scope beyond what the beta
   delivers. For each fix that shipped in a stable hotfix after the beta's base, confirm the beta
   preserves its behavior, directly or through a superseding change. List the missing ones for
   explicit selection; adding one to a promotion needs a new beta.
3. Wait for the user to approve the batch, unless an explicit selection or autonomous
   authorization they already gave covers it.

For a promotion, every item defaults to defer.

## Reconcile main

Open the reconcile PR during Preparation, right after pushing `release/vX.Y.Z` or `release/vX.Y.Z-beta.N`. Its CI takes about 30 minutes and npm publication takes about 5, so opening it at Ship would leave Ship waiting on CI. An unmerged PR changes nothing on `main`. Reconcile reads only the release branch commit, so it does not wait for the release branch's `CI` or `Desktop Packages`:

```bash
git fetch origin
git checkout -b reconcile/vX.Y.Z origin/main
npm run release:reconcile -- --ref origin/release/vX.Y.Z
```

Use `release/vX.Y.Z-beta.N` and `reconcile/vX.Y.Z-beta.N` for a beta. `--tag vX.Y.Z` reads a published tag instead, for a release that is already tagged.

`scripts/reconcile-release.mjs` updates the working tree without cherry-picking stale lockfile
hunks from the release base:

- Copies the release branch's `CHANGELOG.md` and `CHANGELOG.zh-CN.md` entries verbatim. A beta or promotion
  entry replaces the series beta entry on `main`. A stable hotfix on an older line is placed below
  any newer entries.
- Copies the generated F-Droid changelog files from the release branch for stable releases.
- Updates every `package.json` version and regenerates `package-lock.json` on top of current `main`
  only when the shipped version is newer than `main`'s version.
- Leaves unshipped work on `main` untouched and makes no claims about unshipped work in the
  changelog entry.

Commit and open the PR into `main`, but do not merge it during Preparation:

- If the release is cancelled, close the PR. `main` is untouched.
- If the release branch changes during Preparation, re-run `npm run release:reconcile -- --ref origin/release/vX.Y.Z` on the same branch and push to the same PR.
- At Ship, right after `npm run release:push` pushes the tag, run `npm run release:reconcile -- --tag vX.Y.Z` on the reconcile branch. A clean `git status` means the PR already matches the tag, so merge it in parallel with `NPM Release` and the tag builds. If it shows changes, push them and wait for the PR checks before merging.

Delete the remote release branch
(`git push origin --delete release/vX.Y.Z` or `release/vX.Y.Z-beta.N`) only after the reconcile PR
merges and every [sync gate](#sync-gates) passes. The tag is the record of shipped source, and
Paseo maintains no release track besides `main`.

## ACP catalog updates

ACP catalog work enters a release through an explicit user request:

- **Check ACP drift** — run `npm run acp:version-drift:check`. When drift exists,
  run `npm run acp:version-drift:update`, verify the catalog, and include the
  update in the local release-preparation commits.
- **Update ACP** — run `npm run acp:version-drift:update`, verify the catalog, and
  include the update in the local release-preparation commits.

The release authorization covers the requested ACP commit. It ships in the same
release push as the changelog and version commit.

## Release version decision

Every fresh release starts by classifying the full diff from the previous
stable to the resolved release source. The highest-impact change determines the
version:

- **Minor** — a user would experience the release as a significant upgrade. This
  includes substantial new workflows, providers, forges, platforms, integrations,
  or meaningful expansions of existing capabilities. Foundational internal work
  also qualifies when it materially changes reliability, performance,
  compatibility, deployment, or operation; diff size alone does not.
- **Patch** — fixes, polish, small enhancements, and reliability or performance
  improvements within existing capabilities. Follow-up corrections to a minor
  release are patches.

The release agent selects patch or minor during preparation and presents the
target version with the changelog for approval. Agents never select a major
version autonomously. A major release requires an explicit user instruction and
approval; Paseo remains on major version zero until that deliberate decision.

Version bumps are never used to retry a failed build. Retry the existing version
as described in **Fixing a failed release build**.

## Standard release (stable)

Before preparing a stable release on `release/vX.Y.Z`:

- Commit the approved `CHANGELOG.md`, `CHANGELOG.zh-CN.md`, and any requested ACP update.
- Run `npm run format`, `npm run lint`, and `npm run typecheck`, commit any resulting changes, and
  confirm the working tree is clean.
- Do not use a release command as a substitute for checking whether the current commit is ready.

```bash
# 1. Preparation (reversible): run checks and commit the version bump without tagging.
npm run release:prep:patch
# or:
npm run release:prep:minor

# 2. Push the release branch, then open the reconcile/vX.Y.Z PR into main (do not merge it).
git push -u origin HEAD
# Wait for CI + Desktop Packages on this commit and complete the pre-release dependency checks.

# 3. After go-ahead and green release-branch checks: push the tag first to start builds.
npm run release:push

# 4. Merge the green reconcile/vX.Y.Z PR and create the release heartbeat.
# Watch NPM Release and the other tag workflows.
```

`scripts/push-current-release-tag.mjs` refuses non-`release/*` branches, checks that `HEAD` matches `origin/release/*`, tags `HEAD` with `vX.Y.Z`, and pushes the tag. Because `HEAD` is already on the pushed release branch, no second branch CI run starts.

`scripts/publish-release-packages.mjs` publishes the seven `@getpaseo/*` packages in dependency-wave order:

1. Wave 1: `@getpaseo/highlight`, `@getpaseo/relay`, and `@getpaseo/protocol` (no `@getpaseo/*` dependencies).
2. Wave 2: `@getpaseo/client` (depends on `@getpaseo/protocol` and `@getpaseo/relay`).
3. Wave 3: `@getpaseo/plugin` (depends on `@getpaseo/client` and `@getpaseo/protocol`).
4. Wave 4: `@getpaseo/server` (depends on `@getpaseo/client`, `@getpaseo/highlight`, `@getpaseo/plugin`, `@getpaseo/protocol`, and `@getpaseo/relay`).
5. Wave 5: `@getpaseo/cli` (depends on `@getpaseo/client`, `@getpaseo/protocol`, and `@getpaseo/server`).

After publishing all packages, the script checks their direct version endpoints in parallel for up to 20 minutes. This avoids stale packument caches delaying the publish wave.

Start the GitHub release workflows manually. For stable releases, also start [Release Mobile](#mobile-builds-eas) in EAS.

Confirm that `npm view @getpaseo/cli dist-tags` shows `latest` at the shipped version before considering the stable release complete.

The Docker workflow builds images from the checked-out source tree on `main` as non-publishing checks (a running check finishes, and a newer merge replaces the pending one). Stable `vX.Y.Z` tag pushes publish `ghcr.io/getpaseo/paseo:X.Y.Z` and `ghcr.io/getpaseo/paseo:latest`; beta `vX.Y.Z-beta.N` tag pushes publish only `ghcr.io/getpaseo/paseo:X.Y.Z-beta.N` and never move `latest`.

The production relay is the Elixir service in [getpaseo/paseo-relay](https://github.com/getpaseo/paseo-relay), with its own deployment process. Paseo releases and pushes to this repository do not deploy it. The Cloudflare relay code and workflow in this repository are legacy and are not used in production.

**Stable means stable.** If the user says "stable" or "ship stable", do not ask whether they want a beta first. They picked stable; treat it as a direct stable release. Only run the beta flow when the user explicitly says "beta".

## Manual step-by-step

```bash
npm run typecheck            # Verify the exact commit you intend to release
npm run release:check        # Typecheck, build, dry-run pack
# Run exactly one approved version command (commits without tagging):
npm run version:all:patch
npm run version:all:minor
git push -u origin HEAD      # Trigger CI + Desktop Packages on release/vX.Y.Z
# Open the reconcile/vX.Y.Z PR into main now (do not merge it).
# Wait for CI and Desktop Packages and complete the pre-release dependency checks.
# After go-ahead:
npm run release:push         # Create tag vX.Y.Z on HEAD and push (starts release builds)
# In parallel right after release:push:
# Merge the green reconcile/vX.Y.Z PR and create the release heartbeat.
```
=======
**Hotfix version collision:** If a stable hotfix takes the version a patch beta line would promote to (for example `0.13.3` ships while `0.13.3-beta.2` soaks), continue the beta line on `0.13.4-beta.1` from the tested beta tag. Run `npm run release:check`, bump with `npm version 0.13.4-beta.1 --include-workspace-root --no-git-tag-version`, commit `chore(release): cut 0.13.4-beta.1`, push for CI, and ship with `npm run release:push`.
>>>>>>> refs/remotes/upstream/tags/v0.23.2

## Nightly

`.github/workflows/nightly.yml` builds `main` at 22:00 UTC (05:00 ICT) and publishes desktop, npm (`nightly` dist-tag), Android APK, GPUI experimental, and iOS TestFlight.

<<<<<<< HEAD
- **Off until enabled.** The cron runs only when the repository variable `NIGHTLY_PUBLISH` is
  `true`. A manual run defaults to `dry_run`, which plans the Nightly and writes its notes to the
  run summary without building or publishing.
- **Skips unchanged days.** When the newest Nightly that reached a platform already has `main`'s
  commit, the run publishes nothing. If an earlier iOS Nightly is still recorded under
  `pendingPlatforms.ios`, a quiet-day run still checks App Store Connect (`check_only=true`) and
  backfills newly approved builds without building. A Nightly that failed on every platform does not
  count: the next run builds again under a new version.
- **Version.** The next Stable patch plus `-nightly.YYYYMMDD.N`, for example
  `0.21.5-nightly.20261215.1`. It sorts after the Stable it follows and before the next Stable.
  `N` increases when a second build runs on the same UTC day.
- **One prerelease per Nightly.** Each Nightly publishes to its own GitHub prerelease tagged
  `v<version>` (for example `v0.21.5-nightly.20261215.1`), pointing at the exact Nightly commit.
  Creating the Nightly tag starts no production release workflows.
  Web and desktop Nightly exports declare the Nightly version with no native build numbers.
  Mobile Nightlies derive their native build numbers from the Nightly version; see
  [Version codes](android.md#version-codes).
  Desktop builds from before Nightly ignore `v*-nightly.*` because `electron-updater` skips
  prerelease channels other than `alpha` and `beta`. Current desktop builds read per-Nightly
  `nightly*.yml` manifests through `electron-updater`'s standard GitHub provider.
- **Record.** `nightly.json` on each Nightly release carries forward the history of Nightlies with
  each build's commit, the Stable it follows, its notes, `publishedAt`, and per-platform
  availability (including npm and iOS TestFlight state that lives outside GitHub Releases).
- **Notes.** Each Nightly lists the pull requests since the previous published Nightly and since
  the Stable it follows. A pull request cherry-picked onto the Stable line matches by PR number, so
  it is not listed as new. "First in Nightly" is the first time a platform offered a Nightly with
  that pull request.
- **Atomic Electron / non-blocking extras.** `nightly.yml` stages each Nightly as a draft release
  and runs `Desktop Release` (macOS, Windows, Linux), `gpui-macos`, `gpui-linux`, `NPM Release`,
  `Android APK Release` (Nightly mode), and EAS `Nightly iOS` (`packages/app/.eas/workflows/nightly-ios.yml`)
  in parallel. The draft promotes to a published prerelease only when all three Electron desktop
  platforms (`macos`, `windows`, `linux`) and their `nightly*.yml` manifests are present — so
  `electron-updater` never hits a 404 on a partial release. If an Electron platform fails, the
  release stays a draft and existing testers stay on the previous Nightly. Failures in GPUI,
  Android, iOS, or npm never block Electron publication. npm publishes under the `nightly` dist-tag.
- **Android Nightly.** `android-apk-release.yml` runs in Nightly mode when `nightly_version` is
  set: it skips `ensure-release`, stamps `PASEO_NIGHTLY_VERSION` and `PASEO_NIGHTLY_COMMIT` into
  the `nightly-apk` EAS profile (`PASEO_ANDROID_NIGHTLY=1`, package ID `sh.paseo.nightly`, app name
  **Paseo Nightly**, Firebase config secret `GOOGLE_SERVICES_FILE_NIGHTLY`), attests the APK, and
  uploads it as a workflow artifact. `scripts/nightly-publish.mjs` attaches
  `Paseo-<version>-android.apk` and `SHA256SUMS-<version>-android.txt` to that Nightly's
  `v<version>` release. Because the package ID is `sh.paseo.nightly`, Android testers run it
  side-by-side with Stable `sh.paseo`.
- **iOS Nightly.** `packages/app/.eas/workflows/nightly-ios.yml` triggers on `workflow_dispatch`
  only and never submits to App Store review. It builds under `nightly-ios` (`PASEO_IOS_NIGHTLY=1`,
  bundle ID `sh.paseo`) with pinned marketing version `0.999.0` and build number `YYYYMMDDNN`, and
  distributes to the existing `Paseo Beta` external TestFlight group with deterministic "What to
  Test" notes (`renderTestFlightChangelog`). `packages/app/fastlane/ios_review.rb` inspects review
  state before and after submission (`check_nightly_review`, `distribute_existing_nightly_build`,
  and `verify_nightly_beta_state`):
  - If a retry targets a build number already uploaded to App Store Connect as `PROCESSING` or
    `VALID` (not yet submitted), `nightly-ios.yml` skips rebuilding, waits for processing (up to
    60 minutes), and distributes that existing build to `Paseo Beta` instead of hitting
    `ITMS-90189`. Because `retry_version` checks out the Nightly's recorded commit, builds uploaded
    from commits predating `distribute_existing_nightly_build` still run the old preflight and
    should recover by planning a new Nightly (or running `distribute_existing_nightly_build` from
    `main`).
  - Builds approved immediately are recorded under `platforms.ios`.
  - Builds queued for Beta App Review are recorded under `pendingPlatforms.ios`, which counts as
    zero exposure on the website, notes, and retries until a later run backfills approval (or clears
    rejected/expired builds).
  - If a `0.999.0` build stays stuck in `WAITING_FOR_REVIEW`, run `nightly-ios.yml` manually with
    `replace_pending_review=true` to expire it before building a replacement.
  - `ios_review.rb` keeps `0.999.0` visible in `ios-review-status.yml` (`recent_ios_builds`
    defaults `exclude_nightly: false`). At the same time, `find_ios_builds` filters out
    `NIGHTLY_RESERVED_VERSION_PATTERN` (`*.999.*`), `wait_for_valid_build` and `submit_review`
    refuse Nightly versions, and `native-release-version.js` reserves minor `999`, so no iOS
    Nightly binary can ever be submitted to App Store review.
- **Provenance.** The desktop and Android build runs attest their files, and npm attaches provenance
  to the packages. Both name the commit of the run that built them. Each build run fails when its
  commit is not the Nightly's commit. The run plans from `main`'s head, not the older commit a
  scheduled run was queued at, so only a merge in the minute or two between planning and dispatch
  fails that night's builds. The next run includes the commit.
- **Retry.** Run the workflow with `retry_version` to finish missing platforms for a recorded
  Nightly (either completing a draft or attaching missing optional platforms to an already-published
  Nightly). Already-staged or published platforms are skipped. A retry reuses desktop and Android
  artifacts while GitHub retains them (7 days); otherwise it rebuilds while `main` is still at the
  Nightly's commit.
- **Linux AppImage.** Because each Nightly has its own GitHub release, Nightly Linux builds the
  same unversioned `Paseo-x86_64.AppImage` as Stable so `electron-updater` replaces it in place and
  preserves desktop shortcuts and `~/.local/bin/paseo` symlinks.
- **Pruning.** After publishing a new Nightly, `scripts/nightly-publish.mjs` deletes stale older
  Nightly drafts and prunes published Nightly releases beyond the newest **5** using
  `gh release delete <tag> --yes --cleanup-tag` (removing both the release and the git tag). This
  keeps at least 5 of the 10 slots in GitHub's `releases.atom` feed open for Stable and legacy Beta
  updaters.
- **Update mode.** A Nightly skips the staged rollout and the 24-hour cooldown. The user's
  Automatic updates setting still decides whether it downloads and installs.
- **GPUI Native (experimental).** `gpui-macos` (macOS arm64, Developer ID signed and notarized) and
  `gpui-linux` (Ubuntu 24.04 x64) build in parallel inside `.github/workflows/nightly.yml` from the
  exact Nightly commit. Successful builds are staged and uploaded into the same `v<version>` Nightly
  prerelease as `Paseo-GPUI-NATIVE-EXPERIMENTAL-macOS-arm64-<version>.dmg`,
  `Paseo-GPUI-NATIVE-EXPERIMENTAL-Linux-x64-<version>.tar.gz`, and
  `Paseo-GPUI-NATIVE-EXPERIMENTAL-SHA256SUMS-<version>.txt`. An unsigned macOS build or failed GPUI
  job never blocks Electron publication.
=======
- **Off until enabled:** The workflow runs only when repo variable `NIGHTLY_PUBLISH` is `true`. Use `dry_run` to plan without building.
- **Unchanged days:** Skips publishing when the newest Nightly already matches `main`'s commit. If `pendingPlatforms.ios` is set, a quiet-day run still calls App Store Connect (`check_only=true`) to backfill approved builds.
- **Tag isolation:** Version is next Stable patch plus `-nightly.YYYYMMDD.N`. Every `v*` release workflow excludes `!v*-nightly.*`, so Nightly tags never start production workflows.
- **Atomic Electron promotion:** Draft promotes to a published prerelease only when macOS, Windows, and Linux and their `nightly*.yml` manifests are all present. Failures in GPUI, Android, iOS, or npm never block Electron publication.
- **Android Nightly:** Uses `nightly-apk` (`sh.paseo.nightly`, secret `GOOGLE_SERVICES_FILE_NIGHTLY`), side-by-side with Stable `sh.paseo`.
- **iOS Nightly:** `packages/app/.eas/workflows/nightly-ios.yml` uses `nightly-ios` (`sh.paseo`), pinned marketing version `0.999.0` (reserved minor `999`, blocked from App Store review), and build `YYYYMMDDNN`, distributing to `Paseo Beta`.
  - If a retry targets a build already uploaded as `PROCESSING` or `VALID`, `distribute_existing_nightly_build` distributes it instead of rebuilding (`ITMS-90189`). Commits predating that helper still run the old preflight.
  - Builds queued for Beta App Review sit under `pendingPlatforms.ios` and count as zero exposure until approved.
  - If a `0.999.0` build sticks in `WAITING_FOR_REVIEW`, dispatch `nightly-ios.yml` with `replace_pending_review=true`.
- **Retry and provenance:** Dispatch with `retry_version` to finish missing platforms (reuses artifacts for 7 days; otherwise rebuilds while `main` stays on that commit). Each build fails if its commit does not match the Nightly commit.
- **Linux AppImage and pruning:** Linux keeps the unversioned `Paseo-x86_64.AppImage` so `electron-updater` preserves shortcuts and symlinks. `scripts/nightly-publish.mjs` prunes Nightly releases beyond the newest **5** to leave at least 5 of the 10 slots in GitHub's `releases.atom` feed open.
- **GPUI Native (experimental):** `gpui-macos` and `gpui-linux` upload into the same `v<version>` prerelease; failures never block Electron.
>>>>>>> refs/remotes/upstream/tags/v0.23.2

For the morning Stable decision, inspect `nightly.json` on the newest published Nightly for `platforms.<platform>.availableAt` (treat ~2-3 days on affected platforms as useful evidence; `pendingPlatforms.ios` counts as zero).

## Beta flow

Use the Beta flow only when you need a manual prerelease desktop or Android APK build before promoting to Stable. Early iOS builds ship through [Nightly](#nightly); manual `Release iOS Beta` is retired.

```bash
# 1. Preparation on release/vX.Y.Z-beta.N:
npm run release:prep:beta:patch  # or :minor, or :next

# 2. Push branch and open unmerged reconcile/vX.Y.Z-beta.N PR; wait for CI + Desktop Packages.
git push -u origin HEAD

# 3. After go-ahead:
npm run release:push

# Promote after soak (default 24h; no changes from main) on release/vX.Y.Z:
npm run release:prep:promote
git push -u origin HEAD
# Wait for CI + Desktop Packages, then:
npm run release:push
```

<<<<<<< HEAD
- Beta tags are published GitHub prereleases like `v0.1.41-beta.1`
- Betas publish no npm packages. `NPM Release` skips beta tags.
- The user-facing Stable and Nightly instructions, including the public TestFlight join link for the `Paseo Beta` group, live in `public-docs/installation.md` and its `zh-CN` pair. Update them when a release track is added or removed.
- Betas publish desktop assets and APKs for testing without submitting mobile builds to production stores. Manual `Release iOS Beta` (`release-ios-beta.yml`) is retired, so beta tags no longer launch EAS iOS builds.
- `release:prep:promote` + `release:ship` creates a fresh stable tag like `v0.1.41`; the final release never reuses the beta tag
- Desktop assets now come from the Electron package at `packages/desktop`
- Require the Linux artifact CI checks with both restricted and usable user namespaces to pass before publication; see [packaged desktop smoke](testing.md#packaged-desktop-smoke). Keep the installed-package and AppImage checks together.
- Betas still publish desktop assets with `beta*.yml` manifests. Desktop builds from before Nightly that are set to Beta read them. Without those manifests a beta prerelease would make those installs fail their update check. Current desktop builds read a stored Beta preference as Stable.
- **A beta series has one changelog entry.** Each beta folds into it and renames its heading to the new `## X.Y.Z-beta.N`, which `Release Notes Sync` mirrors into that prerelease body. Promotion renames it to the stable heading. See the Changelog policy section.
=======
- Betas publish no npm packages (`NPM Release` skips beta tags).
- Betas still publish `beta*.yml` manifests so pre-Nightly desktop builds set to Beta do not fail update checks.
- A beta series keeps one changelog entry; each beta rewrites it in place, and promotion renames it to the stable heading.
- Require both restricted and unrestricted Linux user-namespace smokes ([packaged desktop smoke](testing.md#packaged-desktop-smoke)) before shipping.
>>>>>>> refs/remotes/upstream/tags/v0.23.2

## Staged rollout and incidents

Stable desktop updates decide locally from `releaseDate` and `rolloutHours` in the manifests:

| Stage          | Rule                                                                                                  |
| -------------- | ----------------------------------------------------------------------------------------------------- |
| Canary         | First 8 hours (or half of `rolloutHours` if under 16): 5% admitted.                                   |
| Ramp           | From canary end to `rolloutHours` (18 default on tag push): linear 5% to 100%.                        |
| Check interval | At most once every 6 hours.                                                                           |
| Cooldown       | 24 hours after an update, skip paced releases.                                                        |
| Staged update  | Keep a downloaded update and skip a following paced patch release. Minor/major releases end the hold. |

- **Emergency flip (`rollout_hours=0`):** Wait for `finalize-rollout` to publish first (a draft has no tag, so early dispatch fails with `release not found`), then run:
  ```bash
  gh workflow run desktop-rollout.yml -f tag=vX.Y.Z -f rollout_hours=0
  ```
- **Slow down in place:** `gh workflow run desktop-rollout.yml -f tag=vX.Y.Z -f rollout_hours=72` preserves `releaseDate` (does not halt canary).
- **Halt a bad release:** Mark the last good release as latest (`gh release edit vX.Y.Z --latest`). Never rely on downgrades (`allowDowngrade` is `false`).
- **Fix a bad release:** Halt, ship the next patch, confirm `releases/latest` points to the fix, and **immediately flip the fix to `rollout_hours=0`**. Leaving a fix paced leaves affected installs stuck in their 24-hour cooldown or holding the bad staged update.
- **macOS system floor:** Keep `packages/desktop/electron-builder.yml` (`LSMinimumSystemVersion`, macOS marketing version `13`) and `scripts/merge-mac-manifest.mjs` (`minimumSystemVersion`, Darwin kernel version `22`) aligned. Do not copy the macOS version into the update manifest.

## Mobile builds (EAS)

<<<<<<< HEAD
For stable releases, start `Release Mobile` manually at the tagged commit. EAS runs both store builds.

- **Android (Play Store)** — EAS builds with profile `production` and auto-submits to the Play Store via `eas submit` (EAS-managed credentials). A Fastlane lane then replaces the store screenshots.
- **iOS (TestFlight + App Store)** — EAS builds with profile `production`, uploads once through a `testflight` job, distributes the build to the `Paseo Beta` external group with Beta App Review submission, and a Fastlane lane uploads the store screenshots and submits that same build for App Store review. When an earlier iOS version is already in Apple's review or release queue (`WAITING_FOR_REVIEW`, `IN_REVIEW`, `PENDING_APPLE_RELEASE`, `PENDING_DEVELOPER_RELEASE`, `PROCESSING_FOR_DISTRIBUTION`, `WAITING_FOR_EXPORT_COMPLIANCE`, or `ACCEPTED`), `submit_review` leaves it untouched, logs `IOS_REVIEW_SKIPPED` with the in-review version and the waiting TestFlight build, and exits `0` so `Release Mobile` stays green.
- **Android APK (GitHub Release asset)** — separate, via `.github/workflows/android-apk-release.yml`. This is the only Android-related workflow that lives in this repo.

EAS uses the local app version source: `packages/app/app.config.js` derives native version codes and build numbers from the package version (see [Version codes](android.md#version-codes)). Rebuilding the same tag produces the same native build number; if a store has already accepted a binary and you need a different binary, cut the next beta or patch instead of relying on EAS remote auto-increment.

`Nightly iOS` (`nightly-ios.yml`) runs only on `workflow_dispatch` from `nightly.yml` and never submits to App Store review. Manual `Release iOS Beta` (`release-ios-beta.yml`) is retired. Both `Release Mobile` and `Nightly iOS` distribute to the persistent `Paseo Beta` external group and submit for Beta App Review, so TestFlight testers receive both Nightlies and stable releases. Testers, the group, and required TestFlight test information are managed once in App Store Connect.

Stable iOS releases use one binary for two Apple review paths: Beta App Review for external TestFlight distribution and App Store review. [Apple says](https://developer.apple.com/help/app-store-connect/test-a-beta-version/invite-external-testers) the first submitted build requires a full TestFlight review; later builds for the same version might not. Do not assume a stable patch skips review.

All workflows in `packages/app/.eas/workflows` use only `workflow_dispatch`. A tag push starts none of them.
=======
Stable tags trigger `Release Mobile` (`packages/app/.eas/workflows/release-mobile.yml`) via the EAS GitHub app; there is no mobile-release workflow in `.github/workflows`. Check progress from `packages/app/` with `npx eas workflow:runs --json` and `npx eas workflow:logs <job-id> --all-steps --non-interactive`.

- **Green `submit_ios_for_review` trap:** When an earlier version is already in Apple's queue, `submit_review` leaves it untouched, logs `IOS_REVIEW_SKIPPED`, and exits `0`. Always read the log on green runs and report both versions to the maintainer.
- **Review recovery:** Use `npx eas workflow:run ios-review-status.yml`, `resubmit-ios-review.yml` (pass `replace_in_review=true` to replace an urgent hotfix), or `cancel-ios-review.yml -F expected_version=X.Y.Z`.
>>>>>>> refs/remotes/upstream/tags/v0.23.2

### Store screenshots

Committed exports live under `assets/store-screenshots/output/` (see [its README](../assets/store-screenshots/README.md)).

<<<<<<< HEAD
- **App Store:** `submit_review` uploads `output/apple/` and `output/apple-ipad/` to the version it submits, replacing that version's `en-US` screenshots. Apple ties screenshots to an app version, so a version that is already live keeps the ones it shipped with. `Resubmit iOS for App Store review` uploads them again.
  - When `submit_review` fails with `appStoreVersions … is not in valid state`, the reason is in the API error's `meta.associatedErrors`, which fastlane does not print. Read it with a `POST /v1/reviewSubmissionItems` against the version. A required age-rating question that Apple added, such as `socialMedia`, fails this way; answer it under App Information > Age Rating in App Store Connect, then resubmit.
- **Google Play:** `upload_android_screenshots` runs `fastlane android upload_screenshots` after `submit_android`. It replaces only the `en-US` phone and 10-inch tablet screenshots, never the listing text or changelogs, and skips images whose checksum already matches. The lane stages only `en-US`: supply uploads every locale folder in one edit, and Play rejects F-Droid locales such as `ja`, which fails the whole edit. `Upload Google Play screenshots` reruns the step for the current release without a rebuild.
- **F-Droid:** reads the same files as Google Play. `fastlane/metadata/android/en-US/images/phoneScreenshots/` and `tenInchScreenshots/` hold symlinks to the Google renders. `render.mjs` rewrites them on every render, so added or renamed panels reach Google Play and F-Droid as well.

Fastlane cannot use the Play key Expo stores for `eas submit`. The Play lane reads its own copy of the same service-account key from the `GOOGLE_PLAY_JSON_KEY` file secret in the EAS `production` environment, and that service account needs the Play Console permission **Manage store presence**.

### Watching mobile builds from the terminal

Use the EAS CLI from `packages/app/`:

```bash
cd packages/app

# Recent builds (newest first). Pipe to jq for status only.
npx eas build:list --limit 8 --non-interactive --json | jq '.[] | {platform, status, appVersion, gitCommitHash}'

# Recent EAS workflow runs. This is the source of truth for submit/review jobs.
npx eas workflow:runs --json | jq '.[] | {status, workflowName, trigger, gitCommitHash, startedAt, finishedAt}'

# Filter by platform.
npx eas build:list --platform ios --limit 5 --non-interactive --json
npx eas build:list --platform android --limit 5 --non-interactive --json

# Inspect a specific build.
npx eas build:view <build-id>

# Inspect the full release workflow, including distribute_ios, submit_android,
# and submit_ios_for_review.
npx eas workflow:view <workflow-run-id> --json

# Read submit/review job logs (also check for IOS_REVIEW_SKIPPED on green runs).
npx eas workflow:logs <workflow-job-id> --all-steps --non-interactive

# Stream logs for a build.
npx eas build:view <build-id> --json | jq '.logFiles[]'

# Check live App Store Connect review state + top 5 recent iOS TestFlight builds.
npx eas workflow:run ios-review-status.yml

# Submit a waiting TestFlight build once the review slot is free (default replace_in_review=false skips if still active).
npx eas workflow:run resubmit-ios-review.yml
# Or force-replace an in-flight review for an urgent iOS hotfix:
npx eas workflow:run resubmit-ios-review.yml -F app_version=0.18.1 -F app_build_version=18001999 -F replace_in_review=true

# Cancel an active in-flight iOS App Store review (pass expected_version to guard against version drift).
npx eas workflow:run cancel-ios-review.yml -F expected_version=0.18.0
```

A build's `gitCommitHash` must match the release tag commit. `status` walks through `NEW` → `IN_QUEUE` → `IN_PROGRESS` → `FINISHED` (or `ERRORED`/`CANCELED`). Check that the EAS workflow run uses the same commit and shows a manual trigger.

Once a build is `FINISHED`, EAS still has release-critical work to do: Android must submit to the Play Store, and iOS must distribute to the external TestFlight group with Beta App Review submission **and** submit the same build for App Store review. The release is not done until all platforms are on their way through the stores.

For the `Release Mobile` EAS workflow, these jobs must pass:

- `build_ios` — iOS binary built
- `distribute_ios` — iOS binary uploaded once, added to `Paseo Beta`, and submitted for Beta App Review
- `submit_ios_for_review` — iOS build submitted for App Store review via Fastlane
- `build_android` — Android store binary built
- `submit_android` — Android binary submitted to the Play Store
- `upload_android_screenshots` — Google Play screenshots replaced from the repo

Do not treat `build_ios: SUCCESS` or `distribute_ios: SUCCESS` as a completed iOS release. `submit_ios_for_review: FAILURE` means the iOS release is blocked even if the build is visible in TestFlight. Even when `submit_ios_for_review` passes, inspect its log with `npx eas workflow:logs <workflow-job-id> --all-steps --non-interactive` for `IOS_REVIEW_SKIPPED`. If App Store submission was skipped because an earlier version is already in flight, explicitly notify the maintainer with both the in-review version/state and the waiting TestFlight version/build so they can either let the current review finish and run `npx eas workflow:run resubmit-ios-review.yml` later, or replace it with `replace_in_review=true`.

To confirm the submission landed, inspect the EAS workflow with `npx eas workflow:view <workflow-run-id> --json`. App Store Connect (review state for the matching version/build) and the Play Console track are the final ground truth.

## Release completion and heartbeat

A release is in progress once the tag is pushed. Report it as shipped only after every applicable
[sync gate](#sync-gates) and completion checklist item passes.

Immediately after every beta, stable, or promotion tag push, create a heartbeat
that resumes the release in the current conversation. Create it automatically
with `create_heartbeat`. The heartbeat owns the release until it either reaches
the completion checklist or finds a failure that needs new user authority.

Each heartbeat checks the release tag commit, `CI` and `Desktop Packages` for the release branch,
every tag-triggered GitHub Actions run (`Desktop Release`, `Android APK Release`, `Docker`,
`Release Notes Sync`, and `Deploy App` for stable), `Deploy Website` after stable release
publication, npm dist-tags, the GitHub Release body and assets, desktop updater manifests, the
published Docker image, the applicable EAS workflow, the reconcile PR, and remote release branch
cleanup. Inspect the GitHub Release itself and confirm that the macOS, Linux,
Windows, and Android APK assets are present along with the channel manifests
(`latest-mac.yml`, `latest-linux.yml`, and `latest.yml` for stable;
`beta-mac.yml`, `beta-linux.yml`, and `beta.yml` for beta).

For stable releases, also confirm every required mobile build, external
TestFlight distribution, Beta App Review submission, and store submission job
for the release commit. Once the reconcile PR merges and every applicable checklist item passes,
delete the remote release branch (`git push origin --delete release/vX.Y.Z` or
`release/vX.Y.Z-beta.N`), delete the heartbeat, and report the release as shipped.

Pattern:

```jsonc
// mcp__paseo__create_heartbeat arguments
{
  "name": "vX.Y.Z release babysit heartbeat",
  "cron": "*/10 * * * *",
  "timezone": "UTC",
  "maxRuns": 120,
  "expiresIn": "24h",
  "prompt": "Resume the vX.Y.Z release babysit for commit <sha>. Check npm tags; CI and Desktop Packages on release/vX.Y.Z; every tag-triggered GitHub Actions run (Desktop Release, Android APK Release, Docker, Release Notes Sync, and Deploy App on stable) plus Deploy Website after release publish; the published GitHub Release body, expected desktop/APK assets, and channel manifests; the Docker image; the matching EAS workflow (Release Mobile on stable); and the reconcile PR into main. Completion requires every applicable checklist item. For stable, require build_ios, distribute_ios (Paseo Beta external distribution and Beta App Review submission), submit_ios_for_review, build_android, submit_android, and upload_android_screenshots to succeed, and inspect the submit_ios_for_review log for IOS_REVIEW_SKIPPED (if skipped, explicitly report both the in-review version and the waiting TestFlight build to the maintainer). If work is pending, wait for the next heartbeat. If a failure can be retried safely for the same version, follow the failed-release procedure; otherwise report the blocker. When every applicable completion-checklist item passes and the reconcile PR is merged, delete origin/release/vX.Y.Z, delete THIS heartbeat, report shipped, and stop.",
}
```

Run an immediate status check after creating the heartbeat. The heartbeat handles
later transitions and stops itself when the release is complete.

## Release notes on GitHub

The GitHub Release body is populated automatically by the `Release Notes Sync` workflow (`.github/workflows/release-notes-sync.yml`). It triggers on every `v*` tag push and on any push to `main` that touches `CHANGELOG.md`, then runs `scripts/sync-release-notes-from-changelog.mjs` to mirror the matching changelog entry into the release body. You don't need to write release notes on GitHub manually — keep `CHANGELOG.md` correct and the workflow will sync it. To force a re-sync, dispatch the workflow with the tag input.

## Website behavior

- The website download page defaults to GitHub's latest published **stable** release.
- Nightly builds are offered behind the Stable/Nightly switch on `/download` (`?channel=nightly`), never as the default. The switch appears once a published `v*-nightly.*` GitHub prerelease has desktop or Android assets.
- Desktop and Android Nightly links resolve directly from the published `v*-nightly.*` GitHub prereleases (`Paseo-x86_64.AppImage` on Linux, versioned installers on macOS/Windows/Android), while `npm` and `ios` status is enriched from `nightly.json` on the newest published Nightly release (`pendingPlatforms.ios` counts as unavailable until approved). "View changes" links directly to `https://github.com/getpaseo/paseo/releases/tag/v<newest>`. Homebrew, Play Store, App Store, Nix, and the Web section stay Stable-only.
- The default download target only moves when you publish the final stable release tag like `v0.1.41`.
- The public `/changelog` page renders `CHANGELOG.md` as-is, so the in-flight `-beta.N` entry shows there once it lands on `main` — that's intended, it's where beta users check what's coming. Only the **default download target** stays pinned to the latest stable; the download links read GitHub's releases API, not the changelog, so a `-beta.N` heading on top never affects them.
- The download page's "What's new" link deep-links the **minor group** anchor (`/changelog#release-0.3`), not the exact entry: the beta entry is renamed on each beta and on promotion, so the minor group remains the durable target. A version with no entry in the bundled changelog — a tag whose changelog commit hasn't redeployed the site yet — links the plain `/changelog` instead of a dead anchor.
- The website itself is deployed by `Deploy Website` (Cloudflare Workers), which redeploys on the `release: published` event emitted when a stable draft is published and on pushes to `main` that touch `CHANGELOG.md` or `packages/website/**`. Its job condition excludes beta prereleases.

## Fixing a failed release build

**NEVER bump the version to fix a build problem.** New versions are reserved for meaningful product changes (features, fixes, improvements). Build/CI failures are fixed on the current version.

If `NPM Release` fails after `npm run release:push` pushed the tag, fix the cause and rerun the failed workflow on the same tag. Do not move or force-push the `v*` tag, because `scripts/publish-release-packages.mjs` skips packages already visible on npm and resumes from the remaining packages. If a newer beta is already published, the script refuses an older beta retry to protect the `beta` dist-tag.

For a manual Desktop or Android rebuild, dispatch the workflow from the release tag. The workflow and checked-out commit must match the tag. A code fix on `main` does not change the tagged source.

For Docker-only retries, **do not push or force-push a `v*` release tag**.
Use the Docker workflow dispatch instead:

```bash
gh workflow run docker.yml \
  --ref main \
  -f paseo_version=X.Y.Z-beta.N \
  -f publish=true
```

This replaces `ghcr.io/getpaseo/paseo:X.Y.Z-beta.N` in place without touching
desktop, APK, or EAS release builders. The Docker exception is safe because the
dispatch runs from `--ref main` and uses the explicit `paseo_version`; it does
not check out or move the `v*` release tag.

To retry a failed non-Docker release workflow, push a retry tag on the commit
you want to build. Reusing the same tag name is expected: move it with
`git tag -f ...` and push it with `--force` so the workflow rebuilds the commit
you actually want.

A failed desktop build leaves the GitHub Release as a draft. `finalize-rollout`
uploads manifests from successful platforms before it fails. A later
single-platform retry reuses those manifests, stamps the complete set with one
release date, and publishes the draft. Use `desktop-vX.Y.Z` when more than one
platform failed. A `workflow_dispatch` rebuild with publishing enabled follows
the same path against the existing draft.

Prefer a tag push over `workflow_dispatch` when rebuilding desktop or APK
release assets. Prefer Docker workflow dispatch when rebuilding only the Docker
image.

The retry tag patterns below still work and remain the supported way to rebuild specific release targets:

```bash
# Desktop (all platforms)
git tag -f desktop-v0.1.28 HEAD && git push origin desktop-v0.1.28 --force

# Desktop (single platform)
git tag -f desktop-macos-v0.1.28 HEAD && git push origin desktop-macos-v0.1.28 --force
git tag -f desktop-linux-v0.1.28 HEAD && git push origin desktop-linux-v0.1.28 --force
git tag -f desktop-windows-v0.1.28 HEAD && git push origin desktop-windows-v0.1.28 --force

# Android APK
git tag -f android-v0.1.28 HEAD && git push origin android-v0.1.28 --force
```

This ensures the checkout ref matches the code you want built, with the fix included.

- Never move a `vX.Y.Z` or `vX.Y.Z-beta.N` tag. Use a new version for code changes that affect npm packages.
- `desktop-vX.Y.Z` rebuilds desktop for all desktop platforms only
- `desktop-macos-vX.Y.Z`, `desktop-linux-vX.Y.Z`, and `desktop-windows-vX.Y.Z` rebuild only that desktop platform
- `android-vX.Y.Z` rebuilds the Android APK release only

If you decide to publish a release without working desktop builds, inspect its
assets first, then publish it manually:

```bash
RELEASE_LOOKUP=$(node scripts/github-release.mjs --repo getpaseo/paseo --tag vX.Y.Z)
gh release view "$RELEASE_LOOKUP" --json isDraft,isPrerelease,assets
gh release edit "$RELEASE_LOOKUP" --tag vX.Y.Z --draft=false

# Keep a beta marked as a prerelease:
RELEASE_LOOKUP=$(node scripts/github-release.mjs --repo getpaseo/paseo --tag vX.Y.Z-beta.N)
gh release edit "$RELEASE_LOOKUP" --tag vX.Y.Z-beta.N --draft=false --prerelease
```

This bypasses the updater-manifest guarantee. Use it only when the release is
intentionally unavailable to desktop updater clients.

## Notes

- `version:all:*` bumps root, syncs workspace versions and `@getpaseo/*` dependency versions, and
  commits `chore(release): cut <version>` without creating a tag. `release:push` creates and pushes
  the tag atomically after release-branch CI passes.
- `release:push` refuses `main` and any branch outside `release/*`.
- The npm `version` lifecycle regenerates F-Droid changelog files from `CHANGELOG.md` for stable releases only (`npm run fdroid:changelogs`) and stages them, so the release commit and tag carry them. Betas are a no-op. A stable run **aborts the release** if `CHANGELOG.md` has no entry for the version being cut — commit the changelog entry first. See [docs/android.md](android.md) for why these files are generated per ABI.
- `release:prepare` refreshes workspace `node_modules` links to prevent stale types.
- `npm run dev:desktop` and `npm run build:desktop` target the Electron desktop package in `packages/desktop`.
- `NPM Release` runs `scripts/publish-release-packages.mjs` for the pushed tag. It skips versions already visible on npm, retries transient registry errors, and waits for registry propagation. `release:ship` and `release:ship:beta` run `release:push`.
- The website uses GitHub's latest published release API for download links, so published beta prereleases do not replace the stable download target.

## Changelog format

Release notes depend on the changelog heading format. The heading **must** be strictly followed:

```
## X.Y.Z - YYYY-MM-DD
## X.Y.Z-beta.N - YYYY-MM-DD
```

No prefix (`v`), no extra text. `Release Notes Sync` matches the `## X.Y.Z` (or `## X.Y.Z-beta.N`) line for the pushed tag to extract the version. A malformed heading breaks the release-notes sync for that tag.

`CHANGELOG.md` on `main` is also what the app's **What's new** sheet fetches and renders, so the file is a shipped product surface, not just a release input. `##` starts a release and `###` starts a section; the app reads section titles from the document, so renaming or adding one needs no app change. Content between the release heading and the first `###` is the release's [highlights](#changelog-highlights). The What's new sheet, the website changelog and the GitHub release body show the highlights and keep the sections collapsed behind one control: Show all changes in the app and on the website, and an All changes `<details>` block that `Release Notes Sync` writes into the release body, so the file itself never needs HTML. A release with nothing before its first `###` shows its sections. Older entries that open with summary paragraphs are treated as highlights. The app, the website and the release scripts each parse the file with their own code, and installed apps keep the parser they shipped with, so those two heading rules are fixed: new kinds of content go inside the highlights or a section as Markdown, never behind a new heading level or marker. `scripts/test-support/changelog-structure.json` holds the cases all three parsers are tested against; change a structure rule there first. Everything under a section is rendered as Markdown: prose, lists, links, inline code, fenced code, block quotes, tables, and images. Raw HTML does not render — the shared Markdown parser runs with `html: false`, so a `<video>`, `<iframe>` or `<embed>` tag reaches the reader as visible markup. Keep media out of the changelog, or link to it. A GitHub callout renders as a block quote with its `[!NOTE]` marker still in the text. A release entry is what a user reads on a phone the moment they are offered the update — write it for them.

## Changelog policy

- `CHANGELOG.md` holds stable releases and at most one entry for the current beta series.
- The first beta of a version inserts a top entry like `## 0.1.60-beta.1 - YYYY-MM-DD`.
- Each subsequent beta rewrites that entry in place: the heading becomes the new beta number and date, and the body describes the full change from the previous stable release to this beta. Never add a second beta entry.
- The entry announces changes and leaves setup steps, click paths, migration notes, configuration keys, hedges and edge cases to product docs. The headline change is the first highlight. [Changelog conciseness](#changelog-conciseness) and [Changelog ordering](#changelog-ordering) hold the rules.
- The entry is a list of changes, not of PRs. When a later beta reverts, reworks, or follows up on something an earlier beta added, rewrite the bullet to the current behavior or delete it. A stable user never saw the earlier beta behavior, so fixes to it are not "Fixed" bullets.
- Anything that already shipped to stable through a patch release on an older line stays out of the beta entry.
- Stable promotion renames the entry to `## 0.1.60 - YYYY-MM-DD` after a final review.

Older prerelease bodies on GitHub keep the notes they were synced with; `Release Notes Sync` only writes the release whose tag matches the top entry.

## Changelog translations

`CHANGELOG.zh-CN.md` holds the Chinese notes for `paseo.sh/zh-CN/changelog`. Only the website reads it; the app's **What's new** sheet, GitHub release bodies and F-Droid read `CHANGELOG.md`.

- The release agent writes the Chinese entry in the changelog commit, after the English entry is approved. Every beta that rewrites the English entry rewrites the Chinese one too, and promotion renames both. `packages/website/e2e/i18n.spec.ts` fails CI on the release commit when any entry has no current translation.
- A translated entry uses the English heading unchanged: `## X.Y.Z - YYYY-MM-DD`. The website uses it only while the version and date both match the English entry. Otherwise it shows that release whole in English under a notice. Delete Chinese entries whose English entry was renamed.
- Keep the English highlights, sections, bullets and links one to one. Section titles: Added 新增, Improved 改进, Changed 变更, Fixed 修复, Security 安全, Breaking 破坏性变更, Plugins 插件, Notes 说明. Wording follows [website-i18n.md](website-i18n.md#chinese-style).

## Changelog ownership

- **The agent running the release writes the changelog entry — beta or stable.** The release context and final wording stay with that agent.
- **Commit history is only an index of the changes. Never draft the changelog from commit subjects or diffs alone.** For every PR in the release range, read the full PR description and every issue it links to before deciding what changed, why users care, or how changes should be grouped. Use the implementation only to verify the resulting understanding.
- Every entry, beta or stable, is drafted from the previous stable release to the release source. For a later beta, read the PRs since the previous beta tag, then rework the existing entry so each bullet still describes current behavior. Review the result against the changelog policy below, show it to the user, and wait for approval before committing it.

## Changelog wording

The changelog is shown on the Paseo homepage. Each bullet is a compact factual record of
product behavior that changed.

- **Name the exact change.** Prefer `Added <capability>`, `Removed <behavior>`,
  `Changed <behavior>`, or `Fixed <failure> when <condition>`.
- **Keep the scope exact.** A conditional bug is not a general reliability problem. Do not
  broaden one failure into claims that Paseo is now faster, smoother, responsive, or reliable.
- **Use concrete product and runtime terms.** Git polling, persisted cache, provider catalog,
  and WebSocket reconnects can identify the affected behavior. Component names, internal
  modules, code symbols, and implementation techniques cannot: omit `WorkingIndicator`,
  `reconcileAndEmitWorkspaceUpdates`, remounts, memoization, and controlled inputs.
- **State the consequence only when the change itself is unclear.** Keep the condition that
  makes the consequence true. Do not replace a precise change with a broad benefit claim.
- **Do not invent context.** Mention an upgrade, platform, workload, or user action only when
  the PR or linked issue establishes that scope.

| Avoid                                                        | Write                                                 |
| ------------------------------------------------------------ | ----------------------------------------------------- |
| Paseo stays responsive with many idle Git workspaces         | Removed periodic Git polling for idle workspaces      |
| Incompatible saved app data no longer crashes after upgrades | Fixed crash when persisted cache was incompatible     |
| Splitting layouts no longer remounts the active agent        | Fixed scroll position resetting when splitting a pane |
| Mobile model selector is faster and more straightforward     | Added search to the mobile model selector             |

Test each bullet against the source PR and issue: can a reviewer point to the exact behavior
that changed, the failure that was fixed, or the capability that was added? If the bullet only
claims a general improvement, rewrite it with the concrete change.

- **Use the entry's release scope.** Include changes within the matching range in **Changelog scope**.
- **Collapse internal iterations within that scope.** Present a feature added and fixed in one range as working.
- **Cut low-signal entries.** "Toolbar buttons have consistent sizing" is too granular. Combine small polish items or drop them.

## Changelog conciseness

An entry announces what changed. Product docs own setup, navigation, migration and edge cases, and the PR link leads to the rest. These rules apply to highlights and section bullets.

- **No instructions.** Cut setup steps, click paths, configuration keys, flags and migration notes. "Open a provider's settings from Settings, setup, or the model picker" is a click path. "Existing goose settings and sessions carry over to the bundled plugin" is a migration note.
- **One warning for a breaking requirement.** When the update stops something working until the user acts, state the requirement in one short sentence after the announcement, and link the product doc that has the steps: "Requires [Antigravity CLI 1.5.0 or later](https://paseo.sh/docs/supported-providers/antigravity)." Nothing else earns a second sentence.
- **No hedges or exception clauses.** Cut "when needed", "for eligible models", "on hosts where…", "except…", "with a hint shown when…" and "across common install shapes". Keep the condition that triggers a fixed failure, as in `Fixed <failure> when <condition>`.
- **The shorter bullet is still true.** When a change reaches only some providers, platforms or file types, name what it covers in the sentence's own words: "update supported CLIs" where one provider has no update command, "Markdown previews and source views" where HTML previews on iOS are left out, "by default" where an explicit interrupt still replaces the turn. Do not widen the claim to remove a clause.
- **State the outcome and stop.** Say what the user gets. Leave out queues, snapshots, caches, timeouts, LAN/WAN topology, TLS handshakes and IPC.

Each row is from the first draft of 0.17.1:

| Avoid                                                                                                                                                                                                                                                     | Write                                                                                             |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Open a provider's settings from Settings, setup, or the model picker to update supported CLIs and watch their output                                                                                                                                      | Update supported CLIs from the app                                                                |
| Use Antigravity CLI 1.5.0 or later on the daemon host, and include `acp` if you override its command                                                                                                                                                      | Requires Antigravity CLI 1.5.0 or later                                                           |
| Reports and notifications from other agents arrive in order when the current turn ends instead of interrupting it. An interrupt or your own prompt carries earlier queued messages in the same turn, and Stop holds queued messages until the next prompt | By default, messages from other agents wait for the current turn to end                           |
| Changed worktree teardown to keep the worktree when the command exceeds one minute or the `worktree.teardownTimeoutMs` limit in `paseo.json`                                                                                                              | Changed worktree teardown to keep the worktree when the command times out                         |
| Fixed file views losing their scroll position when switching Preview and Source, except HTML previews on iOS                                                                                                                                              | Fixed Markdown previews and source views losing their scroll position when switching between them |

Section bullets also follow these limits:

- **One sentence per bullet, max.** A second sentence is documentation. Cut it.
- **No trailing periods.** Bullets are list items, not prose. Drop the period at the end of every bullet, including the period inside any bolded lead-in. `**Configurable terminal scrollback**` not `**Configurable terminal scrollback.**`.
- **One line per bullet.** If a bullet wraps to three lines in a narrow column, it's too long.
- **Split bullets that pack multiple distinct changes.** If a bullet uses "and", "plus", a comma list, or an em-dash to chain several independent improvements, break them into separate bullets — even when they share a theme or author. One bullet = one user-facing change.
- **Attribution follows the split.** When you split a dense bullet, move each PR/author to the bullet it belongs to. Never duplicate the same PR across multiple bullets.

## Changelog highlights

Every release entry leads with highlights: the changes a user would name first when asked what is
new. They are a list above the first `###` section, ranked as
[Changelog ordering](#changelog-ordering) describes. The sections below are the full record; a
reader who stops after the highlights should have missed nothing they would ask about.

```markdown
## 0.16.0 - 2026-11-20

- **Undo workspace archive:** Restore an archived workspace with Undo or Cmd/Ctrl+Z. ([#8904](https://github.com/getpaseo/paseo/pull/8904))

### Added
```

- **The lead-in names what is new in four words at most.** Bold it, colon inside the bold. A reader
  who sees only the bold words should know what this release added or changed. A category lead-in
  such as `**Polish:**` gathers several related changes.
- **The lead-in is not a place or something Paseo already had.** A device, screen or area names
  where the change landed. A feature name that was true of the last release hides the news: Paseo
  already had keyboard shortcuts, so the lead-in says they now work on mobile.
- **One short sentence says the plain thing.** Write what a user would tell a friend: Paseo now
  shows the background tasks an agent is running. Leave out the conditions and mechanics that make
  it true. A second sentence is only for a
  [breaking requirement](#changelog-conciseness).
- **Describe the new behavior, not the old one.** Say what is faster or better now, and do not
  dwell on how slow or broken it was before. A number is welcome as a short aside after the new
  behavior is stated: seconds, a percentage, a multiple.
- **Do not list what a sentence already covers.** After "the same shortcuts as desktop", naming
  five of them adds nothing. Keep a list only when it sets the scope, such as the providers a
  feature works with.
- **Sentences end with periods, and the attribution follows the last one.**
  [Changelog wording](#changelog-wording) and [Changelog conciseness](#changelog-conciseness)
  apply.
- **A highlight replaces the section bullets it covers.** A PR appears once in an entry, so its
  attribution moves to the highlight.
- **A highlight is something a user would name.** Everything else stays a section bullet. A patch
  release still has one: the change it ships for.
- **Fixes are routine and stay in `### Fixed`.** Do not add a summary of fixes. A fix, or a group
  of related fixes, becomes a highlight only when it passes the same test as a feature, and then
  it is written as what works now: `**Fewer reconnects on return:**`.

| Avoid                                                                                      | Write                                                                               |
| ------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------- |
| `**iPad and touch screens:**`                                                              | `**Touch-sized tablet controls:**`                                                  |
| `**Hardware keyboard shortcuts:**`                                                         | `**Keyboard shortcuts on mobile:**`                                                 |
| When an agent ends its turn while shells it started are still running, a pill lists them   | Paseo now shows the background tasks an agent is running                            |
| A diff no longer waits 4 to 40 seconds behind worktree scans                               | Opening Changes shows the file tree right away, and diffs load about 6 times sooner |
| The same shortcuts as desktop: command center, file picker, new workspace, workspace jumps | The same shortcuts as desktop, including your custom bindings                       |

Before showing a draft, read only the bold lead-ins top to bottom. Each one must answer "what is
new?" without its description, and each must outrank the one below it.

## Changelog attribution

Every changelog bullet must credit contributors and link to the PR(s) that delivered the change. This is not one-PR-per-line — a single bullet describes a user-facing change and may reference multiple PRs.

Format: append `([#123](https://github.com/getpaseo/paseo/pull/123) by [@user](https://github.com/user))` at the end of each bullet. For changes spanning multiple PRs or contributors:

```markdown
- Voice mode now works on tablets with proper microphone permissions. ([#210](https://github.com/getpaseo/paseo/pull/210), [#215](https://github.com/getpaseo/paseo/pull/215) by [@alice](https://github.com/alice), [@bob](https://github.com/bob))
```

Rules:

- **Always link the PR number** as `[#N](https://github.com/getpaseo/paseo/pull/N)`.
- **Always link the contributor's GitHub profile** as `[@user](https://github.com/user)`.
- **One bullet = one user-facing change**, regardless of how many PRs went into it. Group related PRs on the same bullet.
- **De-duplicate contributors.** If the same person authored multiple PRs in one bullet, list them once.
- **Only credit external contributors.** Skip attribution for [@boudra](https://github.com/boudra). The changelog credits community contributions — core team work is the default.
- **Credit the commit author, not the PR opener.** A maintainer often opens a PR that lands work authored by someone else (cherry-pick, rebase of a contributor's branch, manual extraction from a stacked PR). The squash commit preserves the original commit's author, but `gh pr view N --json author` returns the PR opener — using that field will silently mis-credit the work to the maintainer (and then the "skip @boudra" rule drops the attribution entirely). Always resolve attribution from commit authors.

  Use this command to get the GitHub logins for each PR:

  ```bash
  gh pr view N --json commits --jq '[.commits[].authors[].login] | unique | .[]'
  ```

  This returns every distinct GitHub login that authored or co-authored a commit in the PR. Use those logins for attribution. Fall back to `gh pr view N --json author` only if the commits command returns nothing (which should not happen for merged PRs).

  When listing PR numbers, `git log --cherry-pick --right-only --no-merges --format='%H %s' v<previous>...<release-source-sha> | grep -E '\(#[0-9]+\)$'` pulls the PR number out of squash commit subjects and skips commits the previous stable already shipped as cherry-picks.

## Changelog ordering

Rank highlights by how much of a user's day the change touches: how many users get it, and how
often they meet it. Put every highlight in one of four groups, then order each group by the same
question.

1. **New capabilities.** Something a user could not see or do in the last release:
   `Background tasks`, `Plugin sidebar views`.
2. **Everyday things that got better.** Speed, steadiness and polish in what users already do
   every session: `Faster diff loading`, `Polish`.
3. **Changes for part of the audience.** They need a particular device, provider or setup:
   `Keyboard shortcuts on mobile`, `Touch-sized tablet controls`.
4. **Small conveniences and highlighted fixes.** A user is glad to find them and would not update
   for them: `Undo workspace archive`, `Fewer reconnects on return`. Fixes are routine, so one
   that earned a highlight still follows everything new or improved.

- **The headline change goes first, whatever its group.** It is the change the release is announced
  with. 0.17.1 leads with `Antigravity approvals and history`, which needs one provider. The groups
  rank everything after it.
- **Reach decides before kind.** A new capability that needs a hardware keyboard is in group 3.
- **Rank the whole list in one pass.** The order you collected the pull requests in, the alphabet
  and the order of the sections below are not rankings.
- **Show the groups with the draft.** List each highlight under its group when you ask for
  approval, so the maintainer corrects the test and not one position.
- **A maintainer's note that a change is big moves that change up.** It does not rank the changes
  it names against each other, and it does not lower the ones it leaves out.
- **A correction to one highlight is a correction to the test.** Work out which group or question
  you got wrong, rank every highlight again, and then edit the file. Moving only the named item
  leaves the same mistake in the others.

Order sections as `Breaking`, `Security`, `Added`, `Improved`, `Changed`, `Plugins`, `Fixed` (omitting empty sections) so `Security` and `Plugins` stay visible above a long `Fixed` list.

Bullets within each section (Added, Changed, Fixed) follow this order:

1. **User-facing features and changes first** — things users will notice, want to try, or that change their workflow.
2. **Quality-of-life improvements** — polish, performance, smoother interactions.
3. **Internal/infra changes last** — only include if they have a tangible user benefit (e.g. "faster startup" is user-facing even if the fix was internal).
=======
- **App Store:** On `appStoreVersions ... is not in valid state`, fastlane hides the reason. Read `meta.associatedErrors` via `POST /v1/reviewSubmissionItems` (commonly a new required age-rating question such as `socialMedia`).
- **Google Play:** Uses `GOOGLE_PLAY_JSON_KEY` in the EAS `production` environment (separate from Expo's `eas submit` key, requires **Manage store presence**). Fastlane stages only `en-US` because Play rejects F-Droid locales such as `ja` and fails the entire edit.
- **F-Droid:** Shares Google Play's images through symlinks rewritten by `render.mjs`.

## Fixing a failed release build

- **Docker-only retries:** Never push or force-push a `v*` tag (it rebuilds desktop, APK, and EAS). Dispatch `docker.yml` manually from a ref whose `package.json` matches `paseo_version`; see [docker/README.md](../docker/README.md#building-locally-and-publishing).
- **Non-Docker retries:** Force-move the target retry tag onto the fixed commit: `desktop-vX.Y.Z`, `desktop-macos-vX.Y.Z`, `desktop-linux-vX.Y.Z`, `desktop-windows-vX.Y.Z`, or `android-vX.Y.Z`.
- **NPM Release failures:** Fix the cause and rerun on the same tag. Do not move the `v*` tag; `scripts/publish-release-packages.mjs` skips already-visible versions.
- **Manual draft publish:** Editing `--draft=false` directly bypasses updater-manifest guarantees; use only when the release is intentionally unavailable to desktop updaters.

## Changelog contract and policy

- **Strict heading format:** `## X.Y.Z - YYYY-MM-DD` or `## X.Y.Z-beta.N - YYYY-MM-DD` (no `v`, no extra text). `Release Notes Sync` matches this line verbatim.
- **What's new parser contract:** `CHANGELOG.md` is a shipped product surface parsed by installed apps (`html: false`). Only `##` (release) and `###` (section) are fixed heading levels. Keep raw HTML out of entries; change structure rules in `scripts/test-support/changelog-structure.json` first.
- **Chinese translation:** `CHANGELOG.zh-CN.md` must match the English heading verbatim (version and date) or the website shows English. Follow [i18n.md#chinese-style](i18n.md#chinese-style). CI fails on missing current translations.
- **Source and attribution:** Read every PR description and linked issue in the release range (never commit subjects alone). Credit commit authors via `gh pr view N --json commits --jq '[.commits[].authors[].login] | unique | .[]'`, not the PR opener. Skip `@boudra`.
- **Highlights and bullets:** Order sections `Breaking`, `Security`, `Added`, `Improved`, `Changed`, `Plugins`, `Fixed`. Rank highlights across four groups: (1) new capabilities, (2) everyday improvements, (3) audience-specific changes, (4) small conveniences and rare fixes. Section bullets stay one line, one change, no trailing periods, no setup instructions or hedges.
- **Scope:** Every entry (beta, promotion, direct stable) covers `previous stable -> release source`.
>>>>>>> refs/remotes/upstream/tags/v0.23.2

## Pre-release dependency checks

Run on Linux x64 against the release commit before shipping beta or stable:

1. Review version, URL, and integrity changes in `git diff <previous-release-tag> HEAD -- package-lock.json`.
2. Run `npm ci` and `npm audit signatures`. See [Dependency signature audit](development.md#dependency-signature-audit) for `EMISSINGSIGNATUREKEY` cache failures.

## Pre-release sanity check

For **stable** releases only, inspect `git diff <latest-release-tag>..<release-source-sha>` for breaking wire-contract changes, old-app-to-new-daemon compatibility, and regressions. Surface findings to the user before shipping.

## Completion checklist

Create a release heartbeat via `create_heartbeat` immediately after `npm run release:push` and delete it (plus `origin/release/...`) only after every applicable item passes.

### Beta release

- [ ] Base and approved inventory match [Release base and source](#release-base-and-source); patch/minor version approved
- [ ] Every PR and linked issue in the range read; single `## X.Y.Z-beta.N - YYYY-MM-DD` entry and `CHANGELOG.zh-CN.md` approved and committed
- [ ] `npm run release:prep:beta:patch` / `:minor` / `:next` committed on `release/vX.Y.Z-beta.N`; branch passed `CI` and `Desktop Packages`; unmerged reconcile PR opened; pre-release dependency checks passed
- [ ] After go-ahead, `npm run release:push` pushed `vX.Y.Z-beta.N`; reconcile PR checked against tag and merged; heartbeat created
- [ ] `Desktop Release`, `Android APK Release`, `Docker` (versioned beta tag only, `latest` unchanged), and `Release Notes Sync` are green
- [ ] GitHub prerelease is published with changelog body, macOS/Linux/Windows/APK assets, and `beta-mac.yml`, `beta-linux.yml`, `beta.yml`
- [ ] `origin/release/vX.Y.Z-beta.N` and release heartbeat deleted

### Stable release (or promotion)

- [ ] Pre-release sanity check completed and findings surfaced; patch/minor version and base/inventory approved (promotions ship soaked beta unchanged unless overridden)
- [ ] Every PR and linked issue in the range read; strict `## X.Y.Z - YYYY-MM-DD` entry and `CHANGELOG.zh-CN.md` committed; `format`, `lint`, and `typecheck` green on clean tree
- [ ] `npm run release:prep:patch` / `:minor` / `:promote` committed on `release/vX.Y.Z`; branch passed `CI` and `Desktop Packages`; unmerged reconcile PR opened; pre-release dependency checks passed
- [ ] After go-ahead, `npm run release:push` pushed `vX.Y.Z`; reconcile PR (with F-Droid changelogs) checked against tag and merged; heartbeat created
- [ ] All seven `@getpaseo/*` npm packages show `latest` at the new stable (`beta` stays untouched; npm Beta publication is retired)
- [ ] `Desktop Release`, `Android APK Release`, `Docker` (versioned and `latest`), `Release Notes Sync`, `Deploy App`, and `Deploy Website` are green
- [ ] GitHub Release is published with changelog body, macOS/Linux/Windows/APK assets, `latest-mac.yml` (with current `minimumSystemVersion`), `latest-linux.yml`, and `latest.yml`
- [ ] EAS `Release Mobile` is green (`build_ios`, `distribute_ios`, `submit_ios_for_review` checked for `IOS_REVIEW_SKIPPED`, `build_android`, `submit_android`, `upload_android_screenshots`)
- [ ] `origin/release/vX.Y.Z` and release heartbeat deleted
