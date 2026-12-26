# Fulcra upgrade and recovery

This is a procedure for the rollout lead. A build does not authorize a rollout.

## Preserve the starting state

1. Keep a second working phone connection to a different host throughout the change.
2. Save the previous app and its launch settings. Keep the source branch `fulcra-pre-0222`.
3. Use the host backup procedure to save a consistent copy of the entire previous home.
4. Include the database, its side files, journals, agents, workspaces, pending messages and schedules.
5. Preserve the device registry, daemon identity and relay configuration with the same private file permissions.
6. Verify a restore in the isolated copy harness. Keep the backup on its original host.

Do not start a second connected copy of a daemon identity. Block relay access, provider programs, schedules and queued sends in the harness.
Keep automatic archive off. Do not print chat contents, pairing data or account values.

Build all workspace dependencies from the same revision. Stock packages lack the import and device checks.

Disable startup resume, idle recovery, dispatch and automatic archive in the working copy.
Set `FULCRA_LIMIT_RESUME=off`, `FULCRA_AUTO_ARCHIVE=off`, `FULCRA_EXISTING_DEVICES=0` and `PASEO_RELAY_ENABLED=false`.
Leave `FULCRA_LEDGER_DISPATCH` and `FULCRA_ROLLOUT_SENDS` unset. Do not use the stock workaround that deletes config fields.

## Read-only copy checks

Run these commands inside the harness with network access and file writes denied.
Set `COPY` to the restored daemon home and `SERVER` to the built server package directory.
The first command needs the original identity files in the copy. It does not enable a device login.

```sh
node "$SERVER/scripts/verify-fulcra-copy.mjs" --copied-devices "$COPY" "$SERVER"
node "$SERVER/scripts/verify-fulcra-copy.mjs" --restored-copy "$COPY" "$SERVER"
```

The device check tests the saved identity and the permissions of each registered device.
It prints only a success flag and device count. A successful check does not prove a phone connection.

The history check uses disposable SQLite databases in memory. It prints one row per open chat with a short identifier.
Check that the counts agree, order and senders match, and the final count increases by one.
The extra message stays in memory. A second import must leave the result unchanged.
The check opens an archived worker and an archived lead through the history loader without a provider.

Exit 1 means the check failed. Exit 2 means evidence is incomplete.
Investigate missing journals individually. Do not count an absent source as a successful import.
Keep only the count reports. Never put private chat, device or account data in a report.

## Start the isolated build

Use the copy harness with the built supervisor entry point and CLI. Omit the old PID file.
Keep the sandbox restrictions in force. Confirm the listening address belongs to the copy.

- Check that startup removes a null `app.baseUrl` and moves recognized daemon settings into `fulcra`.
  Check the memory guard and idle lead interval. Invalid values must still fail validation.
- Check the session count and the retained costs, notice history, results and interrupted turns.
  Check the conversion from features to controls.
- Check the open histories in `paseo.db` against the read-only results. Check receipt handling after a restart of the copy.
  A failed receipt read must not cause another order.
- Check that recall finds archived chats. Open one archived lead and one archived worker.
  Compare original journal files before and after the check. Do not unarchive them.
- Inspect the sidebar and Leads at 375, 768 and 1440 pixels and at 812 by 375.
  Check clipping, overlap, horizontal scroll and touch targets. Keep screenshots inside the approved location.
- Use only test accounts and isolated endpoints for switching, steering, queues and finish notices.
  Test both directions between versions. Check a busy lead and an idle lead. Check a repeated message ID.

## Controls for the release lead

