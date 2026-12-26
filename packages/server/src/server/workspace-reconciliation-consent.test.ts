import { chmod, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { expect, test } from "vitest";
import { isPlatform } from "../test-utils/platform.js";
import { createTempDir } from "../test-utils/temp-dir.js";
import { createTestLogger } from "../test-utils/test-logger.js";
import { createDirectoryInspector } from "./directory-access.js";
import {
  createPersistedProjectRecord,
  FileBackedProjectRegistry,
  FileBackedWorkspaceRegistry,
} from "./workspace-registry.js";
import { WorkspaceReconciliationService } from "./workspace-reconciliation-service.js";

test.skipIf(isPlatform("win32"))(
  "a folder whose check never answers is not watched on the daemon thread",
  async () => {
    const root = await createTempDir("consent-watch-");
    const logger = createTestLogger();
    const projects = new FileBackedProjectRegistry(path.join(root, "projects.json"), logger);
    const workspaces = new FileBackedWorkspaceRegistry(path.join(root, "workspaces.json"), logger);
    await projects.initialize();
    await workspaces.initialize();
    const folder = path.join(root, "waits-for-consent");
    await mkdir(folder);
    const now = new Date().toISOString();
    await projects.upsert(
      createPersistedProjectRecord({
        projectId: folder,
        rootPath: folder,
        kind: "non_git",
        displayName: "waits",
        createdAt: now,
        updatedAt: now,
      }),
    );
    // A runtime that hangs, like a check child held by a pending consent prompt.
    const hanging = path.join(root, "hanging-runtime");
    await writeFile(hanging, "#!/bin/sh\nexec sleep 30\n");
    await chmod(hanging, 0o755);
    const watched: string[] = [];
    const service = new WorkspaceReconciliationService({
      projectRegistry: projects,
      workspaceRegistry: workspaces,
      logger,
      inspectDirectories: createDirectoryInspector({
        platform: "darwin",
        execPath: hanging,
        timeoutMs: 300,
      }),
      watchProjectRoot: (rootPath) => {
        watched.push(rootPath);
        return { close: () => undefined };
      },
    });

    await service.start();
    service.dispose();

    expect(watched).toEqual([]);
  },
);
