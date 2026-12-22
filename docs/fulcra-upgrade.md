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

## Check the copy

- Verify Node 22.16 or later in the packaged server runtime before it opens the database.
- Check `config.json`. The migration removes a null `app.baseUrl` and moves known daemon settings into `fulcra`.
- Check the open chat count. For each imported chat compare the messages in sequence, including the sender of each message.
- Append one test message per chat only in a disposable copy. Check the prior messages again.
- Reopen an archived worker and an archived lead. Verify that recall finds both. Compare the original journal files byte for byte.
- Check old and new peers in both directions for sends, steers, queued messages and one finish notice per turn.
- Verify access from an existing phone before changing another host. Never use the compatibility path for a new pairing.

## Changes that affect recovery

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

## Optional worker archive

`fulcra.autoArchiveFinishedWorkers` is off by default. A value of zero for `fulcra.autoArchiveClosedAfterHours` also disables it.
The minimum idle time is 30 minutes for an idle worker and 24 hours for a closed worker.
The pass checks the delivered DONE turn, reporting lines, holds, activity, queues, schedules, ledger and assignment approval.
A pass archives at most one worker and logs the action. Automatic archive does not include child chats.
