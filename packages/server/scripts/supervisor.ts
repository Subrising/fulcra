import { fork, spawn, type ChildProcess } from "child_process";
import path from "node:path";
import { readHostMemoryPressure, type MemoryPressureLevel } from "./memory-pressure.js";
import {
  createStream as createRotatingFileStream,
  type RotatingFileStream,
} from "rotating-file-stream";
import { signalProcessTree, withDetachedJobsPreserved } from "../src/utils/tree-kill.js";

const WORKER_HEARTBEAT_INTERVAL_MS = 1_000;
// FU-74: every stop has a hard deadline. A worker that has not exited 30 s after the request is killed with its tree.
const WORKER_TERMINATION_GRACE_MS = 30_000;
// FU-74: a worker that answers no heartbeat for this long has a blocked main thread (no RPC, no signal handling);
// it is restarted. Armed only after the worker's first answer, so a worker that never answers is left alone.
// 0.2.16.1: counted as missed heartbeat ticks, not wall time. After a sleep the interval fires once, so a
// healthy worker misses at most one tick and is not restarted.
const WORKER_UNRESPONSIVE_MS = 180_000;
// FU-362: a host short of memory can starve a healthy worker of heartbeat answers. Under warn or critical memory
// pressure the restart is deferred, up to this total unresponsive time. A restart under pressure adds load.
const WORKER_UNRESPONSIVE_HARD_CAP_MS = 900_000;
const PRESSURE_DEFER_LOG_INTERVAL_MS = 60_000;

interface SupervisorLogFileOptions {
  path: string;
  rotate: {
    maxSize: string;
    maxFiles: number;
  };
}

interface OwnedProcessMessage {
  type: "paseo:owned-process";
  action: "add" | "remove";
  pid: number;
}

type WorkerLifecycleMessage =
  | OwnedProcessMessage
  | {
      type: "paseo:shutdown";
      reason?: string;
      keepTerminals: boolean;
    }
  | {
      type: "paseo:ready";
      listen: string;
      serverId: string;
      ownerEndpoint?: string;
    }
  | {
      type: "paseo:restart";
      reason?: string;
      keepTerminals: boolean;
    }
  | {
<<<<<<< HEAD
      type: "paseo:worker-heartbeat";
=======
      type: "paseo:fatal";
      reason?: string;
      keepTerminals: boolean;
>>>>>>> refs/remotes/upstream/tags/v0.22.2
    };

interface SupervisorHeartbeatMessage {
  type: "paseo:supervisor-heartbeat";
}

interface SupervisorGracefulShutdownMessage {
  type: "paseo:graceful-shutdown";
  reason: string;
  keepTerminals: boolean;
}

export type SupervisorLifecycleLog = (message: string, fields?: Record<string, unknown>) => void;

interface SupervisorOptions {
  name: string;
  startupMessage: string;
  resolveWorkerEntry: () => string;
  workerArgs?: string[];
  workerEnv?: NodeJS.ProcessEnv;
  workerExecArgv?: string[];
  resolveWorkerSpawnSpec?: (workerEntry: string) => {
    command: string;
    args: string[];
    env?: NodeJS.ProcessEnv;
  } | null;
  spawn?: typeof spawn;
  fork?: typeof fork;
  onWorkerReady?: (message: {
    listen: string;
    serverId: string;
    ownerEndpoint?: string;
  }) => Promise<void> | void;
  onWorkerExit?: () => Promise<void> | void;
  restartOnCrash?: boolean;
  onSupervisorExit?: () => Promise<void> | void;
  // Closes every terminal the worker left. Runs after a kill-intent restart or stop once the
  // worker has exited (also after a forced kill), before a respawn, and on any supervisor
  // exit except a keep-terminals stop. A crash restart keeps terminals and skips it.
  cleanupTerminals?: (log: SupervisorLifecycleLog) => Promise<void>;
  logFile?: SupervisorLogFileOptions;
  /** Tests only: shorter liveness and termination times. */
  timings?: {
    heartbeatIntervalMs?: number;
    terminationGraceMs?: number;
    unresponsiveMs?: number;
    unresponsiveHardCapMs?: number;
    /** Tests only: replaces the host memory pressure reader. */
    readMemoryPressure?: () => Promise<MemoryPressureLevel>;
  };
}

