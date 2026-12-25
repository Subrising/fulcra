import path from "node:path";
import { Command } from "commander";
import {
  accountStatus,
  accountStatusText,
  publicAccountText,
  readAccountsAsync,
  sessionAccounts,
  switchSession,
} from "@getpaseo/server/fulcra-accounts";
import { connectToDaemon } from "../utils/client.js";
import { selectDaemonTarget } from "../utils/daemon-target.js";
import { resolveAgentEntry } from "../utils/agent-directory.js";

export function createAccountCommand() {
  const cmd = new Command("account").description("Manage local Fulcra pool accounts");
  const target = () => {
    const selected = selectDaemonTarget(cmd.optsWithGlobals(), process.env, true);
    if (selected.kind !== "instance") throw new Error("Select a local home");
    return { selected, root: path.join(selected.home, "command-centre") };
  };
  cmd
    .command("ls")
    .alias("list")
    .option("--agent <id>")
    .action(async ({ agent }) => {
      const { root } = target();
      const state = await readAccountsAsync(root);
      const provider = agent && state.assignments[agent]?.provider;
      const accounts = provider
        ? sessionAccounts(state, agent, provider).accounts
        : state.accounts.map((entry) => ({ name: entry.name, status: accountStatus(entry) }));
      for (const entry of accounts) {
        console.log(publicAccountText(entry.name, "Unnamed"), accountStatusText(entry.status));
      }
    });
  cmd
    .command("use")
    .argument("<name>")
    .requiredOption("--agent <id>")
    .action(async (account: string, { agent }) => {
      const { selected, root } = target();
      const client = await connectToDaemon({ target: selected });
      try {
        const record = await resolveAgentEntry(client, agent);
        if (!record || record.archivedAt) throw new Error("Select an open session");
        if (record.status === "running" || record.status === "initializing") {
          throw new Error("Wait for the current turn before switching accounts");
        }
        const result = await switchSession(root, {
          sessionId: record.id,
          provider: record.provider,
          account,
        });
        if (!result.ok) throw new Error(result.message ?? "The switch failed");
        if (result.moved === "switch") {
          try {
            await client.refreshAgent(record.id);
          } catch {
            throw new Error(
              "Assignment saved. Session reload failed. Check the session before sending.",
            );
          }
        }
        console.log("Account selected");
      } finally {
        await client.close();
      }
    });
  return cmd;
}