| Control                             | Effect                                                                                                               |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `fulcraStart`                       | Defaults to `for-you`. Select `home` for Home and Inbox.                                                             |
| `fulcraLayout`                      | Defaults to `compact`. Select `detailed` for more labels. Leads stay first.                                          |
| `fulcraContext`                     | Defaults to `hide`. Select `show` for context from the loaded chat.                                                  |
| `sendBehavior`                      | Defaults to `steer`. Check the saved preference.                                                                     |
| `agents.resumeOnStartup`            | On by default, as in 0.2.48. Set `false` for the copy checks, then remove it. At most two agents resume at once.     |
| `agents.idleRuntimeCleanup`         | Check that idle cleanup leaves agents with background work alone.                                                    |
| `fulcra.autoResumeOnLimit`          | Set to false to stop limit recovery. The environment switch can also stop recovery.                                  |
| `fulcra.recoverIdleTurns`           | Off by default. Only eligible pool workers can continue.                                                             |
| `fulcra.autoArchiveFinishedWorkers` | Off by default. At most one eligible worker per pass. No deletion.                                                   |
| `fulcra.ledgerDispatchEnabled`      | Also requires `FULCRA_LEDGER_DISPATCH=1` and a POSIX lease. Keep off during copy tests.                              |
| `FULCRA_ROLLOUT_SENDS=1`            | Allows the temporary remote notice route for a verified reporting line. Inspect uncertain receipts before any retry. |

## Security review and phone continuity

Also review the report line between computers. A chat made on another computer reports to its parent only when
the parent's computer has its own record (`remote-children.json` in the Fulcra home) and that computer is still paired.
Labels give no such right. Known limits: the receiving computer trusts the sender stamp from the paired connection;
`fulcra.reports-to` and `fulcra.direct-link` are labels that the command line can write; a detach on the other
computer does not remove the record. A chat made by 0.2.48 or with `--label` has no record.

Review the existing-device bridge, host forwarding, account and plugin permissions, work tools and automatic archive together.
The work tools take the caller from the authenticated session. Only the local owner path may perform owner actions.

The temporary bridge defaults to off. Set `fulcra.existingDevices` only for a host with verified existing pairings.
`FULCRA_EXISTING_DEVICES=1` enables the bridge and `0` disables it. The environment overrides the setting.
The bridge requires the saved host identity. It reads the original device registry without changing it.
It rejects new pairing and logs use. Direct compatibility also requires relay access and permits a separate disable with `PASEO_DIRECT_DEVICE_LOGIN=0`.

Before switching any host, prove the old client can reconnect without user action.
Check phone chat and dictation. Keep the previous working host available while testing another host.
Keep existing routes during the transition. Verify each connected host before retiring its old route.

### Daemon password in a pairing link

A new device needs the one-time claim of the link and the daemon password in the same connection. The app asks for the password. `host add`, `host update --connection` and `--host` take one string, so that string may be `fulcra://pair?password=<password>#offer=<offer>`. Percent-encode `&`, `%`, `+` and `#` in the password. A password in a web address or in another link with an offer is refused before anything connects.

Give the link on standard input (`host add -`, `host update <id> --connection -`). In the arguments, other programs on the computer can read it, and the command warns. `--host` has no standard input form.

The daemon asks for the password on each connection, so the saved host keeps it in `hosts.json` (mode 600). `host ls` does not show it.

For the review: the pairing gate is unchanged (claim and password). A wrong password does not use up the claim. There is no lockout: after 3 wrong passwords the daemon waits 0.5 s to 5 s before each check, and the claim ends after 10 minutes.

`relay://` and `#connect=` links carry no claim. They cannot pair a new device.

Known limit (from upstream): the password pace is one for all callers. While a person in the network sends many
wrong passwords, the correct password can be refused. A device with a paired key still gets in.

### Shipped plugins run without a question

The app asks before it runs the client code of a plugin from a host. It does not ask for `fulcra-inbox` and `fulcra-leads`
when the SHA-256 of the exact code that it runs is in the list in the app, under the same plugin id. The host's word
"built-in" and a hash from the host are not used. A saved "Don't allow" or "Block" wins, and no decision is saved for
shipped code. If the app cannot make the hash, it asks. The rule covers client code only; these two plugins load no more
code from the host at run time.

