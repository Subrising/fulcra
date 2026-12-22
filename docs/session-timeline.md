# Session timeline

The daemon keeps a durable timeline for every agent: each prompt, reply, reasoning step and tool call,
in order. On top of that journal it keeps a turn index and a file index, so a client can step through
a session turn by turn or ask for every change to one file. Delivery and paging are covered in
[timeline sync](timeline-sync.md); this doc covers what is stored, how long it is kept, and how to
remove it.

## What is recorded

The journal lives in `$PASEO_HOME/native-timeline-journal/`, one set of files per agent, named by the
SHA-256 of the agent id. Rows carry a sequence number, a timestamp, the timeline item and, when the
provider gave one, a turn id. Claude and Codex go through the same path, so both produce the same
rows and the same index.

The turn index lists, per turn, its first and last sequence number, start and end time, how many
distinct tool calls ran, and which files they touched. Rows without a provider turn id (replayed
provider history, out-of-band prompts) are grouped into implicit turns: an unlabelled prompt opens
one, named `seq-<n>` after its first row, and later unlabelled rows join the turn before them.

The file index lists, per file, every read, write, edit and patch with its sequence number and turn.
Paths are stored relative to the agent's working directory. A path outside it is counted as
external and its path is not stored. Rooted paths are read in the flavour of the working directory,
so a Windows drive, UNC or backslash-rooted path seen on a macOS or Linux host is external rather
than mistaken for a relative one. A Codex patch records every file it touched: a multi-file edit
carries a `files` list with `filePath` still the first file for older clients, and a patch with no
previewable diff keeps its `files` on the `unknown` detail it renders as. One changed file indexes
as an edit, several as a patch.

The index is kept in memory and written to `native-timeline-journal/index/<hash>.json` shortly after
each write. That file is a cache: the daemon checks it against the journal's segment sizes and the
working directory, and rebuilds from the journal whenever they differ, so deleting it loses
nothing. The working directory itself comes from the agent record, or from `retained.json` once the
agent is deleted, never from the cache.

History loading reads JSONL one record at a time. The cache groups row locations and display metadata
into pages of 256 entries each. It keeps the last two pages open and compresses older pages in memory.
Each list can also open one older page for a cursor or a late tool update. This limits the number of
objects that garbage collection must visit in a long chat. The turn and file index stays in memory.

A display row can cover several source records. The daemon keeps their sequence ranges in numeric
arrays and reads only the contributing records from disk. An update replaces the cached row at its
original position. The journal remains authoritative.

## Live sessions

On resume, the manager needs the epoch, the next sequence number and a recent sample for live events.
It can read these from the start and end of a large journal. The sample can start inside a message.
Never use it to answer a history request or to decide that a message was never sent.

The manager keeps the active turn until its observers finish. When idle, it cuts the live list
back to 128 display rows after it passes 256. Metrics count the resident rows. For an exact
history size, use the projected count in the validated index file. If the count is missing,
the first size request can scan the journal and save the count for the next start.
Use the epoch and last sequence number to identify a turn ending. Different turns can
have the same number of live rows.

The first prompt can build the full journal index. Check receipts before calling the
provider or starting its timeout. Damage before the live sample can first appear here.
If a send fails and its receipt is unreadable, keep delivery uncertain to prevent a second send.
A failed write stops publication before the live list can advance.

An explicit reload needs the old rows for recovery. If the journal cannot be read,
the daemon moves its segments aside with a shared `.orphaned-<id>` suffix before rebuilding.
Keep those files for recovery. A session without a durable store keeps its full history in memory.

A tail fetch or a `before` page (no turn or whole-turn expansion, limit 1 to 1,000) of an unloaded journal of 1 MiB or
more does not open the journal: it reads records backward from the end of the last segment, at
most 8 MiB. Tool calls and plugin rows merge with earlier rows of the same identity, so the tail
read falls back to a full load when the page holds one whose start it has not read. A `before`
page far from the end also falls back.

