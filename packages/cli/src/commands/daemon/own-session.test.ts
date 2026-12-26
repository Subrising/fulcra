import { Command } from "commander";
import { afterEach, expect, test, vi } from "vitest";
import { createStopCommandRunner, type StopCommandDeps } from "./stop.js";

afterEach(() => {
  vi.unstubAllEnvs();
});

function fakeDaemon() {
  const shutdowns: string[] = [];
  const deps: StopCommandDeps = {
    connectToDaemon: async () => ({
      getLastServerInfoMessage: () => ({
        status: "server_info",
        serverId: "srv_target",
        version: "0.22.2",
        features: {},
      }),
      shutdownServer: async () => {
        shutdowns.push("shutdown");
        return { status: "shutdown_requested", clientId: "c", requestId: "r" };
      },
      close: async () => undefined,
    }),
  };
  const stop = (extra: Record<string, unknown> = {}) =>
    createStopCommandRunner(deps)(
      { daemonTarget: { kind: "endpoint", host: "127.0.0.1:7777" }, ...extra } as never,
      new Command("stop"),
    );
  return { stop, shutdowns };
}

test("an agent cannot stop the daemon that runs it", async () => {
  vi.stubEnv("PASEO_DAEMON_SERVER_ID", "srv_target");
  const daemon = fakeDaemon();

  await expect(daemon.stop()).rejects.toMatchObject({ code: "OWN_DAEMON_SESSION" });
  expect(daemon.shutdowns).toEqual([]);
});

test("a session of another daemon, a person, and an operator override can stop it", async () => {
  const daemon = fakeDaemon();
  vi.stubEnv("PASEO_DAEMON_SERVER_ID", "srv_other");
  await daemon.stop();
  vi.stubEnv("PASEO_DAEMON_SERVER_ID", "");
  await daemon.stop();
  vi.stubEnv("PASEO_DAEMON_SERVER_ID", "srv_target");
  await daemon.stop({ overrideSessionGuard: true });

  expect(daemon.shutdowns).toHaveLength(3);
});
