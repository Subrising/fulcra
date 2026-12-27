import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { mkdirSync, writeFileSync } from "node:fs";
import { connect, createServer, type Socket } from "node:net";
import { createTempDirSync, removeTempDirSync } from "../test-utils/temp-dir.js";
import { join } from "node:path";
import { inflateRawSync } from "node:zlib";
import { DaemonClient, type WebSocketLike } from "@getpaseo/client/internal/daemon-client";
import { WebSocket } from "ws";
import { test, expect } from "vitest";
import { MockLoadTestAgentClient } from "../server/agent/providers/mock-load-test-agent.js";
import { parseStoredAgentRecord } from "../server/agent/agent-storage.js";
import { createTestPaseoDaemon } from "../server/test-utils/paseo-daemon.js";
import {
  createPersistedProjectRecord,
  createPersistedWorkspaceRecord,
} from "../server/workspace-registry.js";

const host = "127.0.0.1";
const workspaceId = "wks_question_probe";
function details(i: number) {
  return {
    title: `Review workspace permissions and reconnect handling for task ${i}`,
    labels: {
      "fulcra.project": "mobile",
      "fulcra.owner": "worker",
      "fulcra.task": String(i),
      "fulcra.branch": `fix/${i}`,
      "fulcra.host": "mini",
      "fulcra.phase": "verification",
    },
    metadata: {
      fulcra: {
        job: randomUUID(),
        source: "directory",
        attempt: 2,
        startedAt: new Date().toISOString(),
      },
    },
  };
}

function seed(root: string, cwd: string) {
  const home = join(root, ".paseo");
  const projects = join(home, "projects");
  const agents = join(home, "agents");
  mkdirSync(projects, { recursive: true });
  mkdirSync(agents);
  mkdirSync(cwd);
  const now = new Date().toISOString();
  const common = {
    projectId: "prj_question_probe",
    createdAt: now,
    updatedAt: now,
    displayName: "Probe",
  };
  const project = createPersistedProjectRecord({ ...common, rootPath: cwd, kind: "non_git" });
  const workspace = createPersistedWorkspaceRecord({
    ...common,
    workspaceId,
    cwd,
    kind: "directory",
  });
  writeFileSync(join(projects, "projects.json"), JSON.stringify([project]));
  writeFileSync(join(projects, "workspaces.json"), JSON.stringify([workspace]));
  // The daemon reads top-level JSON records on startup. Nothing can observe partial writes.
  for (let i = 30; i < 2030; i++) {
    const id = randomUUID();
    const record = parseStoredAgentRecord({
      ...details(i),
      id,
      workspaceId,
      cwd,
      provider: "mock",
      createdAt: now,
      updatedAt: now,
      lastStatus: "closed",
      config: null,
      persistence: null,
      archivedAt: now,
    });
    writeFileSync(join(agents, id + ".json"), JSON.stringify(record));
  }
}

async function proxy(port: number, bps: number, rtt: number) {
  const sockets = new Set<Socket>();
  const server = createServer((front) => {
    const back = connect(port, host);
    function pipe(from: Socket, to: Socket) {
      sockets.add(from);
      from.on("error", () => to.destroy());
      from.on("close", () => {
        sockets.delete(from);
        to.destroy();
      });
      let available = 0;
      from.on("data", (data: Buffer) => {
        const now = performance.now();
        available = Math.max(available, now) + (8000 * data.length) / bps;
        setTimeout(
          () => {
            if (!to.destroyed) to.write(data);
          },
          available - now + rtt / 2,
        ).unref();
      });
    }
    pipe(front, back);
    pipe(back, front);
  });
  server.listen(0, host);
  await once(server, "listening");
  const addr = server.address();
  if (!addr || typeof addr === "string") throw new Error("No proxy address");
  return {
    port: addr.port,
    close: () => {
      for (const socket of sockets) socket.destroy();
      server.close();
    },
  };
}