Every fetch result, and the prompt list, stays in the row cache keyed by the request and the size,
inode and mtime of each segment, so a repeat read of an unchanged journal reads no file. Unused
journal metadata is often larger than its cache allowance, so without this a sweep over many idle
sessions replayed each journal on every pass. Plugins must not poll timelines for activity; use the
agent record and turn events.

The process shares a 128 MiB input allowance across full transcript and journal replays.
A separate 16 MiB allowance serves commits and page reads up to 16 MiB. Large inputs use one lane alone.
These allowances bound concurrent parsing work.
A Claude resume reads its transcript once for session state only (rewind anchors, tasks, tool links) and keeps no timeline.
It converts the timeline only when the session's history is streamed, from the bytes present at resume.
A daemon with a stored timeline never streams it, so a 1 GB lead transcript costs one pass and no retained timeline.
Both reads skip Claude Code bookkeeping records (`api-request`, `api-request-blob`, `last-prompt` and others) before parsing.
`api-request-blob` holds copies of earlier messages; converting it showed duplicate tool calls and text.
Concurrent identical Claude timeline reads share parsed data. Each caller keeps its own mutable session.
Closing a caller abandons its load. Closing the last caller also cancels a queued or active read.

Live agents pin journal metadata until their runtime closes. Pending operations and index writes also pin it.
Unused journal metadata has a shared 128 MiB cache allowance. Eviction removes memory, never a history file.
Closing a durable runtime also releases its duplicate parent timeline. Closed pages read the journal.
An unused index larger than that allowance is rebuilt on its next access. Active timeline payloads still need memory.
The cache charge estimates space for rows, projection and the turn index. Compressed pages also use memory outside the JavaScript heap.

Each full load logs `history.load` at info level with its source, boundary, input bytes, heap use, and heap limit.
Small page materialisations use debug level. `journalCacheBytes` includes live pins and unused metadata charges.
`pluginCacheBytes` counts retained client bundles, catalog snapshots, and log-tail payloads.
These charges are separate from measured heap use.

## Segments

A journal file that would grow past 256 MiB rolls over to the next segment: `<hash>.jsonl`, then
`<hash>.1.jsonl`, `<hash>.2.jsonl` and so on. Every segment starts with the same header, sequence
numbers keep increasing across segments, and reads span all of them. A new segment is written and
synced under a temporary name and then renamed into place, so a crash during rollover leaves either
no new segment or a complete one; earlier history is never blocked by a half-written file.

### Downgrading

Before its first rollover, a journal's header is changed from version 1 to version 2. A daemon from
before segments only accepts version 1, so it refuses a rolled journal: that agent shows a timeline
error on the older daemon instead of the daemon appending to the first segment and corrupting it.
Journals that never rolled over keep version 1 and work on either version.

Downgrading after a journal has rolled over is not supported. The rolled agents' history is safe
but unreadable on the older daemon. To roll back:

1. Stop the daemon and copy `$PASEO_HOME/native-timeline-journal/` somewhere safe.
2. Install the older version. Agents whose journals never rolled over work as before.
3. To see rolled history again, reinstall this version or later; all segments become available.

Do not edit the header back to version 1 by hand. The older daemon would read only the first
segment and could append sequence numbers the later segments already use.

One path still reaches a rolled journal on an older daemon: reloading an agent from provider history
replaces its journal. That deletes only the first file and starts a new version-1 journal, leaving the
later segments behind. After you upgrade again, the agent reads the journal the older daemon wrote. The
leftover segments belong to the history that was replaced, so they are renamed to
`<hash>.<n>.jsonl.orphaned-<time>` and kept, never read and never deleted. Remove them by hand once you no
longer need them.

Opening a journal streams its records to build compact indexes. Page reads then load the needed
records. Rotation removes the hard stop at 256 MiB. An individual large record can still need substantial memory.

## Retention

Archiving an agent leaves its journal where it is, so unarchiving restores the full history.

