import { createHash } from "node:crypto";
import { resolveSender, assertSenderDaemon } from "../../utils/send-sender.js";
import { readSendRoute, sshSend, readRemoteSendHost } from "../../utils/send-route.js";
import { type Command, Option } from "commander";
import type { AgentActiveTurnBehavior, AgentMessageDisposition } from "@getpaseo/protocol/messages";
import { collectMultiple } from "../../utils/command-options.js";
import { connectToDaemon } from "../../utils/client.js";
import type { AgentMessageReceipt } from "@getpaseo/client/internal/daemon-client";
import type {
  CommandOptions,
  SingleResult,
  OutputSchema,
  CommandError,
} from "../../output/index.js";
import { readFile } from "node:fs/promises";
import { extname, resolve } from "node:path";

/** Result type for agent send command */
export interface AgentSendResult {
  agentId: string;
<<<<<<< HEAD
  status:
    | "queued"
    | "sent"
    | "completed"
    | "timeout"
    | "permission"
    | "error"
    | "held"
    | "allowed"
    | "refused";
=======
  status: "queued" | "sent" | "completed" | "timeout" | "permission" | "error";
  /** How the host delivered the message when it did not stay queued. */
  disposition?: AgentMessageDisposition;
>>>>>>> refs/remotes/upstream/tags/v0.23.1
  /** What the host applied to an agent's message with a running turn. */
  activeTurnBehavior?: AgentActiveTurnBehavior;
  message: string;
}

/** Schema for agent send output */
export const agentSendSchema: OutputSchema<AgentSendResult> = {
  idField: "agentId",
  columns: [
    { header: "AGENT ID", field: "agentId", width: 12 },
    { header: "STATUS", field: "status", width: 12 },
    { header: "MESSAGE", field: "message", width: 40 },
  ],
};

export interface AgentSendOptions extends CommandOptions {
  notifyOnFinish?: boolean;
  steer?: boolean;
  queue?: boolean;
  from?: string;
  inboundOnly?: boolean;
  outboundMainOnly?: boolean;
  outboundServerOnly?: string;
  outboundParent?: string;
  outboundRefusal?: string;
  checkOnly?: boolean;
  behavior?: AgentActiveTurnBehavior;
  wait?: boolean;
  image?: string[];
  prompt?: string;
  promptFile?: string;
}

export function addSendOptions(cmd: Command): Command {
  return cmd
    .description("Send a message/task to an existing agent")
    .argument("<id>", "Agent ID (or prefix)")
    .argument("[prompt]", "The message to send")
    .option("--prompt <text>", "Provide the message inline as a flag")
    .option("--prompt-file <path>", "Read the message from a UTF-8 text file")
    .option("--image <path>", "Attach image(s) to the message", collectMultiple, [])
    .addOption(
      new Option(
        "--behavior <behavior>",
        "From an agent (PASEO_AGENT_ID set): steer (default) joins the running turn or waits until it ends if the provider cannot steer, queue waits for the running turn to end, interrupt replaces it. From a person: interrupt (default), steer, or queue",
      ).choices(["queue", "steer", "interrupt"]),
    )
    .option("--no-notify-on-finish", "Do not request a finish notice")
    .option("--steer", "Join the running turn")
    .option("--queue", "Wait for the current turn to end")
    .option(
      "--from <chat>",
      "The chat this message comes from, as <chat id> or <chat id>@<server id>, for a send relayed from another computer",
    )
    .option("--inbound-only", "Restrict a relayed send to the receiver's children and direct links")
    .option("--outbound-main-only", "Restrict a relayed role send to the current Main assistant")
    .option(
      "--outbound-server-only <id>",
      "Restrict a relayed send to its source-selected destination host",
    )
    .option(
      "--outbound-parent <lead>",
      "Source daemon check for a relayed send: the sender's own lead, as <lead id>@<server id>",
    )
    .option(
      "--outbound-refusal <text>",
      "Source daemon reporting-line refusal for a restricted relay",
    )
    .option("--check-only", "Check receiver admission without sending input")
    .option("--no-wait", "Return immediately without waiting for completion");
}

/**
 * Read image files and convert them to base64 data URIs
 */
