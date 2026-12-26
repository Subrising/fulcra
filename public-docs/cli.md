---
<<<<<<< HEAD
title: CLI reference
description: "Fulcra CLI reference: manage projects, workspaces, agents, plugins, scripts, schedules, daemons, and permissions from your terminal."
nav: CLI reference
order: 35
category: Orchestration
=======
title: The CLI
description: Target daemons, workspaces, and agents from the terminal, format machine-readable output, and script multi-agent workflows with the Paseo CLI.
nav: The CLI
order: 30
category: Automate
>>>>>>> refs/remotes/upstream/tags/v0.22.3
---

# The CLI

<<<<<<< HEAD
The Fulcra CLI lets you manage agents from your terminal. It's the same interface exposed by the daemon's API, so anything you can do in the app you can do from the command line.

> **Agent orchestration:** You can tell coding agents to use the Fulcra CLI to spawn and manage other agents. Fulcra recognizes the calling agent, so CLI-created workers get the same workspace and parent defaults as MCP-created workers.

## Quick reference
=======
`paseo` is the command-line interface to a Paseo daemon. Use it to run and monitor agents from a terminal, write shell scripts, and let coding agents orchestrate other agents.

Running `paseo` with no arguments starts onboarding (`paseo onboard`). Passing an existing directory path such as `paseo .` or `paseo ~/dev/my-app` opens that directory in Paseo Desktop. Run `paseo --help` or `paseo <command> --help` for inline usage, or use the [CLI commands reference](/docs/reference/cli) for every command and flag.
>>>>>>> refs/remotes/upstream/tags/v0.22.3

```bash
paseo ls                                        # List active agents
paseo run --provider codex "fix the flaky test" # Start an agent and wait for it
paseo logs <agent-id> --tail 20                 # Read curated timeline output
paseo status                                    # Check local daemon status
```

## Context and targets

Every daemon-connected command resolves a target daemon, a workspace when needed, and any resource identifiers you pass on the command line.

### Selecting a daemon