function measuredClient(port: number) {
  const sizes = new Map<string, number>();
  const client = new DaemonClient({
    url: `ws://${host}:${port}/ws`,
    clientId: randomUUID(),
    webSocketFactory(url, options) {
      const ws = new WebSocket(url, options?.protocols, {
        headers: options?.headers,
        perMessageDeflate: false,
      });
      let chunks: Buffer[] = [];
      let bytes = 0;
      // Count only the matching reply, including unmasked server frame headers and chunk framing.
      ws.on("message", (raw, binary) => {
        const single = Array.isArray(raw) ? Buffer.concat(raw) : raw;
        const data = Buffer.isBuffer(single) ? single : Buffer.from(single);
        if (binary && (data[0] !== 0x31 || data[2] !== 0)) return;
        const flags = binary ? data[3] : 3;
        if (flags & 1) {
          chunks = [];
          bytes = 0;
        }
        const extended = data.length <= 65535 ? 4 : 10;
        bytes += data.length + (data.length < 126 ? 2 : extended);
        chunks.push(binary ? data.subarray(4) : data);
        if (!(flags & 2)) return;
        const body = Buffer.concat(chunks);
        const text = (flags & 4 ? inflateRawSync(body) : body).toString();
        if (!text.includes("fetch_agents_response")) return;
        const envelope = JSON.parse(text);
        const message = envelope.message ?? envelope;
        if (message.type === "fetch_agents_response") sizes.set(message.payload.requestId, bytes);
      });
      return ws as unknown as WebSocketLike;
    },
  });
  return { client, sizes };
}

async function measure(port: number, bps: number, rtt: number, cwd: string) {
  const link = bps ? await proxy(port, bps, rtt) : null;
  const { client, sizes } = measuredClient(link?.port ?? port);
  try {
    await client.connect();
    let sync: { generation?: string; afterSeq?: number } = {};
    for (const mode of ["snapshot", "changes"]) {
      const start = performance.now();
      const result = await client.fetchAgents({
        scope: "active",
        sort: [{ key: "updated_at", direction: "desc" }],
        page: { limit: 200 },
        includeBackground: true,
        sync,
        timeout: 60000,
      });
      const ms = performance.now() - start;
      const bytes = sizes.get(result.requestId);
      const archived = result.entries.filter((e) => e.agent.archivedAt).length;
      console.log(
        "PROBE Q " +
          JSON.stringify({
            bps,
            rtt,
            mode,
            bytes,
            ms,
            archived,
            entries: result.entries.length,
            cwdLength: cwd.length,
          }),
      );
      expect(bytes).toBeGreaterThan(0);
      expect(bytes).toBeLessThanOrEqual(500000);
      expect(archived).toBe(0);
      expect(result.sync?.mode).toBe(mode);
      if (mode === "snapshot") {
        expect(result.entries).toHaveLength(30);
        expect(result.entries.filter((e) => e.agent.pendingPermissions?.length)).toHaveLength(1);
      }
      sync = { generation: result.sync!.generation, afterSeq: result.sync!.headSeq };
    }
  } finally {
    await client.close();
    link?.close();
  }
}

test("measure active directory restart and reconnect", async () => {
  const root = createTempDirSync("q-");
  const cwd = join(root, "workspace".padEnd(59 - root.length, "a"));
  try {
    seed(root, cwd);
    const daemon = await createTestPaseoDaemon({
      paseoHomeRoot: root,
      isDev: true,
      mcpEnabled: false,
      agentClients: { mock: new MockLoadTestAgentClient() },
    });
    const setup = measuredClient(daemon.port).client;
    try {
      await setup.connect();
      expect(
        (await daemon.daemon.agentStorage.listAll()).filter((record) => record.archivedAt),
      ).toHaveLength(2000);
      for (let i = 0; i < 30; i++) {
        const agent = await setup.createAgent({
          ...details(i),
          provider: "mock",
          cwd,
          workspaceId,
          modeId: "load-test",
          model: "e2e-fast-stream",
          initialPrompt: i === 29 ? "Emit a synthetic permission with long options." : undefined,
        });
        if (i === 29)
          expect((await setup.waitForFinish(agent.id, 30000)).status).toBe("permission");
      }
      for (const [bps, rtt] of [
        [0, 0],
        [1000000, 300],
        [256000, 600],
      ]) {
        await measure(daemon.port, bps, rtt, cwd);
      }
    } finally {
      await setup.close();
      await daemon.close();
    }
  } finally {
    removeTempDirSync(root);
  }
}, 180000);