async function readImageFiles(
  imagePaths: string[],
): Promise<Array<{ data: string; mimeType: string }>> {
  return Promise.all(
    imagePaths.map(async (path) => {
      try {
        const buffer = await readFile(path);
        const ext = extname(path).toLowerCase();

        let mimeType = "image/jpeg";
        switch (ext) {
          case ".png":
            mimeType = "image/png";
            break;
          case ".jpg":
          case ".jpeg":
            mimeType = "image/jpeg";
            break;
          case ".gif":
            mimeType = "image/gif";
            break;
          case ".webp":
            mimeType = "image/webp";
            break;
          default:
            mimeType = "image/jpeg";
        }

        return { data: buffer.toString("base64"), mimeType };
      } catch (err) {
        if (err && typeof err === "object" && "code" in err) throw err;
        const message = err instanceof Error ? err.message : String(err);
        throw {
          code: "IMAGE_READ_ERROR",
          message: `Failed to read image file: ${path}`,
          details: message,
        } satisfies CommandError;
      }
    }),
  );
}

async function resolvePromptInput(options: {
  promptArgument: string | undefined;
  promptOption: string | undefined;
  promptFile: string | undefined;
}): Promise<string> {
  const promptText = options.promptArgument?.trim();
  const promptOptionText = options.promptOption?.trim();
  const promptFilePath = options.promptFile?.trim();
  const providedSourceCount = [promptText, promptOptionText, promptFilePath].filter(Boolean).length;

  if (providedSourceCount > 1) {
    const error: CommandError = {
      code: "CONFLICTING_PROMPT_INPUT",
      message: "Provide exactly one of prompt argument, --prompt, or --prompt-file",
    };
    throw error;
  }

  if (promptText) {
    return options.promptArgument as string;
  }

  if (promptOptionText) {
    return options.promptOption as string;
  }

  if (!promptFilePath) {
    const error: CommandError = {
      code: "MISSING_PROMPT",
      message: "A prompt is required",
      details:
        "Usage: paseo agent send [options] <id> [prompt] | --prompt <text> | --prompt-file <path>",
    };
    throw error;
  }

  try {
    return await readFile(resolve(promptFilePath), "utf8");
  } catch (err) {
    if (err && typeof err === "object" && "code" in err) throw err;
    const message = err instanceof Error ? err.message : String(err);
    const error: CommandError = {
      code: "PROMPT_FILE_READ_ERROR",
      message: `Failed to read prompt file: ${promptFilePath}`,
      details: message,
    };
    throw error;
  }
}

type SendWaitState = Awaited<
  ReturnType<Awaited<ReturnType<typeof connectToDaemon>>["waitForFinish"]>
>;

function buildSendResult(agentIdArg: string, state: SendWaitState): AgentSendResult {
  const agentId = state.final?.id ?? agentIdArg;
  if (state.status === "timeout") {
    return { agentId, status: "timeout", message: "Timed out waiting for agent to finish" };
  }
  if (state.status === "permission") {
    return { agentId, status: "permission", message: "Agent is waiting for permission" };
  }
  if (state.status === "error") {
    return {
      agentId,
      status: "error",
      message: state.error ?? "Agent finished with error",
    };
  }
  return { agentId, status: "completed", message: "Agent completed processing the message" };
}

export function buildNoWaitResult(agentId: string, receipt: AgentMessageReceipt): AgentSendResult {
  return {
    agentId,
    status: receipt.deliveryStatus ?? "sent",
    ...(receipt.disposition ? { disposition: receipt.disposition } : {}),
    ...(receipt.activeTurnBehavior ? { activeTurnBehavior: receipt.activeTurnBehavior } : {}),
    message: sendReceiptMessage(receipt),
  };
}

function sendReceiptMessage(receipt: AgentMessageReceipt): string {
  if (receipt.deliveryStatus !== "queued") {
    return receipt.guidance ?? "Message sent, not waiting for completion";
  }
  // COMPAT(agentActiveTurnBehaviors): added in v0.17.2, remove after 2027-05-22 once daemon
  // floor >= v0.17.2. Older hosts return no guidance.
  return receipt.guidance ?? "Message queued for delivery after the current turn ends";
}

function validateSendMode(options: AgentSendOptions): void {
  const modes = [options.steer, options.queue].filter(Boolean);
  if (modes.length > 1)
    throw {
      code: "CONFLICTING_SEND_MODE",
      message: "Choose one of --steer or --queue",
    } satisfies CommandError;
  if (options.behavior && (options.steer || options.queue))
    throw {
      code: "CONFLICTING_SEND_MODE",
      message: "--behavior cannot be combined with --steer or --queue",
    } satisfies CommandError;
}

const SAME_SEND_WINDOW_MS = 10 * 60_000;

/**
 * An agent that sees "Delivery is unknown" usually runs the same send again. The same sender, receiver, text and
 * images in one 10-minute window give the same message ID, and the daemon's message receipt drops the copy.
 */
