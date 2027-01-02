# Agent lifecycle

Cross-cutting invariants for agent state, recovery, residency, parentage, settlement, archive, and queue tracks. For agent record storage see [data-model.md](data-model.md#daemon-database); for history sync see [timeline-sync.md](timeline-sync.md#owned-history).

## Recovery, residency, and cancellation

<<<<<<< HEAD
```
initializing → idle → running → idle (or error → closed)
                 ↑        │
                 └────────┘  (agent completes a turn, awaits next prompt)
```

Each live agent in `AgentManager` carries a `lastStatus` of `initializing`, `idle`, `running`, or `error`. `closed` is the persisted, resumable state for an agent record that has no live provider runtime. State transitions persist to disk and stream to subscribed clients via WebSocket.

## Daemon restart recovery

Restart recovery is on by default, as in Fulcra 0.2.48. After a graceful shutdown or a crash, the daemon
reopens the saved provider conversation and settings of an interrupted agent, then asks it to check its
work and continue. Set `agents.resumeOnStartup` to `false` in host config or Settings → Host → Daemon to
turn this off. An old `daemon.reviveOnRestart: false` also turns it off. Customize
the prompt with `agents.resumePrompt` or the same settings page.
Disabling recovery consumes pending intent; enabling it later does not revive old work.

Only agents recorded as running qualify. Idle and initializing agents stay inactive. Archived
agents or workspaces, private helpers and Hub-owned executions retain their own lifecycle.
Explicit creation environment overrides are saved with the agent and reapplied when reopening.

Startup chooses candidates before anything else reads or repairs persisted running state, then
opens connections and resumes every candidate in the background. A provider that is slow to reopen
holds back only its own agent; a failed reopen is logged. Graceful shutdown records intent before
closing runtimes.

This is best-effort continuation. A crash between saving intent and dispatching a prompt can lose
or repeat a continuation. Provider resume owns conversation restoration; there is no recovery retry
loop or exactly-once turn guarantee.

## Runtime residency

An unarchived agent may be `closed` without being deleted or archived. Closing releases its provider
processes and subscriptions while retaining its Paseo identity, persistence handle, timeline,
workspace, labels, title, usage, attention, timestamps, and parent relationship. Opening or prompting
the agent runs through `ensureAgentLoaded()`, which resumes the durable provider session under the
same Paseo agent ID. Resume does not read provider history when the agent already has a timeline;
see [owned history](timeline-sync.md#owned-history).

Reload releases the old runtime before resuming its durable session: an idle provider process can
still own an exclusive writer. A close failure retains that runtime for cleanup and blocks the
replacement. Once closure succeeds, a failed resume leaves the durable agent closed and retryable.

Settled resumable runtimes (`idle` or `error`) without pending work are collected after one hour
without activity, checked once a minute. Collection releases the process and preserves the agent's
persisted record, error attention and details, timeline, relationships, and resumable provider
session. The next prompt resumes that session. Set `agents.idleRuntimeCleanup: false` in host
config to disable automatic collection. The host setting applies immediately; config-file edits apply
on reload. Disabling invalidates pending safety checks and close admission. A close already started
finishes. Re-enabling keeps the existing idle timestamps.

Foreground runs, permissions and responses, queued deliveries, lifecycle operations, and working
managed or native descendants prevent collection. Outstanding local or remote finish subscriptions
also protect their caller, including registration, recovery and notification dispatch acknowledgment.
A settled managed child can still own background work.

The daemon baseline always applies. An optional provider `canStopRuntime()` adds a veto: false,
errors and timeouts retain ownership, while true cannot override daemon blockers. Without a provider
check, the baseline decides collection after the same one-hour idle period. Once protected work
finishes, a fresh idle hour starts. There is no deadline that overrides a veto.

The `idle-runtime-cleanup/` module owns the clocks, eligibility policy and sweep lifetime.
AgentManager supplies captured runtime capabilities and owns atomic revalidation and shutdown.
Finish subscriptions expose caller protection through their public capability; the collector never
reads their watches or durable records.

The collector rechecks daemon state after asynchronous probes and event draining, in the existing
close/load lifecycle lane. A prompt admitted before closure prevents collection. A prompt arriving
after closure starts waits for release and resumes the saved session.

Provider checks follow the signals their runtimes expose:

- Claude uses its process-local background roster and pending completion notifications. A fresh
  process starts empty. CLI 2.1.292 or newer is known to support the roster; older binaries must
  demonstrate support by emitting one. Unknown versions stay resident until then.
- Codex queries background terminals for loaded threads, including native children, and protects
  pending provider requests. App servers without the terminal-list RPC stay resident.
- OpenCode checks active executions and descendants. V1 checks PTYs; v2 also checks shell and
  inbox inventories. The shared server remains leased while a session vetoes collection. V2 lets
  another session's execution veto only when releasing the lease would stop the server; the shared
  server stays up after its last lease goes.
- Pi checks streaming, compaction, pending replies, and adapter-owned operations. Known native
  subagent signals also protect their parent through the daemon's subagent store.
- OMP additionally requires `get_state.isSettled: true` and `hasPendingAsyncWork: false`.
  These protect jobs with unsuppressed completion delivery, pending deliveries, queued result
  injection, and admitted or scheduled continuations that can re-wake the session. Older OMP
  runtimes without either field stay resident. These signals are not an inventory of arbitrary
  processes.
- ACP checks adapter-owned foreground turns, permissions, buffered user messages, and running
  ACP terminals, including quiet terminals. Exited or failed-to-spawn terminal records do not
  prevent collection. This does not inspect processes launched internally by the provider.

These checks do not discover arbitrary detached processes or work hidden by third-party
extensions. A provider plugin adds its own veto through the [runtime safety contract](../public-docs/plugins/providers.md#permit-idle-runtime-cleanup).

A provider runtime can still die on its own — crash, OOM kill, host suspend. Work the agent parked
inside that process dies with it: Claude Code's background Bash shells, `Monitor` watches, and
workflows all live in the CLI process, and the completion notification that would have woken the
agent never arrives. A runtime that dies mid-turn is reported by whatever is draining its stream, but
between turns nothing is watching, so the agent sits at `idle` looking healthy while its background
work is gone. Report that exit as a turn failure so the agent lands in `error` with a timeline entry.
Claude and OMP report exits between turns. OMP relaunches from its session file on the next prompt;
the unfinished turn is lost.

### Cancellation

Provider interruption is idempotent at the `AgentSession` boundary. It resolves when the prior
foreground turn can no longer run, including when the provider reports that it is already idle. It
rejects only when the provider may still own the turn. Provider adapters translate native errors
into that contract; lifecycle callers do not interpret provider-specific errors.

After an acknowledged interrupt, the manager settles the captured run even when no terminal event
arrives or the run was still waiting for its provider turn id. The captured run token prevents an
older cancellation from settling a newer turn. If interruption is rejected or times out, the agent
keeps its active foreground turn and replacement, reload, rewind, and Stop report the failure.
Accepting new work after an ambiguous interruption would create a split-brain session.
=======
- **Restart recovery:** Off by default (`agents.resumeOnStartup`). Selects `running`-only candidates before anything repairs persisted status. Continuation is best-effort (a crash between saving intent and dispatching can lose or repeat a turn). Disabling recovery consumes pending intent; re-enabling does not revive old work.
- **Idle runtime cleanup:** `closed` means resumable without a live runtime, not archived or deleted. Reload closes the old runtime before resuming because an idle provider can hold an exclusive writer lock; close failure retains the runtime and blocks replacement.
- **Provider veto rules:** Optional `canStopRuntime()` can only veto collection (errors and timeouts keep ownership); returning `true` cannot override daemon blockers. A fresh idle hour starts once protected work ends, with no deadline overriding a veto.
- **Cancellation contract:** `AgentSession` interrupt is idempotent and resolves only when the prior foreground turn can no longer run. If interruption rejects or times out, keep the active turn; accepting new work after an ambiguous interrupt creates a split-brain session.
- **Process ownership on connect:** Provider `connect()` must dispose any process it spawned if initialization, resume, or hydration fails before registration with `AgentManager`.
>>>>>>> refs/remotes/upstream/tags/v0.23.2

## Relationships

- **Tab vs archive split:** Closing a root-agent tab archives globally. Closing a subagent tab is layout-only (clears that client's `paseo.open-agent-tab.<client-id>` label). Parent archive detaches instead of cascading any child in another workspace or with any `true` open-tab label.
- **Detach semantics:** Detach clears `paseo.parent-agent-id`, `paseo.parent-server-id`, and every open-tab label, and deletes parent-bound subscriptions (`boundToParent: true`) while preserving explicit peer subscriptions. Closing a still-open detached tab therefore archives it immediately.
- **Workspace ancestry:** `parentWorkspaceId` is informational only; archiving a parent workspace preserves its children's records and parentage.
- **Setup ownership:** Setup belongs to the workspace, never the chat timeline. Output is read from per-command snapshots, never concatenated into timeline rows.
- **Subscription settlement:** Durable edges live in `paseo.db` ([data-model.md](data-model.md#agent-subscriptions)). `finished` emits only when a target settles to `idle` with `waitingOn === 0` (no active turn, pending permission, provider background work, active watch, queued prompts, or reachable awaited work). Reachability is cycle-safe so mutual watches cannot inflate `waitingOn`. Heartbeats (`countsAsRunning: false`) do not hold settlement.
- **Loop and noise controls:** A turn triggered solely by an `agent-notification` from subscriber `S` does not emit `finished` back to `S`. Direct reporting via `send_agent_prompt` with no further non-reporting tool calls skips the redundant `finished` notice while keeping the subscription. Errors, permissions, and active closures are never suppressed. Permission requests are checkpoints, not the end of the subscription.
- **Delivery and queue invariants:** Messages persist with a receipt before provider dispatch (cap 100 per recipient). One ordered queue per recipient prevents overtaking. Direct human `steer` or `interrupt` runs immediately without sweeping queued rows. Stop holds admitted messages until reopened by a direct non-command prompt, a new message, or Send now. Out-of-band slash commands run alone without ending the turn.
- **Provider switches and compatibility:** `agent.provider.switch.request` sends no prompt. A pending permission always blocks the switch. A running turn blocks it unless the caller requests an interrupt, which waits for target availability (not a Stop, does not hold the queue). A queued `send_agent_message_request` with `providerSwitch` (`activeTurnBehavior: "queue"`) splits the queue around the switch. Shutdown sends nothing new (waits only for in-flight dispatches). Hosts without `agentActiveTurnBehaviors` read an agent sender's `steer` as `queue`. Hosts without `nonAgentMessageQueue` refuse non-agent `queue` before sending.
- **Provider-managed children:** Providers own their native runtime; Paseo records a row only for tracking and archive cascade. Do not treat provider thread IDs as Paseo agent IDs.

## Background visibility

`background` (`agent.background || workspace.background`) is fixed at creation and controls discovery only. Background agents remain ordinary durable agents for history, hooks, parentage, notifications, archive, and recovery.

- **Capability gating:** Sources without `background_agents` receive workspace-only visibility on inclusive reads (older apps auto-open a tab per root agent and would spam tabs per helper run).
- **Canonical collections:** Sequenced directories keep complete collections; filtered reads must never replace them. Inclusive and default observations use separate cursor scopes.

### Private daemon helpers

Branch-name and commit-message generators use disposable unpersisted runtimes excluded from public discovery and plugin hooks. Exact-ID results remain briefly after archive to cover completion before a waiter attaches.

## Archive

- **Shared archive lane:** One lane per workspace across all connections. Requests enqueue before their first `await` so arrival order wins (an undo sent right behind an archive cancels it).
- **Point of no return:** Deleting the worktree directory is irreversible on undo; later undo recreates the worktree through workspace recovery.
- **Projectless folder order:** On restore or undo of a projectless workspace, recreate `$PASEO_HOME/workspaces/<workspaceId>` **before** unarchiving the record. The reconciler immediately re-archives an active managed workspace whose folder is missing.
- **Archive heads invariant:** `archive.agent` and `workspace.archive` heads rebuild only on row-affecting mutations. Streaming agent writes must never read or rebuild heads.
- **History resume purpose:** Catch-up may use a runtime-only `history` resume that releases the provider process after replay and never loads or unarchives a native thread.

## Workspace activity

- **Per-workspace status:** Compute workspace status per `workspaceId`, never `cwd`. Root agents and cross-workspace subagents contribute normally; same-workspace descendants contribute only `running` to their nearest ancestor.
- **Provider child liveness:** Only the parent's live runtime makes a provider child `running`. Stored `running` status does not count toward workspace activity or keep the parent alive.
- **Attention and `updatedAt` trap:** Background resume must never forge `attention` or `updatedAt`. Persisted `updatedAt` is used to re-derive `statusEnteredAt` on the next daemon start.
- **Failed bucket:** Follows unread `error` attention, not lifecycle status. Every new failure raises `error` attention and replaces unread `finished` attention. Subagent track marks follow lifecycle status instead.

## The queue track

The queue track is the host-owned `agent.queue` synced collection for the open agent. Hidden panels release their subscription while retaining last rows.

- Direct sends leave queued rows in place.
- Send now promotes as `interrupt` only when send behavior is `interrupt`, and as `steer` otherwise.
- Edit withdraws the row before replacing the draft; if dispatch already started, the draft stays unchanged.
- Hosts without `server_info.features.agentMessageQueue` omit the queue track and send `queue` as `steer`.