Deleting an agent moves its journal and index to `native-timeline-journal/retained/<hash>/`, with a
`retained.json` that records where the agent ran and which provider it used. Turn and file queries,
and ordinary timeline fetches, still answer for the deleted agent and report `retained: true`.
Deleting a second agent with the same id keeps both copies; queries read the newest, and the
older copy is renamed to `<hash>.superseded-*`, never removed.

The move is one recoverable step. The daemon first writes `retained/<hash>.intent.json`, moves the
segments into `retained/<hash>.staging/`, and publishes them with a single directory rename. If the
daemon stops part way, the next start (or the next read of that agent) finishes the move, so no
history is ever split between the live and retained areas. The agent record is removed only after
the history is safely retained; if retention fails, the delete fails with "The agent was not
deleted because its history could not be saved" and the agent stays in place to try again.
Until the delete finishes, reads of that agent use the retained copy without loading its provider.
Appending stays blocked, so a new empty journal cannot replace the acknowledged history.

Reloading an agent from provider history and rewinding still replace the journal outright. The
provider history is the source of truth in those cases.

To make delete remove history instead, set this in `$PASEO_HOME/config.json` and restart the
daemon:

```json
{ "agents": { "history": { "retention": "purge" } } }
```

The default is `"keep"`. An older daemon rejects a `config.json` that contains `agents.history`,
so remove the setting before downgrading.

## Purging history

Purging is permanent. Use one of:

- **On delete:** send `delete_agent_request` with `purgeHistory: true`, or call
  `client.deleteAgent(agentId, { purgeHistory: true })`.
- **After delete:** send `agent.timeline.purge.request` with the agent id, or call
  `client.purgeAgentTimeline(agentId)`. The daemon refuses while the agent still exists; delete it
  first.
- **By hand, with the daemon stopped:** remove `native-timeline-journal/retained/<hash>/` and any
  `<hash>.superseded-*` directories next to it. Leave `<hash>.intent.json` and `<hash>.staging/`
  alone: they mean a retention is still being finished, and the next start completes it.

## Protocol

Clients gate on `server_info.features.agentTimelineTurnIndex`. An older daemon ignores the new
optional request fields and does not know the new requests. `DaemonClient` checks the flag before
sending any of the requests below, including a fetch with `turnId`, and fails with "This needs a
newer Fulcra host." Without the check, an older daemon would drop `turnId` and return the whole
timeline.

| Request                                   | Fields                                   | Response payload                                                                                                  |
| ----------------------------------------- | ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `agent.timeline.list_turns.request`       | `agentId`, `cursor?`, `limit?` (max 500) | `epoch`, `retained`, `turns[]`, `totalTurns`, `nextCursor`                                                        |
| `agent.timeline.get_file_history.request` | `agentId`, `path`                        | `epoch`, `retained`, `path` (relative, or `null` for external), `touches[]` of `{ seq, turnId, kind, timestamp }` |
| `agent.timeline.purge.request`            | `agentId`                                | `purged`                                                                                                          |
| `fetch_agent_timeline_request` (existing) | adds `turnId?`                           | the usual page, limited to that turn; cursors and `limit` page within it; adds `retained?` for a deleted agent    |
| `delete_agent_request` (existing)         | adds `purgeHistory?`                     | unchanged                                                                                                         |

A turn in `turns[]` is `{ turnId, implicit, seqStart, seqEnd, startedAt, endedAt, toolCount, files, externalFileCount }`.
File history accepts a relative path or an absolute path inside the agent's working directory.

## Relevant code

- Index builder and path rules: `packages/server/src/server/agent/timeline-turn-index.ts`
- Journal, segments, sidecar and retention: `packages/server/src/server/agent/file-agent-timeline-store.ts`
- Delete and purge decisions: `AgentManager.removeDeletedAgentState` in `packages/server/src/server/agent/agent-manager.ts`
- Codex multi-file patches: `packages/server/src/server/agent/providers/codex/tool-call-mapper.ts`
