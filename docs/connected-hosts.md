# Connected hosts

A saved host belongs to the daemon that stores it. The app's saved connections are a separate list. The user guide is [connected hosts](../public-docs/server/connected-hosts.md).

## Ownership and authority

- Credentials never come back through a read API. Keep `hosts.json` private in diagnostics and backups.
- A routed call gets the caller's grants intersected with the link's current authority.
- A routed API cannot take a second hop. Saving a host grants it no access back.
- A producer that registers through a routed API is namespaced as `route:<link principal>:<origin serverId>:<producer>`. A direct client cannot claim its source key.
- Trusted server plugins keep their runtime's authority. This feature does not sandbox them.

## Delegating agents

- A remote operation never falls back to the local daemon.
- The caller's filesystem defaults apply only on the calling daemon.
- Remote creation and the local subscription commit separately. A failure can leave the agent created, so inspect before you retry.

## Recovery

<<<<<<< HEAD
Subscription notifications name the destination server and target agent. The caller's daemon owns
durable `agent_subscriptions` rows in SQLite and restores observation across reconnects and daemon
restarts. Restarting the caller's daemon does not imply that a remote target stopped. Transient
remote observation failures or offline blips retry with capped backoff instead of dropping the
subscription. A confirmed removed host registration ends subscriptions to that host and notifies
subscribers of host unavailability. Archiving or deleting the remote target ends the subscription
according to the [agent subscription archive rules](agent-lifecycle.md#relationships).

Remote creation and local subscription persistence are separate commits. A failed local write reports
failure even if the destination already created the agent; inspect it before retrying creation.
See [agent subscription lifetime](agent-lifecycle.md#relationships) for durability, settlement,
and loop-suppression semantics.

## Connections and recovery

The shared Node connector owns the target grammar and each connection attempt, including a fresh
SSH process. SSH reaches an already running daemon. The shared client connection lifecycle owns
physical reconnect and keepalive; the registry retains configuration, identity acceptance, and recovery
status. Unreachable registrations remain saved. Identity is pinned when discovered. Self and duplicate
registrations remain inspectable; a changed destination requires explicit identity replacement.

Both daemons advertise `connectedHosts`; the shared link additionally requires `hostMultiplexing`.
A completes capability and pinned-identity checks on each physical recovery before admitting channels. There is no local fallback. An older daemon continues to serve existing local
operations; requesting this feature gives update guidance. The registry retries an older destination
with capped backoff, so it comes online once updated. SSH-level failures (a locked agent, a missed
approval prompt, a host key added later) stay `offline` and retry with the same backoff. Self,
duplicate, changed-identity, and authentication failures rejected by the destination daemon stay in
`error` until an update changes the connection, `enabled`, or
`replaceIdentity`, or A restarts.

Disposing a routed API releases its observations and session. It does not remove the saved host or
affect sibling API scopes. Disposing the origin cascades to its derived scopes. Observations restore
through the usual owned-subscription contract. The ordinary client queues new requests while connecting
within its existing deadline and rejects requests while disconnected. Connection loss clears old
waiters and queued sends. Submitted requests with no response fail with `DaemonConnectionError`
(`DAEMON_CONNECTION_LOST`), optional `outcome: "unknown"` and known `serverId`. Inspect the destination
before retrying a mutation.
Ordinary non-recoverable mutations are not automatically replayed. Existing acknowledged/idempotent
creation recovery retains its request identity and resumes through the ordinary creation lifecycle. Multiplexing changes only the transport: ordinary permission
RPC codes pass through unchanged, and connection/recovery behavior matches direct clients.

Text session envelopes carry a channel identifier. Binary routing adds an opcode, a bounded UTF-8
channel identifier, and the original terminal or file-transfer bytes. It never converts those bytes to
base64 JSON. The existing direct binary opcodes and 100 MiB message limit remain unchanged; routed
payloads reserve space for the routing header inside that limit. Relay encryption retains its own
existing frame limit.

Host links cap saved registrations, simultaneous channels, handshake lifetime, frames, physical
output, and aggregate queued bytes. Capacity checks use the actual escaped outer JSON or binary
frame size. Awaitable output completes when the physical send completes. An overflowing channel
closes without closing siblings or the saved link. Routed sessions release resources on disconnect;
subscription demand is rebuilt by its owning client on reconnect.

See the [SDK reference](../public-docs/reference/sdk.md#clienthosts),
[CLI reference](../public-docs/reference/cli.md#paseo-host), and
[plugin reference](../public-docs/reference/plugins.md#connected-hosts).
=======
- A mutation with no response has an unknown outcome. Never replay it automatically. Only idempotent creation resumes, under its original identity.
- A host's identity is pinned at discovery. A changed destination needs explicit replacement.
- Multiplexing changes only the transport. Permission errors and recovery match a direct client.
>>>>>>> refs/remotes/upstream/tags/v0.23.0
