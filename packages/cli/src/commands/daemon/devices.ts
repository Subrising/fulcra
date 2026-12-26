import { Command } from "commander";
import { readDaemonInstance } from "@getpaseo/server/daemon-control";
import { revokePairedDevice } from "@getpaseo/server/pairing";
import { connectToDaemon } from "../../utils/client.js";
import { addJsonAndDaemonHostOptions, withGlobalOptions } from "../../utils/command-options.js";
import type { DaemonTarget } from "../../utils/daemon-target.js";

// FULCRA(pairing): the command names and the output of 0.2.48. The output is always JSON.

export function devicesCommand(): Command {
  const command = new Command("devices").description("List or remove paired devices of a host");
  addJsonAndDaemonHostOptions(command.command("list")).action(
    withGlobalOptions(async (options: { daemonTarget: DaemonTarget }, _command: Command) => {
      const client = await connectToDaemon({ target: options.daemonTarget });
      try {
        process.stdout.write(`${JSON.stringify(await client.listPairedDevices(), null, 2)}\n`);
      } finally {
        await client.close();
      }
    }),
  );
  addJsonAndDaemonHostOptions(
    command
      .command("revoke <deviceId>")
      .option("--offline", "Remove from a stopped local daemon home"),
  ).action(
    withGlobalOptions(
      async (
        deviceId: string,
        options: { daemonTarget: DaemonTarget; offline?: boolean },
        _command: Command,
      ) => {
        if (options.offline) {
          await revokeOffline(options.daemonTarget, deviceId);
          process.stdout.write("Device removed from the stopped daemon.\n");
          return;
        }
        const client = await connectToDaemon({ target: options.daemonTarget });
        try {
          const { recent } = await client.revokePairedDevice(deviceId);
          process.stdout.write(`Device removed.\n${recentText(recent)}`);
        } finally {
          await client.close();
        }
      },
    ),
  );
  return command;
}

interface RecentDevice {
  deviceId: string;
  name: string;
  createdAt: string;
}

/** A removed device can have paired a second one before its removal. */
export function recentText(recent: RecentDevice[] | undefined): string {
  if (!recent?.length) return "";
  const rows = recent.map(
    (device) => `  ${device.deviceId}  ${device.createdAt}  ${JSON.stringify(device.name)}\n`,
  );
  return `Paired in the last 7 days (check that you know them):\n${rows.join("")}`;
}

/** A running daemon keeps the device's connections open, so offline removal needs it stopped. */
async function revokeOffline(target: DaemonTarget, deviceId: string): Promise<void> {
  if (target.kind !== "instance") throw new Error("Offline removal needs a local daemon home");
  if (await readDaemonInstance(target.home)) {
    throw new Error("The daemon runs. Run this command without --offline.");
  }
  await revokePairedDevice(target.home, deviceId);
}
