<<<<<<< HEAD
import {
  confirmProtectedArchive,
  confirmProtectedRestore,
} from "@/utils/confirm-protected-archive";
import { seedSessionHosts } from "@/test/seed-session";
import type { DaemonClient } from "@getpaseo/client/internal/daemon-client";
import { QueryClient } from "@tanstack/react-query";
=======
>>>>>>> refs/remotes/upstream/tags/v0.22.0
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { getHostRuntimeStore } from "@/runtime/host-runtime";
import { useSessionStore } from "@/stores/session-store";
import { seedSessionHosts } from "@/test/seed-session";
import { isAgentArchiving, selectPendingArchiveAgentIds, toArchiveKey } from "./use-archive-agent";

describe("useArchiveAgent", () => {
  afterEach(() => seedSessionHosts([]));
  beforeEach(() => {
    useSessionStore.setState((state) => ({ ...state, sessions: {} }));
    seedSessionHosts(["server-a"]);
  });

  it("tracks pending archive state through HostRuntimeStore", () => {
    const runtime = getHostRuntimeStore();

    expect(
      isAgentArchiving({
        serverId: "server-a",
        agentId: "agent-1",
      }),
    ).toBe(false);

    runtime.setAgentArchiveDesired("server-a", "agent-1", "archived");

    expect(
      isAgentArchiving({
        serverId: "server-a",
        agentId: "agent-1",
      }),
    ).toBe(true);
    expect(
      isAgentArchiving({
        serverId: "server-a",
        agentId: "agent-2",
      }),
    ).toBe(false);

    runtime.setAgentArchiveDesired("server-a", "agent-1", "active", { immediate: true });

    expect(
      isAgentArchiving({
        serverId: "server-a",
        agentId: "agent-1",
      }),
    ).toBe(false);
  });

  it("selects pending archive ids for a single server", () => {
    const pendingIds = selectPendingArchiveAgentIds(
      new Set(["server-a:agent-1", "server-a:agent-2", "server-b:agent-3"]),
      "server-a",
    );

    expect(Array.from(pendingIds)).toEqual(["agent-1", "agent-2"]);
  });

  it("formats archive keys cleanly and ignores empty segments", () => {
    expect(toArchiveKey({ serverId: "srv", agentId: "a1" })).toBe("srv:a1");
    expect(toArchiveKey({ serverId: " ", agentId: "a1" })).toBe("");
    expect(toArchiveKey({ serverId: "srv", agentId: "" })).toBe("");
  });
});

for (const accept of [true, false]) {
  it(`requires protected archive confirmation and handles acceptance ${accept}`, async () => {
    const client = {
      fetchAgent: async () => ({
        agent: {
          archiveSafety: {
            confirmationRequired: true,
            reasons: ["This session owns open ledger items."],
          },
        },
      }),
    };
    const prompts: unknown[] = [];
    const operation = confirmProtectedArchive(
      { client: client as never, agentId: "fixture", supported: true },
      async (input) => {
        prompts.push(input);
        return accept;
      },
    );
    if (accept) await expect(operation).resolves.toBe(true);
    else await expect(operation).rejects.toThrow("Archive cancelled");
    expect(prompts).toHaveLength(1);
  });
}

for (const accept of [true, false]) {
  it(`FU-168 requires protected restore confirmation and handles acceptance ${accept}`, async () => {
    const client = {
      fetchAgent: async () => ({
        agent: {
          archiveSafety: {
            confirmationRequired: true,
            reasons: ["This session is a lead or owner."],
          },
        },
      }),
    } as unknown as Parameters<typeof confirmProtectedRestore>[0]["client"];
    const requests: unknown[] = [];
    const result = confirmProtectedRestore(
      { client, agentId: "fixture-lead", supported: true },
      async (request) => {
        requests.push(request);
        return accept;
      },
    );
    if (accept) expect(await result).toBe(true);
    else await expect(result).rejects.toThrow("Restore cancelled.");
    expect(requests).toEqual([
      expect.objectContaining({
        title: "Restore this protected session?",
        confirmLabel: "Restore",
        destructive: false,
      }),
    ]);
  });
}

it("FU-168 restores an ordinary worker without protected confirmation", async () => {
  const client = {
    fetchAgent: async () => ({ agent: { archiveSafety: { confirmationRequired: false } } }),
  } as unknown as Parameters<typeof confirmProtectedRestore>[0]["client"];
  let confirmations = 0;
  expect(
    await confirmProtectedRestore(
      { client, agentId: "fixture-worker", supported: true },
      async () => {
        confirmations++;
        return true;
      },
    ),
  ).toBe(false);
  expect(confirmations).toBe(0);
});