export interface SupervisorController {
  requestShutdown(reason: string, options?: { keepTerminals?: boolean }): void;
}

function describeExit(code: number | null, signal: NodeJS.Signals | null): string {
  return signal ?? (typeof code === "number" ? `code ${code}` : "unknown");
}

<<<<<<< HEAD
function parseOwnedProcessMessage(msg: object): OwnedProcessMessage | null {
  if (
    !("pid" in msg) ||
    typeof msg.pid !== "number" ||
    !Number.isSafeInteger(msg.pid) ||
    msg.pid <= 0
  )
    return null;
  if (!("action" in msg) || (msg.action !== "add" && msg.action !== "remove")) return null;
  return { type: "paseo:owned-process", action: msg.action, pid: msg.pid };
=======
function nonEmptyString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim().length > 0 ? value : undefined;
}

function parseReadyLifecycleMessage(
  msg: Record<string, unknown>,
): Extract<WorkerLifecycleMessage, { type: "paseo:ready" }> | null {
  const listen = nonEmptyString(msg.listen);
  const serverId = nonEmptyString(msg.serverId);
  if (!listen || !serverId) return null;
  if (msg.ownerEndpoint !== undefined && !nonEmptyString(msg.ownerEndpoint)) return null;
  const ownerEndpoint = nonEmptyString(msg.ownerEndpoint);
  return {
    type: "paseo:ready",
    listen,
    serverId,
    ...(ownerEndpoint ? { ownerEndpoint } : {}),
  };
>>>>>>> refs/remotes/upstream/tags/v0.22.2
}

function parseLifecycleMessage(msg: unknown): WorkerLifecycleMessage | null {
  if (typeof msg !== "object" || msg === null || !("type" in msg)) {
    return null;
  }
<<<<<<< HEAD
  const type = (msg as { type?: unknown }).type;
  if (type === "paseo:owned-process") return parseOwnedProcessMessage(msg);
=======
  const record = msg as Record<string, unknown>;
  const type = record.type;
  if (type === "paseo:ready") {
    return parseReadyLifecycleMessage(record);
  }
  const reason = nonEmptyString(record.reason);
>>>>>>> refs/remotes/upstream/tags/v0.22.2
  if (type === "paseo:shutdown") {
    return {
      type: "paseo:shutdown",
      ...(reason ? { reason } : {}),
      keepTerminals: record.keepTerminals === true,
    };
  }
<<<<<<< HEAD
  if (type === "paseo:ready") {
    const { listen, serverId } = msg as { listen?: unknown; serverId?: unknown };
    if (typeof listen !== "string" || listen.trim().length === 0) {
      return null;
    }
    if (typeof serverId !== "string" || serverId.trim().length === 0) {
      return null;
    }
    return { type: "paseo:ready", listen, serverId };
  }
  if (type === "paseo:worker-heartbeat") {
    return { type: "paseo:worker-heartbeat" };
  }
=======
>>>>>>> refs/remotes/upstream/tags/v0.22.2
  if (type === "paseo:restart") {
    return {
      type: "paseo:restart",
      ...(reason ? { reason } : {}),
      keepTerminals: record.keepTerminals === true,
    };
  }
  if (type === "paseo:fatal") {
    return {
      type: "paseo:fatal",
      ...(reason ? { reason } : {}),
      keepTerminals: false,
    };
  }
  return null;
}