function sameSendMessageId(input: {
  senderId: string;
  agentId: string;
  prompt: string;
  images?: string[];
}): string {
  const hex = createHash("sha256")
    .update(
      JSON.stringify([
        input.senderId,
        input.agentId,
        input.prompt,
        input.images ?? [],
        Math.floor(Date.now() / SAME_SEND_WINDOW_MS),
      ]),
    )
    .digest("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-8${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

async function checkDestination(
  selected: NonNullable<Awaited<ReturnType<typeof readSendRoute>>>,
  info: { serverId?: string },
  check: Parameters<typeof withSourceCheck>[1] | null,
) {
  const destination = await readRemoteSendHost(selected.route);
  if (!destination.serverId || destination.serverId === info.serverId)
    throw new Error("Invalid destination host.");
  if (check?.outboundServerOnly && check.outboundServerOnly !== destination.serverId)
    throw new Error("Wrong destination host.");
  if (check?.outboundMainOnly && destination.mainAssistantId !== selected.agentId)
    throw new Error("This message must go to Main.");
}

async function routeMissingSend(
  error: unknown,
  client: Awaited<ReturnType<typeof connectToDaemon>>,
  agentId: string,
  prompt: string,
  sender: ReturnType<typeof resolveSender>,
  options: AgentSendOptions,
): Promise<AgentSendResult | null> {
  if (!error || typeof error !== "object" || !("code" in error) || error.code !== "AGENT_NOT_FOUND")
    return null;
  const selected = process.env.FULCRA_SEND_RELAYED === "1" ? null : await readSendRoute(agentId);
  const info = client.getLastServerInfoMessage();
  const localHost = info?.hostname || "the selected host";
  if (!selected)
    throw {
      code: "AGENT_NOT_FOUND",
      message: `Session not found on ${localHost} (local daemon). No configured SSH route was used.`,
    } satisfies CommandError;
  if (info?.features?.agentSendReceipts !== true)
    throw new Error("Update the source host to use configured SSH send routes.");
  const check = sender
    ? await client.checkAgentMessageRoute({
        kind: "outbound",
        senderId: sender.agentId,
        targetId: selected.agentId,
      })
    : null;
  await checkDestination(selected, info, check);
  const relayedSender = sender && check ? withSourceCheck(sender, check) : sender;
  return sshSend({
    ...selected,
    prompt,
    sender: relayedSender,
    localServerId: info?.serverId,
    localHost,
    options,
  });
}

/** The source daemon's reporting-line answer travels with the relayed sender. */
function withSourceCheck(
  sender: NonNullable<ReturnType<typeof resolveSender>>,
  check: {
    inboundOnly: boolean;
    outboundMainOnly?: true;
    outboundServerOnly?: string;
    outboundParent?: string;
    refusal?: string;
  },
): NonNullable<ReturnType<typeof resolveSender>> {
  // Only the source daemon's check may name the lead. A typed --outbound-parent is dropped here.
  const { outboundParent: _typed, ...stamped } = sender;
  return {
    ...stamped,
    ...(check.inboundOnly ? { inboundOnly: true as const } : {}),
    ...(check.outboundMainOnly ? { outboundMainOnly: true as const } : {}),
    ...(check.outboundServerOnly ? { outboundServerOnly: check.outboundServerOnly } : {}),
    ...(check.outboundParent ? { outboundParent: check.outboundParent } : {}),
    ...(check.refusal ? { refusal: check.refusal } : {}),
  };
}

function restrictedSender(options: AgentSendOptions): ReturnType<typeof resolveSender> {
  let sender = resolveSender({ from: options.from });
  if (
    options.inboundOnly ||
    options.outboundMainOnly ||
    options.outboundServerOnly ||
    options.outboundParent ||
    options.outboundRefusal
  ) {
    if (!options.from || !sender?.serverId)
      throw {
        code: "INVALID_FROM",
        message: "Restricted relay flags require --from with the original host identity.",
      } satisfies CommandError;
    sender = {
      ...sender,
      ...(options.inboundOnly ? { inboundOnly: true } : {}),
      ...(options.outboundMainOnly ? { outboundMainOnly: true } : {}),
      ...(options.outboundServerOnly ? { outboundServerOnly: options.outboundServerOnly } : {}),
      ...(options.outboundParent ? { outboundParent: options.outboundParent } : {}),
      ...(options.outboundRefusal ? { refusal: options.outboundRefusal } : {}),
    };
  }
  return sender;
}

async function checkSendAdmission(input: {
  client: Awaited<ReturnType<typeof connectToDaemon>>;
  sender: ReturnType<typeof resolveSender>;
  agentId: string;
  options: AgentSendOptions;
}): Promise<SingleResult<AgentSendResult> | undefined> {
  const { client, sender, agentId, options } = input;
  if (options.checkOnly) {
    const check = await client.checkAgentMessageRoute({
      kind: "inbound",
      agentId: agentId,
      sender: sender ?? undefined,
    });
    if (!check.allowed)
      throw {
        code: "SEND_REFUSED",
        message: check.reason ?? "The receiver refused this message.",
      } satisfies CommandError;
    return {
      type: "single",
      data: {
        agentId: agentId,
        status: "allowed",
        message: "Admission check passed. No input was sent.",
      },
      schema: agentSendSchema,
    };
  }
  if (
    (sender?.inboundOnly ||
      sender?.outboundMainOnly ||
      sender?.outboundServerOnly ||
      sender?.outboundParent) &&
    client.getLastServerInfoMessage()?.features?.agentSendReportingLines !== true
  )
    throw new Error("Update the host to enforce the source reporting-line restriction.");
  return undefined;
}

function stampedOptions(
  agentIdArg: string,
  promptInput: string,
  options: AgentSendOptions,
  sender: ReturnType<typeof resolveSender>,
) {
  let behavior = options.behavior;
  if (options.queue) behavior = "queue";
  if (options.steer) behavior = "steer";
  return {
    sender: sender ?? undefined,
    sourceAgentId: sender?.agentId,
    sourceAgentServerId: sender?.serverId,
    notifyOnFinish: options.notifyOnFinish,
    activeTurnBehavior: behavior ?? (sender ? "steer" : undefined),
    ...(sender && options.wait === false
      ? {
          messageId: sameSendMessageId({
            senderId: sender.agentId + "@" + (sender.serverId ?? ""),
            agentId: agentIdArg,
            prompt: promptInput,
            images: options.image,
          }),
        }
      : {}),
  };
}

export async function runSendCommand(
  agentIdArg: string,
  prompt: string | undefined,
  options: AgentSendOptions,
  _command: Command,
): Promise<SingleResult<AgentSendResult>> {
  // Validate arguments
  if (!agentIdArg || agentIdArg.trim().length === 0) {
    const error: CommandError = {
      code: "MISSING_AGENT_ID",
      message: "Agent ID is required",
      details: "Usage: paseo agent send [options] <id> [prompt]",
    };
    throw error;
  }

  validateSendMode(options);
  const sender = restrictedSender(options);
  const promptInput = await resolvePromptInput({
    promptArgument: prompt,
    promptOption: options.prompt,
    promptFile: options.promptFile,
  });

  const client = await connectToDaemon({ target: options.daemonTarget });
  let submitting = false;

  try {
    if (sender && !sender.serverId)
      await assertSenderDaemon({
        sender,
        serverId: client.getLastServerInfoMessage()?.serverId,
        target: options.daemonTarget,
      });
    const admission = await checkSendAdmission({ client, sender, agentId: agentIdArg, options });
    if (admission) return admission;
    // Read image files if provided
    const images =
      options.image && options.image.length > 0 ? await readImageFiles(options.image) : undefined;

    const stamped = stampedOptions(agentIdArg, promptInput, options, sender);
    submitting = true;
    const receipt = await client.sendAgentMessage(agentIdArg, promptInput, { images, ...stamped });
    submitting = false;

    // If --no-wait, return immediately
    if (options.wait === false) {
      return {
        type: "single",
        data: buildNoWaitResult(agentIdArg, receipt),
        schema: agentSendSchema,
      };
    }

    const state = await client.waitForFinish(agentIdArg, 600000); // 10 minute timeout

    return {
      type: "single",
      data: buildSendResult(agentIdArg, state),
      schema: agentSendSchema,
    };
  } catch (err) {
    const remote = submitting
      ? await routeMissingSend(err, client, agentIdArg, promptInput, sender, options)
      : null;
    if (remote) return { type: "single", data: remote, schema: agentSendSchema };

    // Re-throw CommandError as-is
    if (err && typeof err === "object" && "code" in err) {
      throw err;
    }

    const message = err instanceof Error ? err.message : String(err);
    const error: CommandError = {
      code: "SEND_FAILED",
      message: `Failed to send message: ${message}`,
    };
    throw error;
  } finally {
    await client.close().catch(() => {});
  }
}
