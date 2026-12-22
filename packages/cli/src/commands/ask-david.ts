import { Command } from "commander";
import { readFileSync } from "node:fs";
import { z } from "zod";
import { controllerPluginIdFromTrustedReports } from "@getpaseo/protocol/bundled-controller";
import { connectToDaemon } from "../utils/client.js";
import { addDaemonHostOption, withGlobalOptions } from "../utils/command-options.js";
import type { DaemonTarget } from "../utils/daemon-target.js";
import { AskCommandError, type AskClient } from "./ask.js";

// `fulcra ask-david --file card.json`: puts a question on the owner's For you screen. The host runs the card check and
// refuses a card that a person on a phone cannot answer; every reason is printed. `fulcra ask` is another command.

const reply = z.object({
  ok: z.boolean(),
  refused: z.array(z.object({ card: z.string(), reasons: z.array(z.string()) })),
});
export type AskDavidReply = z.infer<typeof reply>;

/** One card, or a list of cards. */
export function readCards(text: string): unknown[] {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch (error) {
    throw new AskCommandError(
      "BAD_INPUT",
      `The file is not valid JSON: ${(error as Error).message}`,
    );
  }
  const cards = Array.isArray(value) ? value : [value];
  if (!cards.length) throw new AskCommandError("BAD_INPUT", "The file has no card");
  return cards;
}

export async function askDavid(client: AskClient, cards: unknown[]): Promise<AskDavidReply> {
  const catalog = await client.getPluginCatalog?.().catch(() => undefined);
  const plugin = controllerPluginIdFromTrustedReports(catalog?.trustedPlugins);
  return reply.parse(await client.invokePluginRpc(plugin, "organization.for-you.ask", { cards }));
}

export function refusalText(refused: AskDavidReply["refused"]): string {
  return refused
    .flatMap(({ card, reasons }) => [`Refused: ${card}`, ...reasons.map((r) => `  - ${r}`)])
    .join("\n");
}

export function createAskDavidCommand(): Command {
  const cmd = new Command("ask-david")
    .description(
      "Put a question on the owner's For you screen, as a card that takes seconds to answer",
    )
    .requiredOption(
      "--file <path>",
      'JSON file with one card or a list of cards, or "-" for standard input',
    );
  addDaemonHostOption(cmd).action(
    withGlobalOptions(async (options: { file: string; daemonTarget: DaemonTarget }) => {
      try {
        const cards = readCards(readFileSync(options.file === "-" ? 0 : options.file, "utf8"));
        const client = await connectToDaemon({ target: options.daemonTarget });
        try {
          const result = await askDavid(client, cards);
          if (result.ok)
            process.stdout.write(
              `${cards.length === 1 ? "1 card waits" : `${cards.length} cards wait`} for an answer. The answer comes to the owner session of each card.\n`,
            );
          else {
            process.stderr.write(`${refusalText(result.refused)}\nNo card was saved.\n`);
            process.exitCode = 1;
          }
        } finally {
          await client.close().catch(() => {});
        }
      } catch (error) {
        process.stderr.write(`${(error as Error).message}\n`);
        process.exitCode = 1;
      }
    }),
  );
  return cmd;
}