function toRotatingFileStreamSize(size: string): string {
  const trimmed = size.trim();
  const match = trimmed.match(/^(\d+)\s*([bBkKmMgG])?$/);
  if (!match) {
    return trimmed;
  }

  const value = match[1];
  const unit = (match[2] ?? "M").toUpperCase();
  return `${value}${unit}`;
}

// daemon.log is best effort: a full disk or a replaced log path must not take the
// supervisor, and with it the worker, down. A failed stream is dropped and a new one
// is opened on the next write, so logging resumes once the file is writable again.
function createDurableLog(
  options: SupervisorLogFileOptions | undefined,
  reportFailure: (message: string) => void,
) {
  let stream: RotatingFileStream | null = null;
  let failing = false;

  const open = (logFile: SupervisorLogFileOptions): RotatingFileStream => {
    const next = createRotatingFileStream(path.basename(logFile.path), {
      path: path.dirname(logFile.path),
      size: toRotatingFileStreamSize(logFile.rotate.maxSize),
      maxFiles: logFile.rotate.maxFiles,
    });
    next.on("error", (error) => {
      if (stream === next) {
        stream = null;
      }
      if (!failing) {
        failing = true;
        reportFailure(
          `Cannot write ${logFile.path}, will retry on the next log line: ${error.message}`,
        );
      }
    });
    return next;
  };

  return {
    write(chunk: string | Buffer): void {
      if (!options) {
        return;
      }
      stream ??= open(options);
      stream.write(chunk, (error) => {
        if (!error) {
          failing = false;
        }
      });
    },
    close(): Promise<void> {
      return new Promise((resolve) => {
        if (!stream) {
          resolve();
          return;
        }
        stream.end(() => resolve());
      });
    },
  };
}

// The program that started the daemon can close its end of stdout or stderr, as
// `paseo daemon run | head -1` does. Drop the output nobody reads and keep supervising
// the worker; daemon.log still records it.
function ignoreClosedOutput(error: NodeJS.ErrnoException): void {
  if (error.code !== "EPIPE") {
    throw error;
  }
}

