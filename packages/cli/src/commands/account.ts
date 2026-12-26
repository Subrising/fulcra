import path from "node:path";
import { Command } from "commander";
import {
  accountStatus,
  publicAccountText,
  readAccountsAsync,
  sessionAccounts,
  switchSession,
} from "@getpaseo/server/fulcra-accounts";
import { connectToDaemon } from "../utils/client.js";
import { terminalSafe } from "../utils/terminal-text.js";
import { selectDaemonTarget } from "../utils/daemon-target.js";
import { resolveAgentEntry } from "../utils/agent-directory.js";
import { addJsonAndDaemonHostOptions } from "../utils/command-options.js";
import { withOutput, type CommandOptions, type OutputSchema } from "../output/index.js";

/** One row of `account ls`, with the field names of 0.2.48: scripts read them. */
export interface AccountRow {
  id: string;
  name: string;
  provider?: string;
  status: { state: string; until?: string; reason?: string; source?: string };
  isDefault?: boolean;
}

function localHome(command: Command) {
  const selected = selectDaemonTarget(command.optsWithGlobals(), process.env, true);
  if (selected.kind !== "instance") throw new Error("Select a local home");
  return { selected, root: path.join(selected.home, "command-centre") };
}

/**
 * Checks a named account for `fulcra run --account` with the daemon that runs the session. Returns the
 * account's name; the errors are those of 0.2.48.
 */
export async function resolveRunAccount(
  client: {
    checkRunAccount(
      provider: string,
      account: string,
    ): Promise<{ name: string | null; error: { code: string; message: string } | null }>;
  },
  account: string,
  provider: string,
): Promise<string> {
  const checked = await client.checkRunAccount(provider, account);
  if (checked.name !== null) return checked.name;
  throw checked.error ?? { code: "ACCOUNT_UNAVAILABLE", message: "The account cannot be used" };
}

export async function listAccounts(root: string, agentId?: string): Promise<AccountRow[]> {
  const state = await readAccountsAsync(root);
  const provider = agentId ? state.assignments[agentId]?.provider : undefined;
  const rows: AccountRow[] =
    agentId && provider
      ? sessionAccounts(state, agentId, provider).accounts.map((entry) =>
          Object.assign(entry, { provider }),
        )
      : state.accounts.map((entry) => ({
          id: entry.id,
          name: entry.name,
          provider: entry.provider,
          status: accountStatus(entry),
          isDefault: state.defaults?.[entry.provider] === entry.id,
        }));
  for (const row of rows) {
    row.name = shownText(row.name, "Unnamed");
    // The reason is text from a provider: it must not reach the terminal as it came.
    const { reason } = row.status;
    if (reason !== undefined)
      row.status = { ...row.status, reason: shownText(reason, "Not usable") };
  }
  return rows;
}

/** Without secrets and without control characters, the C1 range included. */
function shownText(value: string, fallback: string): string {
  return publicAccountText(value.replace(/[\u0080-\u009f]/g, " "), fallback);
}

/** The table says plainly that a refused account cannot be used. JSON output keeps "revoked". */
function statusLabel(status: AccountRow["status"]): string {
  return status.state === "revoked" ? "not usable" : status.state;
}

function statusReason(status: AccountRow["status"]): string {
  if (status.state === "revoked") return status.reason || "token revoked or invalid";
  if (status.state === "limited") return `limit until ${status.until ?? "unknown"}`;
  return "";
}

const listSchema: OutputSchema<AccountRow> = {
  idField: "id",
  columns: [
    { header: "ACCOUNT", field: "name" },
    { header: "PROVIDER", field: (row) => row.provider ?? "" },
    { header: "STATUS", field: (row) => statusLabel(row.status) },
    { header: "SOURCE", field: (row) => row.status.source ?? "" },
    { header: "REASON", field: (row) => statusReason(row.status) },
  ],
};

interface AccountOptions extends CommandOptions {
  agent?: string;
  force?: boolean;
}

interface SwitchClient {
  checkAgentReload(agentId: string): Promise<string[]>;
  refreshAgent(
    agentId: string,
    requestId?: string,
    options?: { force?: boolean },
  ): Promise<unknown>;
}

export async function switchAccountSession(
  client: SwitchClient,
  root: string,
  session: { id: string; provider: string },
  account: string,
  force: boolean,
) {
  // FU-496: the switch restarts the session's process. Ask first, so a refusal changes nothing.
  const work = (await client.checkAgentReload(session.id)).map(terminalSafe);
  if (work.length > 0 && !force) {
    throw new Error(
      `This session has background work that a switch ends: ${work.join(", ")}. Wait until it ends, stop it, or use --force.`,
    );
  }
  const result = await switchSession(root, {
    sessionId: session.id,
    provider: session.provider,
    account,
  });
  if (!result.ok) throw new Error(result.message ?? "The account could not be switched.");
  let message = result.message ?? "Switched account.";
  if (result.moved === "switch") {
    try {
      await client.refreshAgent(session.id, undefined, force ? { force } : {});
    } catch (error) {
      throw new Error(
        "Assignment saved. Session reload failed. Check the session before sending.",
        {
          cause: error,
        },
      );
    }
    if (work.length > 0) message += ` Ended by the reload: ${work.join(", ")}.`;
  }
  return { agentId: session.id, message };
}

async function switchAccount(command: Command, account: string, agent: string, force: boolean) {
  const { selected, root } = localHome(command);
  const client = await connectToDaemon({ target: selected });
  try {
    const record = await resolveAgentEntry(client, agent);
    if (!record || record.archivedAt) throw new Error("Select an open session");
    if (record.status === "running" || record.status === "initializing") {
      throw new Error("Wait for the current turn before switching accounts");
    }
    return await switchAccountSession(client, root, record, account, force);
  } finally {
    await client.close();
  }
}

export function createAccountCommand() {
  const cmd = new Command("account").description("Manage local Fulcra pool accounts");
  addJsonAndDaemonHostOptions(
    cmd.command("ls").alias("list").option("--agent <id>", "List accounts for this session"),
  ).action(
    withOutput<AccountRow, []>(async (options: AccountOptions, command: Command) => ({
      type: "list" as const,
      data: await listAccounts(localHome(command).root, options.agent),
      schema: listSchema,
    })),
  );
  addJsonAndDaemonHostOptions(
    cmd
      .command("use")
      .argument("<name>", "Account name or ID")
      .requiredOption("--agent <id>", "Session to switch to this account")
      .option("--force", "Switch also when it ends background work of the session"),
  ).action(
    withOutput(async (name: string, options: AccountOptions, command: Command) => ({
      type: "single" as const,
      data: await switchAccount(command, name, options.agent!, options.force === true),
      schema: {
        idField: "agentId" as const,
        columns: [
          { header: "SESSION", field: "agentId" as const },
          { header: "RESULT", field: "message" as const },
        ],
      },
    })),
  );
  return cmd;
}
