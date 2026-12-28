import { unlink } from "node:fs/promises";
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

export function deletedHistory(database: DaemonDatabase) {
  return {
    has(id: string) {
      return database.read(
        (sql) => !!sql.get("SELECT 1 FROM retained_agents WHERE agent_id = ?", id),
      );
    },
    save(placement: DeletedPlacement) {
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
        // Only provider images are subject to eviction. Never follow a path from
        // a message. Index content names, including names split across chunks.
        const images = new Set<string>();
        function collect(text: string) {
          for (const [name] of text.matchAll(/[0-9a-f]{64}\.(?:jpg|png|webp|gif|bmp|tiff|bin)/gi))
            images.add(name.toLowerCase());
        }
        for (const { id } of sql.all<{ id: number }>(
          "SELECT id FROM timeline_scopes WHERE agent_id = ?",
          placement.id,
        )) {
          for (const { row } of sql.iterate<{ row: string }>(
            "SELECT row FROM timeline_rows WHERE scope_id = ?",
            id,
          ))
            collect(row);
          let tail = "";
          for (const { text_json } of sql.iterate<{ text_json: string }>(
            "SELECT text_json FROM timeline_text WHERE scope_id = ? ORDER BY seq_start, seq",
            id,
          )) {
            const text = tail + JSON.parse(text_json);
            collect(text);
            tail = text.slice(-69);
          }
        }
        for (const name of images) {
          if (evicting.has(name)) throw new Error("Image cleanup in progress");
          sql.run("INSERT INTO retained_images VALUES (?) ON CONFLICT(name) DO NOTHING", name);
          if (!sql.get("SELECT 1 FROM retained_images WHERE name = ?", name))
            throw new Error("Missing image retention record");
        }
      });
    },
  };
}

// Check cached candidates again at eviction. A concurrent delete must retry
// if cleanup has already started removing one of its images.
const evicting = new Set<string>();

export async function evictUnretainedImage(file: string) {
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