Pass the [global options](/docs/reference/cli#global-options) `--home <path>` or `--host <target>` before or after the command name to choose which daemon runs the command. When you omit both flags, the CLI checks `PASEO_HOME` and `PASEO_HOST`, then falls back to `~/.paseo`.

| Selectors                                   | Daemon targeted                                             |
| ------------------------------------------- | ----------------------------------------------------------- |
| `--home <path>`                             | Local daemon home, overriding `PASEO_HOME` and `PASEO_HOST` |
| `--host <target>`                           | Explicit endpoint, overriding `PASEO_HOME` and `PASEO_HOST` |
| Both flags or conflicting duplicate flags   | Fails with `TARGET_AMBIGUOUS`                               |
| Only `PASEO_HOME` or only `PASEO_HOST`      | The configured local home or endpoint                       |
| Both `PASEO_HOME` and `PASEO_HOST`, no flag | Fails with `TARGET_AMBIGUOUS`                               |
| Neither flag nor environment variable       | Default local home, `~/.paseo`                              |

Local-only commands (`onboard`, `start`, `daemon run`, `daemon config`, and `daemon set-password`) reject `--host` and ignore `PASEO_HOST`.

The `--host` option and `PASEO_HOST` accept any standard Paseo daemon endpoint:

| Endpoint format             | Example                                      |
| --------------------------- | -------------------------------------------- |
| `host:port`                 | `devbox:6767` or `100.64.0.12:6767`          |
| `ws://` or `wss://`         | `wss://paseo.example.com/ws`                 |
| Unix socket or Windows pipe | `/run/paseo/daemon.sock` or `\\.\pipe\paseo` |
| `ssh://`                    | `ssh://deploy@build-box?daemonPort=6767`     |
| Relay pairing offer URL     | `https://app.paseo.sh/#offer=...`            |

Relay pairing connections allow up to 90 seconds for the initial handshake. If the target daemon requires authentication under its [access and permissions](/docs/server/access-and-permissions) configuration, set `PASEO_PASSWORD` in your environment or add `?password=...` to an `ssh://` URI. Local commands targeting `--home` connect over the user-private owner IPC socket and do not require `PASEO_PASSWORD`.

### Workspace placement

When you run `paseo run`, the CLI picks the target workspace in this order:

1. `--new-workspace local|worktree` creates a separate local or worktree-backed workspace for the run, overriding `PASEO_AGENT_ID` and `PASEO_WORKSPACE_ID` (cannot be combined with `--workspace`).
2. `--workspace <id>` selects an existing workspace explicitly.
3. `PASEO_AGENT_ID`, validated against the target daemon: when an agent running inside Paseo invokes `paseo run` against its own daemon without `--new-workspace` or `--workspace`, the new agent starts as its subagent in the caller's workspace. Passing `--workspace <id>` or `--new-workspace` places that subagent in the requested workspace while keeping its parent link. If the command targets a different daemon via `--host` or `--home`, `PASEO_AGENT_ID` does not match on that daemon and is ignored.
4. `PASEO_WORKSPACE_ID`, set inside workspace terminals and agent sessions to the current workspace ID.
5. Otherwise, `paseo run` creates a new local workspace for `--cwd` (or the current directory).

Workspace-scoped commands such as `paseo script` and `paseo terminal` accept `--workspace <id>` to disambiguate directories that hold multiple workspaces. `paseo workspace setup`, `rename`, and `archive` take the workspace ID as a positional argument.

### Resolving IDs

Identifier matching depends on the resource type:

- **Agents**: match a full UUID, an unambiguous case-insensitive ID prefix, or an exact or partial agent title. Ambiguous prefixes or titles fail without making changes.
- **Terminals**: match an exact terminal ID, an unambiguous case-insensitive ID prefix, or an exact or partial terminal name.
- **Connected hosts (`paseo host`)**: require the exact `registrationId` (such as `hst_...`), never the host label.
- **Workspaces, projects, schedules, and usage reports**: require the exact ID returned by their `ls` or `create` commands.

Titles and labels can change or collide, so scripts should capture and pass full IDs.

## Machine-readable output and scripting

Most commands print human-readable tables by default. Use the global output flags to produce stable data for shell scripts and pipelines:

| Flag                               | Behavior                                  |
| ---------------------------------- | ----------------------------------------- |
| `-o, --format <table\|json\|yaml>` | Select output format (`table` by default) |
| `--json`                           | Alias for `--format json`                 |
| `-q, --quiet`                      | Print minimal output (resource IDs only)  |
| `--no-headers`                     | Omit header rows from table output        |
| `--no-color`                       | Disable ANSI color codes                  |

To enforce structured output from an agent run, pass `--output-schema` to `paseo run` with either a JSON Schema file path or an inline JSON Schema object. The command prints only the validated JSON payload to stdout and cannot be combined with `--no-wait`.

Capture an agent ID, wait for completion, verify that it reached `idle`, and inspect the result:

```bash
agent_id=$(paseo run --provider codex --no-wait -q --title api-tests "run the API test suite and fix failures")
status=$(paseo wait "$agent_id" --json | jq -r '.status')
if [ "$status" = "idle" ]; then
  paseo logs "$agent_id" --tail 10
else
  echo "Agent stopped with status: $status" >&2
  exit 1
fi
```

Stream live timeline entries as newline-delimited JSON (NDJSON):

```bash
paseo attach "$agent_id" --json | jq -r '.type'
paseo logs "$agent_id" -f --json | jq -c 'select(.type == "tool_call")'
```

In streaming JSON mode, status notices go to stderr so stdout stays valid NDJSON.

Validate a structured verdict in a loop:

```bash
verdict=$(paseo run --provider claude \
  --output-schema '{"type":"object","properties":{"passed":{"type":"boolean"},"summary":{"type":"string"}},"required":["passed","summary"],"additionalProperties":false}' \
  "verify that all unit tests pass and summarize any remaining failures")

echo "$verdict" | jq -e '.passed == true' >/dev/null
```

## Exit codes

| Code                 | Meaning                                                                                                                                                                                   |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `0`                  | Command succeeded. `paseo usage` also exits `0` when individual usage reports are unavailable or failed.                                                                                  |
| `1`                  | Command failed because of invalid arguments, an ambiguous or missing target, an unreachable daemon, or a blocked action such as `PROJECT_REMOVE_BLOCKED` or a non-forced archive warning. |
| Supervisor exit code | `paseo daemon run` stays attached in the foreground and exits with the supervisor process's exit code.                                                                                    |

Errors are written to stderr. Commands that use the structured error renderer format errors as JSON when `--json` is set, while commands such as `paseo attach` write plain-text errors. Commands handle closed stdout pipes (`EPIPE`, such as `paseo ls | head -n 1`) cleanly without raising an uncaught error.

## Common workflows

### Run an agent and wait for completion

Use [`paseo run`](/docs/reference/cli#paseo-run) to start an agent with a chosen provider and model, [`paseo wait`](/docs/reference/cli#paseo-wait) with `--json` to verify the agent reached `idle` (rather than `permission`, `timeout`, or `error`), and `paseo logs` to inspect its final output:

```bash
agent_id=$(paseo run --provider codex/gpt-5.4 --no-wait -q "audit error handling in src/api")
status=$(paseo wait "$agent_id" --timeout 300 --json | jq -r '.status')
if [ "$status" = "idle" ]; then
  paseo logs "$agent_id" --tail 20
else
  echo "Agent stopped with status: $status" >&2
  exit 1
fi
```

<<<<<<< HEAD
From a human shell, `paseo run` reuses an active workspace for the current directory or the explicit `--cwd` directory. It creates a local workspace when no match exists. Use `--workspace <id>` to select a workspace when several share the directory. Use `--new-workspace local|worktree` to create a separate workspace.

Worktree creation accepts `--worktree-mode branch-off|checkout-branch|checkout-pr` plus the matching `--new-branch`/`--base`, `--branch`, or `--pr-number`/`--forge` options. Use `--worktree-slug` to choose the managed directory slug.

When an existing Fulcra agent runs the same command, Fulcra recognizes it through `PASEO_AGENT_ID`. Without explicit placement, the new agent becomes its subagent in the same workspace. `--workspace` can place that subagent elsewhere without changing its parent.

Use `--output-schema` to return only matching JSON output. You can pass a schema file path or an inline JSON schema object. This mode cannot be used with `--no-wait`.

Add `--json` to include the agent ID: `{"agentId":"...","output":{"summary":"..."}}`. Without `--json`, stdout contains only the schema result. The agent ID also appears on stderr.

By default, `paseo run` waits for completion. Use `--no-wait` to return immediately while the agent keeps running, the same flag `paseo send` takes.

The old `run --background` and `-d` aliases still mean `--no-wait`. They are deprecated, hidden
from help, and print a warning to stderr. Use `--no-wait` in scripts. Workspace visibility is
selected separately with `workspace create --background`; this release does not repurpose
`run --background`.

## Projects

Register the current directory as a project, then list the projects known to the daemon:

```bash
cd ~/dev/my-app
paseo project create
paseo project ls
```

Use the project ID from `paseo project ls` to rename, reset, or delete a project:

```bash
paseo project rename <project-id> "My app"
paseo project rename <project-id> --reset
paseo project delete <project-id>
```

`--reset` restores the name derived from the project directory. Deleting a project archives its active workspaces and removes the project from Fulcra. It does not delete the project directory.

For a local daemon, `paseo project create [path]` defaults to the current directory and resolves relative paths on the CLI machine. When you use the global `--host` option or `PASEO_HOST`, provide a path that the target daemon can access:

```bash
paseo --host devbox:6767 project create /srv/repos/api
```

The remote daemon interprets that path on its own machine. See [Workspaces](workspaces.md) for how projects group working directories and sessions.

## Workspaces

Create a workspace independently when you want to prepare its files before starting an agent:

```bash
paseo workspace create --isolation local --path ~/dev/my-app --title main

paseo workspace create \
=======
### Launch work in an isolated worktree

Use [`paseo workspace`](/docs/reference/cli#paseo-workspace) to create a worktree-backed workspace from `origin/main` so an agent edits files without touching your active branch, then launch it inside that workspace with [`paseo run`](/docs/reference/cli#paseo-run):

```bash
ws_id=$(paseo workspace create \
>>>>>>> refs/remotes/upstream/tags/v0.22.3
  --isolation worktree \
  --path ~/dev/my-app \
  --mode branch-off \
  --new-branch feat/oauth-cleanup \
  --base origin/main \
  -q)

paseo run --provider codex --workspace "$ws_id" "simplify OAuth token validation and run focused tests"
```

### Target a remote host over SSH

Target a remote [`paseo daemon`](/docs/reference/cli#paseo-daemon) directly over SSH, or register it as a persistent connected host on your local daemon with [`paseo host`](/docs/reference/cli#paseo-host):

```bash
paseo --host ssh://deploy@build-box ls
paseo host add ssh://deploy@build-box --label build-box --meta role=ci
paseo host ls --json
```

### Schedule a recurring task

Use [`paseo schedule`](/docs/reference/cli#paseo-schedule) to launch a fresh agent every 30 minutes:

```bash
paseo schedule create --every 30m --provider codex --cwd ~/dev/my-app "Check CI status and summarize failures"
```
<<<<<<< HEAD

Add `--forge <name>` to PR checkout when Fulcra cannot infer the forge from the source checkout. See [Git worktrees](worktrees.md) for setup hooks and services.

## Terminals

Use the workspace ID when multiple workspaces share a directory:

```bash
paseo terminal create --workspace <workspace-id> --name Development
paseo terminal ls --workspace <workspace-id> --json
paseo terminal send-keys <terminal-id> -l "echo ready"
paseo terminal send-keys <terminal-id> Enter
paseo terminal capture <terminal-id>
paseo terminal kill <terminal-id>
```

Creation defaults to the workspace directory. Add `--cwd <absolute-path>` to change the process directory while keeping that workspace as the owner. Unknown and archived workspace IDs fail.

Without `--workspace`, creation opens the project at `--cwd` or the current directory and reuses its oldest active workspace. Listing without `--workspace` filters by `--cwd` or the current directory and can include multiple workspaces. `ls --all` lists every terminal on the host and cannot be combined with directory or workspace filters.

Create and list results include `id`, `name`, `cwd`, and `workspaceId`. Use `--json` for structured output and the global `--host` option to target another daemon. These commands require a host that supports the [workspace terminal API](sdk/reference.md#clientterminals); older hosts return an update message.

## Workspace scripts

List, start, and stop the scripts configured in a workspace's `paseo.json`:

```bash
paseo script ls
paseo script start web
paseo script stop web
```

By default, Fulcra selects the workspace whose directory is the current directory. Pass `--cwd <path>` to select a different directory, or `--workspace <workspace-id>` when a directory has multiple workspaces. Use the global `--host` option to target another daemon. These commands also accept standard output options such as `--json`.

The output includes each script's lifecycle and supervised terminal ID. Services also include their assigned port, proxy URL, and health. See [Git worktrees](worktrees.md#scripts-and-services) for `paseo.json` configuration.

## Plugins

> **Trust every plugin you add.** `paseo plugin add` and `paseo plugin install` mean “I trust this codebase.” Plugin server code and Git preparation commands run unsandboxed with the daemon user's access on the daemon host; client contributions run inside Fulcra. Dependencies and future updates are part of that decision. With the global `--host` option, commands run on the remote daemon host.

Create and manage trusted plugins on a daemon:

```bash
paseo plugin init ./plugin
paseo plugin install ./plugin
paseo plugin add owner/slug
paseo plugin add git:owner/repository
paseo plugin add https://gitlab.com/group/repository.git --ref main
paseo plugin add git:owner/monorepo:plugins/review
paseo plugin ls [id]
paseo plugin update my-plugin
paseo plugin update --all
paseo plugin reload my-plugin
paseo plugin logs my-plugin
paseo plugin disable my-plugin
paseo plugin enable my-plugin
paseo plugin remove my-plugin
```

`paseo plugin reload <id>` reports the result of the reload itself: it waits while the daemon stops
and starts the plugin, however long that takes, and it queues behind the daemon's other plugin work.
Cancelling the command or losing the connection does not stop the daemon's work, and no listing or
log entry settles what a cancelled reload did — the [Plugin reference](/docs/plugins/reference)
covers those interim states. Running the reload again is what reports the result: it waits behind the
outstanding one, then stops and starts the plugin once more.

Bare `owner/slug` installs a reviewed registry listing. Use `git:owner/repository` for GitHub
source, or `./plugin` for a local directory. Append `:<directory>` for a plugin in a monorepo.

`paseo plugin ls [id]` does not contact the remote. `paseo plugin logs <id>` returns the
plugin's recent daemon-side stdout and stderr. Add `--json` for structured entries, or run
`paseo --host <target> plugin logs <id>` for another daemon. See the
[Plugin reference](plugins/reference.md) for installation, trust, lifecycle, and log-retention
behavior.

## Listing agents

```bash
paseo ls                    # Non-archived agents in active workspaces
paseo ls -a                 # Also include archived agents
paseo ls -g                 # Non-archived agents across all workspaces
paseo ls -a -g --json       # All agents, including archived, as JSON
paseo ls --background       # Also include agents in background workspaces
```

## Streaming output

Use `paseo attach` to stream an agent's output in real-time:

```bash
paseo attach abc123   # Attach to agent (Ctrl+C to detach)
```

Agent IDs can be shortened, `abc` works if it's unambiguous.

## Sending messages

Send follow-up tasks to a running or idle agent:

Use the recipient's agent ID from `paseo ls`, or [copy it from the agent's tab](orchestration-workflows.md#send-a-prompt-to-another-agent).

```bash
paseo send <id> "now run the tests"
paseo send <id> --image screenshot.png "what's wrong here?"
paseo send <id> --no-wait "run this task"
paseo send <id> --behavior interrupt "stop and do this instead"
```

Agent-originated sends (`PASEO_AGENT_ID` set) default to steering the running turn. Other sends default to interrupting it. Use `--behavior steer` or `--behavior interrupt` to override the default. Steering uses the same fallback as the client: if steering is unavailable, the running turn is interrupted and replaced.

## Viewing logs

```bash
paseo logs <id>                  # Full timeline
paseo logs <id> -f               # Follow (streaming)
paseo logs <id> --tail 10        # Last 10 entries
paseo logs <id> --filter tools   # Only tool calls
```

## Waiting for agents

Block until an agent finishes its current task:

```bash
paseo wait <id>
paseo wait <id> --timeout 60   # 60 second timeout
```

Useful in scripts or when one agent needs to wait for another.

## Schedules

Run an agent on a cron schedule. The CLI also accepts simple cadence presets and compiles them to cron. See [Schedules from the CLI](schedules-cli.md) for the full reference.

```bash
paseo schedule create --every 30m --cwd ~/dev/my-app "Continue the refactor and leave a note."
paseo schedule ls
paseo schedule pause <id>
```

## Permissions

Agents may request permission for certain actions. Manage these from the CLI:

```bash
paseo permit ls                # List pending requests
paseo permit allow <id>        # Allow all pending for agent
paseo permit deny <id> --all   # Deny all pending
```

## Agent modes

Change an agent's operational mode (provider-specific):

```bash
paseo agent mode <id> --list   # Show available modes
paseo agent mode <id> bypass   # Set bypass mode
paseo agent mode <id> plan     # Set plan mode
paseo agent detach <id>        # Make a subagent top-level
```

Detaching is an explicit lifecycle action, not a creation flag. The agent keeps running; only its relationship to its parent changes.

## Daemon management

Define an instance once, then start its saved configuration:

```bash
paseo daemon config set daemon.listen 127.0.0.1:6799 --home ~/paseo-test
paseo daemon config set daemon.relay.enabled false --home ~/paseo-test
paseo daemon start --home ~/paseo-test
paseo project ls --home ~/paseo-test
paseo daemon restart --home ~/paseo-test
paseo daemon stop --home ~/paseo-test
```

`start` runs in the background and reports the actual listening address and supervisor PID. It accepts only home selection and `--timeout <seconds>` (default 600). If waiting times out, the supervisor remains running: use the printed status, log, and stop instructions. A worker that exits before becoming ready makes startup fail.

`restart` requests a replacement worker from the existing supervisor. It rereads the file and retains the supervisor's original environment and arguments. Success confirms a different ready worker, following a changed address for a home target. It never starts a stopped daemon or refreshes the supervisor binary. A timeout reports whether the request was acknowledged; it does not prove why reconnection failed.

`stop --home` waits for that local supervisor to exit. On POSIX it signals the supervisor without contacting a TCP endpoint. On Windows it uses the ready daemon's shutdown RPC; an unbound instance requires explicit `--force`. `--force` permits forced process-tree cleanup after the graceful timeout (default 15 seconds). `stop --host` only reports **shutdown requested**; remote process exit is not verified. A service manager may start another instance after the captured supervisor exits.

`status` separates local supervisor state, its published endpoint, the configured address, and RPC reachability. A stopped home is never probed at its configured address. An unbound live supervisor is **not ready**. If an authenticated local connection remains open but status details time out, the result stays `reachable` with a note explaining the unavailable details. Worker and provider fields are omitted. An explicit `--host` query still fails when its status request fails.

`reload` validates the file, applies runtime-safe changes, and reports `appliedPaths`, `restartRequiredPaths`, and `overrideControlledPaths`. It never implicitly restarts. Use `--json` or `--format yaml` for structured results. An older host lacking the capability reports that it needs an update.

The root aliases `start`, `status`, `restart`, `reload`, and `pair` use the same commands as `daemon`. Root `run` and `stop` remain agent operations.

### Foreground deployments and migration

Use environment overrides with the foreground deployment command:

```bash
PASEO_LISTEN=127.0.0.1:6799 PASEO_RELAY_ENABLED=false paseo daemon run --home ~/paseo-test
```

It stays attached until the supervisor exits or you cancel, without a readiness timeout. Worker restart retains these launch inputs. Stop and relaunch the deployment to change them. If the home already has a live supervisor, `run` returns `already_running` without owning or launching a foreground process.

Managed `start` ignores inherited daemon-setting overrides, including `PORT`, `PASEO_LISTEN`, relay, voice, and web UI settings. It preserves provider credentials and executable/runtime controls. `start --foreground` is removed; use `daemon run`. Former start/restart configuration flags such as `--port`, `--no-relay`, and `--web-ui` fail before side effects, with the corresponding `config set` migration. See [configuration edits](configuration.md#apply-changes).

### Select one daemon

Every daemon-connected CLI command accepts global `--home` or `--host`, before or after the command. A home selects a local supervisor's published endpoint; a host selects an explicit endpoint. There is no configured-address or default-port fallback.

| Selectors                                  | Result                                                 |
| ------------------------------------------ | ------------------------------------------------------ |
| `--home`                                   | That local home, overriding both environment selectors |
| `--host`                                   | That endpoint, overriding both environment selectors   |
| Both flags, or conflicting duplicate flags | `TARGET_AMBIGUOUS`                                     |
| Only `PASEO_HOME` or only `PASEO_HOST`     | The corresponding target                               |
| Both environment selectors, without a flag | `TARGET_AMBIGUOUS`                                     |
| Neither                                    | Default local home, `~/.paseo`                         |

Local-only `start`, `daemon run`, `config`, `onboard`, and `set-password` reject explicit `--host` and ignore `PASEO_HOST`. Endpoint operations retain TCP, Unix socket, Windows pipe, SSH, and pairing-offer transports. A host-side CLI controlling a container needs `--host` or `PASEO_HOST`.

## Hub

```bash
paseo hub login [url]          # Approve and store organization-scoped CLI access
paseo hub init                 # Create and optionally deploy a starter trigger here
paseo hub connect [url]        # Enroll this daemon using CLI access
paseo hub projects             # List legacy projects in the authenticated organization
paseo hub status               # Show the current Hub relationship
paseo hub permissions list     # Show what this Hub may do on this daemon
paseo hub permissions grant hub.execute    # Let Hub automations run agents here
paseo hub permissions revoke hub.execute   # Take it back
paseo hub disconnect           # End it
paseo hub deploy               # Validate and install .paseo/triggers/*.yml
paseo hub deploy --dry-run     # Validate without installing
paseo hub deploy -p <project>   # Deploy an existing legacy project bundle
paseo hub logout               # Remove the active stored CLI login
```

Run deploy from the repository root. By default it reads every direct `.paseo/triggers/*.yml` file in deterministic path order. It validates all triggers before installing them one at a time. If an installation fails after earlier ones succeeded, the error lists the installed files. `--dry-run` only validates; it does not create or activate revisions.

Pass `-p, --project <slug>` for an existing legacy bundle: `.paseo/hub.yml`, direct `.paseo/workflows/*.yml` files, and referenced workflow partials. See [Deploy from the CLI](hub/configuration/index.md#deploy-from-the-cli).

`login` opens the Hub approval page and stores a durable organization-scoped CLI credential under `PASEO_HOME`. In an interactive terminal it offers to connect this daemon, then separately asks whether to allow Hub automations to run agents. Connection defaults to yes; execution permission defaults to no. It then links to Hub's **Triggers** page and prints `paseo hub init` for setup as code. `--json` and non-TTY login remain login-only and never prompt. The stored login is separate from the daemon relationship created by `connect`.

`init` requires a TTY. It signs in and connects the daemon as needed, then lists the organization's app connections that can back a starter trigger. One usable connection is selected automatically; with several, you choose a **Trigger connection**. If none is ready, setup sends you to **Hub → Apps** and stops before selecting an agent or writing files.

Setup asks which agent provider, model, and mode to run. Providers must be enabled and expose both a selectable model and an execution mode. Suggested model and mode entries are the daemon's defaults; a mode is still selected explicitly when there is no default. Hub validates the choice against the daemon before deploying, and accepts only Claude, Codex, and OpenCode for its unattended runs. `deploy` applies the same checks, so it needs the named daemon connected. Setup then asks for the identity allowed to trigger the bot: a GitHub username, Slack member ID, or Discord user ID. It validates the trigger, writes `.paseo/triggers/<provider>-help.yml`, and asks whether to deploy. Replacing that file requires confirmation; existing legacy bundles and other trigger files are preserved. See the [generated starter trigger](/docs/hub/configuration#generated-starter-trigger).

Interactive logout checks the same-origin daemon relationship and asks whether to disconnect before deleting the login. Declining removes only the login. JSON and noninteractive logout never prompt or disconnect implicitly; `--disconnect-daemon` is the explicit automation path, and `--force` applies to that daemon disconnection. If a requested disconnection fails, the login is preserved.

Every command resolves and normalizes its destination before Hub or daemon work. Origin precedence is an explicit command origin or `--hub`, then `PASEO_HUB_URL`, then the active stored login origin, then the hosted default `https://hub.paseo.sh`. The hosted default never overrides an active login. Credential precedence is `--api-key <secret>`, then `PASEO_HUB_API_KEY`, then a stored login for the exact resolved origin. A stored credential is never sent to a different origin. API keys passed through flags or the environment are not stored.

Human output reports the resolved destination before each action. JSON output keeps stdout machine-readable and includes the normalized Hub origin. Bundle diagnostics identify paths without printing configuration contents or credentials.

See [Daemons in Hub](hub/daemons.md), [Hub configuration](hub/configuration/index.md), and the [Hub public API](hub/api.md).

## Connecting to a remote daemon

The global `--host` option accepts a direct target (`host:port`, a Unix socket, or a Windows pipe). `PASEO_HOST` supplies the same default; an explicit flag overrides it.

For outbound-only remote access in Fulcra v0.2, pair the Fulcra app from the host:

```bash
paseo daemon pair          # prints a ten-minute, single-use QR and link
paseo daemon pair --relay  # explicitly enables relay
paseo daemon pair --json   # structured credential output; do not log it
```

Relay is off for new installations. A disabled relay returns `RELAY_DISABLED`; `--relay` provides explicit consent. Compare the host name and key fingerprint before pairing. The app keeps a per-device key for reconnects. The CLI's legacy offer-URL target does not perform v3 device enrolment and is not supported for remote v3 sessions yet. Use the paired app for those sessions.

From the local host, `paseo daemon devices list` lists devices and `paseo daemon devices revoke <id>` revokes one immediately. With the daemon stopped, use `paseo daemon devices revoke <id> --offline --home <local-home>` to remove its registry entry before restarting. Local CLI pairing treats the local OS user as owner; a paired device can run code as that user, so revocation is the containment for device access, not the RPC permission list. See [Security](security.md).

## Multi-agent workflows

The CLI is designed to be used by agents themselves. You can instruct an agent to spawn sub-agents for parallel work:

```bash
# Agent A spawns Agent B and waits for it
agent_id=$(paseo run --no-wait --quiet --title api-agent "implement the API")
paseo wait "$agent_id"
paseo logs "$agent_id" --tail 5
```

Because Agent A's ID is present in the environment, Agent B is created as its subagent in the same workspace unless `--workspace` is specified.

Simple implement + verify loop:

```bash
# Requires jq
while true; do
  paseo run --provider codex "make the tests pass" >/dev/null

  verdict=$(paseo run --provider claude --output-schema '{"type":"object","properties":{"criteria_met":{"type":"boolean"}},"required":["criteria_met"],"additionalProperties":false}' "ensure tests all pass")
  if echo "$verdict" | jq -e '.criteria_met == true' >/dev/null; then
    echo "criteria met"
    break
  fi
done
```

This pattern enables hierarchical task decomposition, a lead agent can break down work, delegate to specialists, and synthesize results.

## Output formats

Most commands support multiple output formats for scripting:

```bash
paseo ls --json                # JSON output
paseo ls --format yaml         # YAML output
paseo ls -q                    # IDs only (quiet)
```

## Global options

- `--host <target>`, connect to a different daemon (`host:port`, Unix socket, or Windows pipe). See [Connecting to a remote daemon](#connecting-to-a-remote-daemon).
- `--json`, JSON output
- `-q, --quiet`, minimal output
- `--no-color`, disable colors
=======
>>>>>>> refs/remotes/upstream/tags/v0.22.3
