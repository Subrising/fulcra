# First resume of an old Opus 5.6 chat

Run this check on the Air before rollout. Do not run the old chat on a live host.
Use the draft checkout and its Mac npm build. No provider login or real API call is required.
The check runs the `claude` program from `PATH`, because the daemon runs that program. Set `CLAUDE_BIN` to use another one.
A refusal of the Claude program ends the check with `pass=false`. Do not change the program or the sandbox to get past it.

1. Restore the backup to `~/fulcra-backups/air-migrate` with the Air copy harness. Leave the original backup unchanged.
2. Use one open Claude Opus 5.6 chat created before the upgrade. Choose a chat with signed thinking and no external tools.
3. Put a separate copy of its Claude Code transcript in `~/fulcra-move/opus-copy`. Keep the original session UUID and `.jsonl` suffix.
   Use only the transcript from an approved offline copy. A Fulcra timeline alone cannot provide this evidence.
   If there is no matching provider copy, report the missing input. Never search live sessions or change the sandbox.
4. Set `B` to the absolute path of the Mac npm build folder. Use the same folder as the Air restore guide.
   It must contain `node_modules/@getpaseo/server` and the SDK. Keep it outside the backup and live homes.
5. From the draft checkout root, run the command below before the first sandbox boot.

```sh
env -i PATH=/opt/homebrew/bin:/usr/bin:/bin /opt/homebrew/bin/node packages/server/scripts/verify-opus-resume.mjs --restored-copy "$HOME/fulcra-backups/air-migrate" "$HOME/fulcra-move/opus-copy" "$B"
```

Require exit 0, `pass=true` and `matched=expected` with a nonzero count.
Record only the build revision, status and counts. Never send a request, transcript, signature or account value.

The script matches the copied session and rejects an existing snapshot receipt.
It opens a temporary copy with the draft Claude client and the SDK in a separate macOS sandbox.
The only allowed outgoing network address is a local receiver on a temporary port.
The receiver checks the first Opus request for the new prompt and each previous signed thinking block in order.
It returns a local error to stop the turn. It never forwards the request.
The script removes only its private temporary work directory.

A missing request, missing history or mismatch leaves the rollout check open.
The check measures request contents. It cannot establish provider acceptance, cache reuse or retention with external tool sets.