The list holds this release and at most four releases before it, so a newer app does not ask about an older host. An older
app with a newer host asks. After a change to one of the two plugins, their shared code or the esbuild version, run
`node packages/server/scripts/builtin-plugin-hashes.mjs --write` with a built server. The server build fails on an old list.
The list has one entry for each version in `packages/app/package.json`. Each Fulcra release must change that version,
or its entry replaces the entry of the release before it.
The `tsconfig.json` and `package.json` in the two plugin folders keep the code equal in every folder: do not remove them.
`alwaysStrict` is off there because esbuild ignores a `tsconfig.json` below `node_modules`, as in a packed install.

Known limit: a host that a person paired can send the genuine code and put its own data on those screens.

## Changes that affect recovery

- Stock upstream removes `agent-timelines/`. This candidate keeps it.
- Startup creates `projects/workspaces.v2.json`. The old file stops receiving workspace changes.
- An open chat with a native journal and no stored timeline gets a timeline in `paseo.db`. The source files stay in place.
- An existing database timeline takes precedence on restart. This importer skips archived records.
- The second queue migration marks uncertain dispatches. An older reader could repeat an order. The database blocks that reader.
- Session metadata and the migrated configuration can change on first start. Do not copy selected files back over an old home.

## Roll back one host

1. Keep the other working phone host online. Stop new work on the affected host.
2. Follow the rollout stop procedure. Keep the upgraded home separate for recovery of later changes.
3. Restore the complete pre-upgrade home into a separate empty directory. Verify its file permissions.
4. Restore the previous app and point its launcher at the restored home.
5. Reconcile work since the backup before enabling schedules or releasing queued messages. Check delivery receipts before any retry.
6. Verify the restored phone connection, workspaces, open chats and archived history. Check the sender of a test message.
7. Keep both backups until the lead accepts the result. Never downgrade the upgraded home in place.

### Way back without a full home copy

Use the full home copy when you have one. If you do not, this step was proven with 0.2.48 and a mock provider:

1. Stop the daemon.
2. Run `node scripts/restore-pre-0222-config.mjs <daemon home>`. It puts `config.json.before-0222` back without the
   `fulcra` block, which 0.2.48 refuses. It keeps the newer file as `config.json.after-0222`.
   `daemon.auth` comes from the newer file. If that file has no password, `listen`, `hostnames`, `cors`,
   `trustedProxies`, `relay`, `directRoutes` and `mcp` come from it too. A key that it does not have gets the safe
   default: the relay is off, and only protected clients connect. The old `serviceProxy` listener does not come back.
   So 0.2.48 can have its relay off after the way back: read the WARNING lines before you leave the computer.
   Each line names a network key that differs and says which value is used. The used copy gets a new name, so the next upgrade makes a new copy. If the newer file
   cannot be read, the script changes nothing.
3. Start 0.2.48.

0.2.48 then reads the chats and history from before the upgrade, the schedules and the paired devices.
It does not show chats or turns made in the new version. It does not read `paseo.db` and does not change it, so
messages queued in the new version wait there and are delivered when the new version starts again.

Before the upgrade, let the 0.2.48 message queue drain. The new version does not read `held-messages.json`.
After 0.2.48 stops, set `fulcra.existingDevices` to `true` and `fulcra.autoResumeOnLimit` to `false`, then run
`node scripts/check-0222-rollout.mjs <daemon home>`. Do not start the new version while it says STOP.
0.2.48 does not start with these settings in the file: the way back above removes them.

## Optional worker archive

`fulcra.autoArchiveFinishedWorkers` is off by default. A value of zero for `fulcra.autoArchiveClosedAfterHours` also disables it.
The minimum idle time is 30 minutes for an idle worker and 24 hours for a closed worker.
The pass checks the delivered DONE turn, reporting lines, holds, activity, queues, schedules, ledger and assignment approval.
A pass archives at most one worker and logs the action. Automatic archive does not include child chats.
