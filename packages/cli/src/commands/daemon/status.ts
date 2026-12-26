import { Command } from "commander";
import { DaemonConnectionError } from "@getpaseo/client/internal/daemon-client-core";
import {
  readDaemonInstance,
  readDaemonConfigSummary,
  isSameDaemonInstance,
  DaemonInstanceError,
} from "@getpaseo/server/daemon-control";
import {
  connectToDaemon,
  defaultConnectTimeout,
  buildDaemonConnectionCommandError,
} from "../../utils/client.js";
import { withOutput, toCommandError, type CommandOptions } from "../../output/index.js";
import { addJsonAndDaemonHostOptions } from "../../utils/command-options.js";
import { describeDaemonTarget, type DaemonTarget } from "../../utils/daemon-target.js";

export function daemonStatusCommand(): Command {
  return addJsonAndDaemonHostOptions(
<<<<<<< HEAD
    new Command("status")
      .description("Observe the selected daemon and its published endpoint")
      .option("--send-routing", "Read reporting-line metadata for an SSH send"),
  ).action(withOutput(runStatusCommand));
=======
    new Command("status").description("Observe the selected daemon and its published endpoint"),
  )
    .allowExcessArguments(false)
    .action(withOutput(runStatusCommand));
>>>>>>> refs/remotes/upstream/tags/v0.22.2
}

export async function runStatusCommand(
  options: CommandOptions & { sendRouting?: boolean },
  _command: Command,
) {
  const target = options.daemonTarget;
  const instance = target.kind === "instance" ? await readDaemonInstance(target.home) : null;
  const local =
    target.kind === "instance"
      ? await localStatus(target.home, instance)
      : { host: describeDaemonTarget(target) };
  const timeout = defaultConnectTimeout(target, target.kind === "endpoint" ? undefined : 1_500);
  const observed =
    target.kind === "endpoint" || instance?.listen
<<<<<<< HEAD
      ? await probeDaemonStatus(target, instance, local, options.sendRouting === true)
=======
      ? await probeDaemonStatus({ target, instance, local, timeout })
>>>>>>> refs/remotes/upstream/tags/v0.22.2
      : { connectedDaemon: "not_probed" };
  const data: Record<string, unknown> = { ...local, ...observed };
  return {
    type: "single" as const,
    data,
    schema: {
      idField: () => "daemon",
      columns: [],
      renderHuman: () =>
        Object.entries(data)
          .filter(([, value]) => value !== undefined)
          .map(
            ([key, value]) =>
              `${key}: ${typeof value === "object" ? JSON.stringify(value) : value}`,
          )
          .join("\n"),
    },
  };
}

<<<<<<< HEAD
const STATUS_CONNECT_TIMEOUT_MS = 5_000;

async function probeDaemonStatus(
  target: DaemonTarget,
  instance: Awaited<ReturnType<typeof readDaemonInstance>>,
  local: Record<string, unknown>,
  sendRouting = false,
) {
=======
async function probeDaemonStatus({
  target,
  instance,
  local,
  timeout,
}: {
  target: DaemonTarget;
  instance: Awaited<ReturnType<typeof readDaemonInstance>>;
  local: Record<string, unknown>;
  timeout: number;
}) {
>>>>>>> refs/remotes/upstream/tags/v0.22.2
  let connectedDaemon = "unreachable";
  let note: string | undefined;
  let live: Record<string, unknown> = {};
  let client: Awaited<ReturnType<typeof connectToDaemon>> | undefined;
  try {
<<<<<<< HEAD
    // FULCRA: the daemon checks a supplied password with bcrypt (cost 12) before it answers. On a slow or busy host
    // that can pass 1.5 s, and a wrong password then read as "unreachable". A refused connection still fails at once.
    client = await connectToDaemon({
      target,
      instance: instance ?? undefined,
      timeout: STATUS_CONNECT_TIMEOUT_MS,
=======
    client = await connectToDaemon({
      target,
      instance: instance ?? undefined,
      timeout,
>>>>>>> refs/remotes/upstream/tags/v0.22.2
    });
  } catch (error) {
    const failure = buildDaemonConnectionCommandError({ target, error });
    if (target.kind === "endpoint") throw failure;
    connectedDaemon = "unreachable";
    if (failure.code === "AUTH_REQUIRED") connectedDaemon = "auth_required";
    if (failure.code === "AUTH_FAILED") connectedDaemon = "auth_failed";
    note = failure.message;
  }
  if (!client) return { connectedDaemon, note };
  try {
    let requestError: unknown;
    const status = await client.getDaemonStatus({ timeout }).catch((error: unknown) => {
      requestError = error;
      return null;
    });
    // Recheck even when the RPC times out before combining local and live observations.
    const current = target.kind === "instance" ? await readDaemonInstance(target.home) : null;
    if (instance && (!current || !isSameDaemonInstance(instance, current)))
      throw new DaemonInstanceError(
        "DAEMON_REPLACED",
        "Supervisor exited or was replaced during status observation.",
      );
    const info = client.getLastServerInfoMessage();
    live = {
      serverId: info?.serverId,
      daemonVersion: info?.version,
      ...(await routingStatus(client, sendRouting)),
    };
    connectedDaemon = client.isConnected ? "reachable" : "unreachable";
    if (!status) {
      const failure = toCommandError(requestError);
      note = `Status details unavailable (${failure.code}): ${failure.message}`;
      if (
        target.kind === "endpoint" ||
        !client.isConnected ||
        !(requestError instanceof DaemonConnectionError) ||
        requestError.code !== "DAEMON_REQUEST_TIMEOUT"
      ) {
        throw { ...failure, message: note, details: { ...local, ...live, connectedDaemon } };
      }
    } else {
      live = {
        ...live,
        daemonVersion: status.version,
        workerPid: status.pid,
        daemonNode: status.nodePath,
        providers: status.providers,
        relay: status.relay,
        tailscale: status.tailscale,
        extraListeners: status.extraListeners,
        ...(status.terminalsUnavailable ? { terminals: status.terminalsUnavailable } : {}),
        terminalCleanupUnconfirmed: status.terminalCleanupUnconfirmed,
      };
    }
  } finally {
    await client.close();
  }
  return { ...live, connectedDaemon, note };
}

async function localStatus(home: string, instance: Awaited<ReturnType<typeof readDaemonInstance>>) {
  let localDaemon = "stopped";
  if (instance) localDaemon = instance.listen ? "running" : "not_ready";
  const { configuredListen, logPath } = await readDaemonConfigSummary(home);
  return {
    home,
    pid: instance?.pid ?? null,
    startedAt: instance?.startedAt ?? null,
    listen: instance?.listen ?? null,
    ownerEndpoint: instance?.ownerEndpoint,
    serverId: instance?.serverId ?? undefined,
    hostname: instance?.hostname ?? null,
    configuredListen,
    localDaemon,
    desktopManaged: instance?.desktopManaged === true,
    logPath,
  };
}

async function routingStatus(
  client: Awaited<ReturnType<typeof connectToDaemon>>,
  enabled: boolean,
) {
  return enabled ? { sendRouting: await client.checkAgentMessageRoute({ kind: "metadata" }) } : {};
}
