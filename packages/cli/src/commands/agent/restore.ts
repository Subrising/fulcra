import { Command } from "commander";
import { connectToDaemon } from "../../utils/client.js";
import { resolveAgentEntry, type AgentLookupClient } from "../../utils/agent-directory.js";
import type { CommandOptions, SingleResult, OutputSchema } from "../../output/index.js";

interface AgentRestoreResult {
  agentId: string;
  status: "restored";
}
const restoreSchema: OutputSchema<AgentRestoreResult> = {
  idField: "agentId",
  columns: [
    { header: "AGENT ID", field: "agentId" },
    { header: "STATUS", field: "status" },
  ],
};
export function addRestoreOptions(cmd: Command): Command {
  return cmd
    .description("Restore an archived agent with its original ID")
    .argument("<id>", "Agent ID, prefix, or name");
}
export async function runRestoreCommand(
  id: string,
  options: CommandOptions,
  _command: Command,
): Promise<SingleResult<AgentRestoreResult>> {
  return restoreAgent(id, options);
}

interface RestoreClient extends AgentLookupClient {
  unarchiveAgent(id: string): Promise<void>;
  close(): Promise<void>;
}

export async function restoreAgent(
  id: string,
  options: CommandOptions,
  connect: (
    options: Parameters<typeof connectToDaemon>[0],
  ) => Promise<RestoreClient> = connectToDaemon,
): Promise<SingleResult<AgentRestoreResult>> {
  if (!id?.trim()) throw new Error("Agent ID is required");
  const client = await connect({ target: options.daemonTarget });
  try {
    const agent = await resolveAgentEntry(client, id);
    if (!agent) throw new Error("Agent not found");
    if (agent.archivedAt) await client.unarchiveAgent(agent.id);
    return {
      type: "single",
      data: { agentId: agent.id, status: "restored" },
      schema: restoreSchema,
    };
  } finally {
    await client.close();
  }
}
