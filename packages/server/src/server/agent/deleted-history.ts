import { setImmediate as yieldToLoop } from "node:timers/promises";
import { readdir, unlink } from "node:fs/promises";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { PARENT_AGENT_ID_LABEL } from "@getpaseo/protocol/agent-labels";
import type { DaemonDatabase, WriteSql } from "../database/index.js";
import type { ManagedAgent } from "./agent-manager.js";
import type { StoredAgentRecord } from "./agent-storage.js";
import type { WorkspaceRegistry } from "../workspace-registry.js";

export async function deletedPlacement(
  agent: ManagedAgent | StoredAgentRecord,
  workspaces: WorkspaceRegistry,
) {
  const workspaceId = agent.workspaceId ?? null;
  const workspace = workspaceId ? await workspaces.get(workspaceId) : null;
  return {
    id: agent.id,
    title: ("lifecycle" in agent ? agent.config.title : agent.title) ?? null,
    provider: agent.provider,
    providerSessionId: agent.persistence?.sessionId ?? agent.runtimeInfo?.sessionId ?? null,
    labels: agent.labels,
    cwd: agent.cwd,
    workspaceId,
    projectId: workspace?.projectId ?? null,
    createdAt:
      typeof agent.createdAt === "string" ? agent.createdAt : agent.createdAt.toISOString(),
    parentId: agent.labels[PARENT_AGENT_ID_LABEL] ?? null,
  };
}

export type DeletedPlacement = Awaited<ReturnType<typeof deletedPlacement>>;

// Both history replacement and cleanup delete scopes. Guard the cascade even when a
// caller bypasses the launch check. Provider children share the root agent_id.
export function installRetention(sql: WriteSql) {
  sql.exec(`
    CREATE TABLE retained_agents (agent_id TEXT PRIMARY KEY COLLATE NOCASE, placement TEXT NOT NULL, deleted_at TEXT NOT NULL);
    CREATE TABLE retained_images (name TEXT PRIMARY KEY);
    CREATE TRIGGER keep_retained_history BEFORE DELETE ON timeline_scopes
      WHEN EXISTS (SELECT 1 FROM retained_agents WHERE agent_id = OLD.agent_id)
      BEGIN SELECT RAISE(ABORT, 'Agent history is retained'); END;
    CREATE TRIGGER reserve_retained_id BEFORE INSERT ON timeline_scopes
      WHEN EXISTS (SELECT 1 FROM retained_agents WHERE agent_id = NEW.agent_id)
      BEGIN SELECT RAISE(ABORT, 'Agent id is retained'); END;
  `);
}

// Use the database's actual directory. Never follow a path supplied by a message.
async function imageFiles(database: DaemonDatabase) {
  const file = database.read(
    (sql) =>
      sql.get<{ file: string }>("SELECT file FROM pragma_database_list WHERE name = 'main'")?.file,
  );
  if (file === undefined) throw new Error("Missing history database");
  const names = new Set<string>();
  if (!file) return names;
  try {
    const entries = await readdir(path.join(path.dirname(file), "paseo-attachments"), {
      withFileTypes: true,
    });
    for (const entry of entries) if (entry.isFile()) names.add(entry.name);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
  return names;
}

// The manager has closed the provider and drained its writes. Its lifecycle
// lock prevents reopening, and the timeline queue serializes parent and child
// operations until save resolves. No writer can add a row between pages.
async function scanImages(database: DaemonDatabase, agentId: string) {
  const files = await imageFiles(database);
  const images = new Set<string>();
  if (!files.size) return images;
  const scopes = database.read((sql) =>
    sql.all<{ id: number }>("SELECT id FROM timeline_scopes WHERE agent_id = ?", agentId),
  );
  for (const { id } of scopes) {
    for (const chunks of [false, true]) {
      let start = -1,
        seq = -1,
        tail = "";
      const query = chunks
        ? "SELECT seq_start, seq, text_json AS content FROM timeline_text WHERE scope_id = ? AND (seq_start,seq) > (?,?) ORDER BY seq_start,seq LIMIT 1000"
        : "SELECT seq_start, row AS content FROM timeline_rows WHERE scope_id = ? AND seq_start > ? ORDER BY seq_start LIMIT 1000";
      let more = true;
      while (more) {
        more = database.read((sql) => {
          const deadline = performance.now() + 6;
          let count = 0;
          const rows = sql.iterate<{ seq_start: number; seq?: number; content: string }>(
            query,
            id,
            start,
            ...(chunks ? [seq] : []),
          );
          for (const row of rows) {
            if (row.seq_start !== start) tail = "";
            start = row.seq_start;
            seq = row.seq ?? -1;
            const text = chunks ? tail + JSON.parse(row.content) : row.content;
            for (const [match] of text.matchAll(
              /[0-9a-f]{64}\.(?:jpg|png|webp|gif|bmp|tiff|bin)/gi,
            )) {
              const name = match.toLowerCase();
              if (files.has(name)) images.add(name);
            }
            if (chunks) tail = text.slice(-69);
            if (++count === 1000 || performance.now() >= deadline) return true;
          }
          return false;
        });
        await yieldToLoop();
      }
    }
  }
  return images;
}

// An eviction must see the pins committed after any scan already in progress.
const scans = new Set<Promise<void>>();

export function deletedHistory(database: DaemonDatabase) {
  return {
    has(id: string) {
      return database.read(
        (sql) => !!sql.get("SELECT 1 FROM retained_agents WHERE agent_id = ?", id),
      );
    },
    async save(placement: DeletedPlacement) {
      let finish!: () => void;
      const done = new Promise<void>((resolve) => {
        finish = resolve;
      });
      scans.add(done);
      try {
        const images = await scanImages(database, placement.id);
        database.write((sql) => {
          sql.run(
            "INSERT INTO retained_agents VALUES (?, ?, ?) ON CONFLICT(agent_id) DO NOTHING",
            placement.id,
            JSON.stringify(placement),
            new Date().toISOString(),
          );
          if (!sql.get("SELECT 1 FROM retained_agents WHERE agent_id = ?", placement.id)) {
            throw new Error("Missing retention record");
          }
          for (const name of images) {
            if (evicting.has(name)) throw new Error("Image cleanup in progress");
            sql.run("INSERT INTO retained_images VALUES (?) ON CONFLICT(name) DO NOTHING", name);
            if (!sql.get("SELECT 1 FROM retained_images WHERE name = ?", name))
              throw new Error("Missing image retention record");
          }
        });
      } finally {
        scans.delete(done);
        finish();
      }
    },
  };
}

// Check cached candidates again at eviction. A concurrent delete must retry
// if cleanup has already started removing one of its images.
const evicting = new Set<string>();

export async function evictUnretainedImage(file: string) {
  while (scans.size) await Promise.all(scans);
  const name = path.basename(file);
  const db = new DatabaseSync(path.join(path.dirname(file), "..", "paseo.db"), { readOnly: true });
  try {
    if (db.prepare("SELECT 1 FROM retained_images WHERE name = ?").get(name)) return;
  } finally {
    db.close();
  }
  evicting.add(name);
  try {
    await unlink(file);
  } finally {
    evicting.delete(name);
  }
}