export function runSupervisor(options: SupervisorOptions): SupervisorController {
  const restartOnCrash = options.restartOnCrash ?? false;
  const workerArgs = options.workerArgs ?? process.argv.slice(2);
  const workerEnv = { ...(options.workerEnv ?? process.env), PASEO_SUPERVISED: "1" };
  const workerExecArgv = options.workerExecArgv ?? ["--import", "tsx"];
  const resolveWorkerSpawnSpec = options.resolveWorkerSpawnSpec;
<<<<<<< HEAD
  const heartbeatIntervalMs = options.timings?.heartbeatIntervalMs ?? WORKER_HEARTBEAT_INTERVAL_MS;
  const terminationGraceMs = options.timings?.terminationGraceMs ?? WORKER_TERMINATION_GRACE_MS;
  const unresponsiveMs = options.timings?.unresponsiveMs ?? WORKER_UNRESPONSIVE_MS;
  const maxMissedTicks = Math.max(1, Math.ceil(unresponsiveMs / heartbeatIntervalMs));
  const hardCapMissedTicks = Math.max(
    maxMissedTicks,
    Math.ceil(
      (options.timings?.unresponsiveHardCapMs ?? WORKER_UNRESPONSIVE_HARD_CAP_MS) /
        heartbeatIntervalMs,
    ),
  );
  const readMemoryPressure = options.timings?.readMemoryPressure ?? readHostMemoryPressure;
=======
  const spawnProcess = options.spawn ?? spawn;
  const forkProcess = options.fork ?? fork;
>>>>>>> refs/remotes/upstream/tags/v0.22.2

  let child: ChildProcess | null = null;
  let ownedDetachedPids = new Set<number>();
  let restarting = false;
  let shuttingDown = false;
  let shutdownExitCode = 0;
  // The resolved terminal decision of the pending restart or stop. It survives the force-kill
  // path, so a hung kill restart still closes terminals before the respawn.
  let pendingKeepTerminals = false;
  let exiting = false;
  let lifecycleFailed = false;
  let publication = Promise.resolve();
  let forceKillTimer: NodeJS.Timeout | null = null;
  const durableLog = createDurableLog(options.logFile, (message) => {
    process.stderr.write(`[${options.name}] ${message}\n`);
  });

  const writeDurableChunk = (chunk: string | Buffer): void => {
    durableLog.write(chunk);
  };

  const writeLifecycleLog = (message: string, fields: Record<string, unknown> = {}): void => {
    writeDurableChunk(
      `${JSON.stringify({
        level: "info",
        time: new Date().toISOString(),
        pid: process.pid,
        name: options.name,
        msg: message,
        ...fields,
      })}\n`,
    );
  };

  const log = (message: string): void => {
    process.stderr.write(`[${options.name}] ${message}\n`);
    writeLifecycleLog(message);
  };

  const closeLogStream = (): Promise<void> => durableLog.close();

  const runTerminalCleanup = async (when: string): Promise<void> => {
    if (!options.cleanupTerminals) {
      return;
    }
    writeLifecycleLog("Closing terminals", { when });
    try {
      await options.cleanupTerminals(writeLifecycleLog);
      writeLifecycleLog("Terminal cleanup finished", { when });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      log(`Terminal cleanup not confirmed (${when}): ${message}`);
    }
  };

  const exitSupervisor = (code: number, exitOptions: { keepTerminals?: boolean } = {}): void => {
    if (exiting) {
      return;
    }
    exiting = true;
    const cleanup =
      exitOptions.keepTerminals === true
        ? Promise.resolve()
        : runTerminalCleanup("supervisor_exit");
    cleanup
      .then(() => options.onSupervisorExit?.())
      .catch((error) => {
        const message = error instanceof Error ? error.message : String(error);
        log(`Supervisor exit cleanup failed: ${message}`);
      })
      .then(closeLogStream)
      .finally(() => {
        process.exit(code);
      });
  };

  const clearForceKillTimer = (): void => {
    if (forceKillTimer) {
      clearTimeout(forceKillTimer);
      forceKillTimer = null;
    }
  };

  const scheduleForceKill = (reason: string): void => {
    if (!child) {
      return;
    }
    const currentChild = child;
    clearForceKillTimer();
    forceKillTimer = setTimeout(() => {
      forceKillTimer = null;
      if (child !== currentChild) {
        return;
      }
      writeLifecycleLog(
        "Worker did not exit after graceful shutdown request; forcing process tree kill",
        {
          reason,
          supervisorPid: process.pid,
          workerPid: currentChild.pid ?? null,
        },
      );
      void withDetachedJobsPreserved(
        () => signalProcessTree(currentChild, "SIGKILL"),
        ownedDetachedPids,
      ).catch((error) => {
        writeLifecycleLog("Failed to force-kill worker process tree", {
          error: error instanceof Error ? error.message : String(error),
          supervisorPid: process.pid,
          workerPid: currentChild.pid ?? null,
        });
      });
    }, terminationGraceMs);
    forceKillTimer.unref();
  };

  const spawnWorker = () => {
    ownedDetachedPids = new Set<number>();
    let workerEntry: string;
    try {
      // Resolve at spawn time so restarts pick up current filesystem state.
      workerEntry = options.resolveWorkerEntry();
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      log(`Failed to resolve worker entry: ${message}`);
      exitSupervisor(1);
      return;
    }

    const spawnSpec = resolveWorkerSpawnSpec?.(workerEntry) ?? null;
    // The supervisor receives terminal signals and orders shutdown over IPC.
    // Providers must stay alive until the worker has captured restart recovery.
    const detached = process.platform !== "win32";
    writeLifecycleLog("Spawning worker", { workerEntry });
    if (spawnSpec) {
<<<<<<< HEAD
      child = spawn(spawnSpec.command, spawnSpec.args, {
        detached,
        stdio: ["inherit", "pipe", "pipe", "ipc"],
        env: { ...(spawnSpec.env ?? workerEnv), PASEO_SUPERVISED: "1" },
      });
    } else {
      child = fork(workerEntry, workerArgs, {
        detached,
        stdio: ["inherit", "pipe", "pipe", "ipc"],
=======
      child = spawnProcess(spawnSpec.command, spawnSpec.args, {
        detached,
        stdio: ["ignore", "pipe", "pipe", "ipc"],
        env: spawnSpec.env ?? workerEnv,
        windowsHide: true,
      });
    } else {
      child = forkProcess(workerEntry, workerArgs, {
        detached,
        stdio: ["ignore", "pipe", "pipe", "ipc"],
>>>>>>> refs/remotes/upstream/tags/v0.22.2
        env: workerEnv,
        execArgv: workerExecArgv,
        windowsHide: true,
      });
    }

    const currentChild = child;
    let reachedReady = false;
    // Armed by the worker's first answer. A tick with no answer since the previous tick is a missed tick.
    let answering = false;
    let answeredSinceTick = false;
    let missedTicks = 0;
    let pressureCheckPending = false;
    let lastPressureDeferLogAt = 0;
    // Serialize endpoint writes with exit/clear before allowing another worker to spawn.
    const heartbeat = setInterval(() => {
      if (answering && child === currentChild && !restarting && !shuttingDown) {
        missedTicks = answeredSinceTick ? 0 : missedTicks + 1;
        answeredSinceTick = false;
        if (missedTicks >= maxMissedTicks) {
          const restartUnresponsive = (extra: Record<string, unknown> = {}) => {
            writeLifecycleLog("Worker answered no heartbeat; restarting it", {
              missedTicks,
              workerPid: currentChild.pid ?? null,
              ...extra,
            });
            answering = false;
            missedTicks = 0;
            // FULCRA(FU-657): a hung-worker restart keeps terminals, as before the merge (main had no kill
            // intent here). Only an explicit kill restart closes them.
            requestRestart("worker_unresponsive", true);
          };
          if (missedTicks >= hardCapMissedTicks) {
            restartUnresponsive({ reason: "hard_cap" });
            return;
          }
          if (!pressureCheckPending) {
            pressureCheckPending = true;
            void (async () => {
              let level: MemoryPressureLevel = "unknown";
              try {
                level = await readMemoryPressure();
              } catch {
                level = "unknown";
              }
              pressureCheckPending = false;
              // The worker may have answered, exited or been replaced while the read ran.
              if (
                !answering ||
                answeredSinceTick ||
                child !== currentChild ||
                restarting ||
                shuttingDown ||
                missedTicks < maxMissedTicks
              ) {
                return;
              }
              if (level === "warn" || level === "critical") {
                const at = Date.now();
                if (at - lastPressureDeferLogAt >= PRESSURE_DEFER_LOG_INTERVAL_MS) {
                  lastPressureDeferLogAt = at;
                  writeLifecycleLog(
                    "Worker unresponsive under host memory pressure; deferring restart",
                    { missedTicks, level },
                  );
                }
                return;
              }
              restartUnresponsive();
            })();
          }
        }
      }
      const message: SupervisorHeartbeatMessage = { type: "paseo:supervisor-heartbeat" };
      if (currentChild.connected) {
        currentChild.send?.(message, (error) => {
          if (error) {
            writeLifecycleLog("Worker heartbeat IPC send failed", {
              error: error instanceof Error ? error.message : String(error),
            });
          }
        });
      } else {
        writeLifecycleLog("Worker heartbeat skipped because IPC channel is disconnected");
      }
    }, heartbeatIntervalMs);
    heartbeat.unref();

    child.on("disconnect", () => {
      writeLifecycleLog("Worker IPC channel disconnected");
    });

    child.stdout?.on("data", (chunk: Buffer) => {
      process.stdout.write(chunk);
      writeDurableChunk(chunk);
    });

    child.stderr?.on("data", (chunk: Buffer) => {
      process.stderr.write(chunk);
      writeDurableChunk(chunk);
    });

    child.on("message", (msg: unknown) => {
      const lifecycleMessage = parseLifecycleMessage(msg);
      if (!lifecycleMessage || child !== currentChild) {
        return;
      }

      if (lifecycleMessage.type === "paseo:owned-process") {
        if (lifecycleMessage.action === "add") ownedDetachedPids.add(lifecycleMessage.pid);
        else ownedDetachedPids.delete(lifecycleMessage.pid);
        return;
      }
      if (lifecycleMessage.type === "paseo:worker-heartbeat") {
        answering = true;
        answeredSinceTick = true;
        return;
      }

      if (lifecycleMessage.type === "paseo:ready") {
        reachedReady = true;
        writeLifecycleLog("Worker ready", { listen: lifecycleMessage.listen });
        publication = publication
          .then(() =>
            options.onWorkerReady?.({
              listen: lifecycleMessage.listen,
              serverId: lifecycleMessage.serverId,
              ...(lifecycleMessage.ownerEndpoint
                ? { ownerEndpoint: lifecycleMessage.ownerEndpoint }
                : {}),
            }),
          )
          .catch((error) => {
            lifecycleFailed = true;
            const message = error instanceof Error ? error.message : String(error);
            log(`Worker ready callback failed: ${message}`);
            requestShutdown("endpoint_publication_failed");
          });
        return;
      }

      if (lifecycleMessage.type === "paseo:shutdown") {
        const reason = lifecycleMessage.reason ?? "worker_requested_shutdown";
        writeLifecycleLog("Worker requested shutdown", {
          reason,
          keepTerminals: lifecycleMessage.keepTerminals,
        });
        requestShutdown(reason, { keepTerminals: lifecycleMessage.keepTerminals });
        return;
      }

      if (lifecycleMessage.type === "paseo:fatal") {
        const reason = lifecycleMessage.reason ?? "worker_fatal_shutdown";
        writeLifecycleLog("Worker reported fatal error; shutting down without restart", {
          reason,
          keepTerminals: false,
        });
        requestShutdown(reason, { keepTerminals: false, exitCode: 1 });
        return;
      }

      const reason = lifecycleMessage.reason ?? "worker_requested_restart";
      writeLifecycleLog("Worker requested restart", {
        reason,
        keepTerminals: lifecycleMessage.keepTerminals,
      });
      requestRestart(reason, lifecycleMessage.keepTerminals);
    });

    child.on("error", (error) => {
      lifecycleFailed = true;
      log(`Worker spawn failed: ${error.message}`);
      exitSupervisor(1);
    });

    child.on("exit", (code, signal) => {
      clearInterval(heartbeat);
      clearForceKillTimer();
      child = null;
      publication = publication
        .then(() => options.onWorkerExit?.())
        .catch((error) => {
          lifecycleFailed = true;
          log(`Worker exit callback failed: ${String(error)}`);
        });
      void publication.then(() => {
        const exitDescriptor = describeExit(code, signal);
        writeLifecycleLog("Worker exited", { code, signal, exit: exitDescriptor });

        if (lifecycleFailed || (!reachedReady && !shuttingDown)) {
          log(`Worker exited before successful readiness (${exitDescriptor}). Supervisor exiting.`);
          exitSupervisor(1);
          return;
        }

        if (shuttingDown) {
          log(`Worker exited (${exitDescriptor}). Supervisor shutting down.`);
          exitSupervisor(lifecycleFailed ? 1 : shutdownExitCode, {
            keepTerminals: pendingKeepTerminals,
          });
          return;
        }

        const crashed =
          restartOnCrash &&
          ((code !== 0 && code !== null) || (signal !== null && signal !== "SIGTERM"));

        if (restarting || crashed) {
          const closeTerminals = restarting && !pendingKeepTerminals;
          restarting = false;
          pendingKeepTerminals = false;
          log(
            crashed && !closeTerminals
              ? `Worker crashed (${exitDescriptor}). Restarting worker...`
              : `Worker exited (${exitDescriptor}). Restarting worker...`,
          );
          if (!closeTerminals) {
            spawnWorker();
            return;
          }
          // The replacement daemon must never adopt terminals the user asked to close.
          void runTerminalCleanup("before_respawn").then(() => {
            if (!shuttingDown) {
              spawnWorker();
            }
            return;
          });
          return;
        }

        log(`Worker exited (${exitDescriptor}). Supervisor exiting.`);
        exitSupervisor(typeof code === "number" ? code : 1);
        return;
      });
    });
  };

  const requestWorkerShutdown = (reason: string): void => {
    if (!child) {
      return;
    }
    const currentChild = child;
    const message: SupervisorGracefulShutdownMessage = {
      type: "paseo:graceful-shutdown",
      reason,
      keepTerminals: pendingKeepTerminals,
    };
    writeLifecycleLog("Supervisor requesting graceful worker shutdown", {
      reason,
      keepTerminals: pendingKeepTerminals,
      supervisorPid: process.pid,
      workerPid: currentChild.pid ?? null,
    });
    if (!currentChild.connected) {
      writeLifecycleLog("Graceful worker shutdown IPC unavailable", {
        reason,
        supervisorPid: process.pid,
        workerPid: currentChild.pid ?? null,
      });
      return;
    }
    currentChild.send?.(message, (error) => {
      if (error) {
        writeLifecycleLog("Graceful worker shutdown IPC send failed", {
          error: error instanceof Error ? error.message : String(error),
          reason,
          supervisorPid: process.pid,
          workerPid: currentChild.pid ?? null,
        });
      }
    });
  };

  const requestRestart = (reason: string, keepTerminals: boolean) => {
    if (!child || restarting || shuttingDown) {
      return;
    }
    restarting = true;
    pendingKeepTerminals = keepTerminals;
    writeLifecycleLog("Restart requested", { reason, keepTerminals });
    log(`${reason}. Stopping worker for restart...`);
    requestWorkerShutdown(reason);
    scheduleForceKill(reason);
  };

  const requestShutdown = (
    reason: string,
    shutdownOptions: { keepTerminals?: boolean; exitCode?: number } = {},
  ) => {
    if (shutdownOptions.exitCode !== undefined && shutdownOptions.exitCode !== 0) {
      shutdownExitCode = shutdownOptions.exitCode;
    }
    if (shuttingDown) {
      return;
    }
    shuttingDown = true;
    restarting = false;
    pendingKeepTerminals = shutdownOptions.keepTerminals === true;
    writeLifecycleLog("Supervisor shutdown requested", {
      reason,
      keepTerminals: pendingKeepTerminals,
      exitCode: shutdownExitCode,
    });
    log(`${reason}. Stopping worker...`);
    if (!child) {
      void publication.then(() => {
        exitSupervisor(lifecycleFailed ? 1 : shutdownExitCode, {
          keepTerminals: pendingKeepTerminals,
        });
        return;
      });
      return;
    }
    requestWorkerShutdown(reason);
    scheduleForceKill(reason);
  };

  const forwardSignal = (signal: NodeJS.Signals) => {
    requestShutdown(`supervisor_received_${signal}`);
  };

  process.on("SIGINT", () => forwardSignal("SIGINT"));
  process.on("SIGTERM", () => forwardSignal("SIGTERM"));
  process.stdout.on("error", ignoreClosedOutput);
  process.stderr.on("error", ignoreClosedOutput);

  process.stdout.write(`[${options.name}] ${options.startupMessage}\n`);
  writeLifecycleLog(options.startupMessage);
  spawnWorker();

  return { requestShutdown };
}
