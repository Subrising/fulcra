<<<<<<< HEAD
import type { TrustedOperationHandle } from "./plugins/trusted.js";
import { deferredCommandPayload as commandPayload } from "./agent/trusted-operation.js";
import { AdmissionDeniedError } from "./plugins/trusted.js";
import { resolve } from "node:path";

=======
>>>>>>> refs/remotes/upstream/tags/v0.22.2
import type { Logger } from "pino";

import type { ForgeService } from "../services/forge-service.js";
import type { TerminalManager } from "../terminal/terminal-manager.js";
import { createRealpathAwarePathMatcher } from "../utils/path.js";
import { readWorktreeHeadReference } from "../utils/worktree.js";
import type { AgentManager } from "./agent/agent-manager.js";
import type { AgentStorage, StoredAgentRecord } from "./agent/agent-storage.js";
import type { ProjectConfigStore } from "../utils/paseo-config-file.js";
import type { PluginLifecycle } from "./plugins/lifecycle/index.js";
import type { PluginWorktreeManagerRuntime } from "./plugins/runtime.js";
import type { WorkspaceArchiveOperations } from "./workspace-archive-operations.js";
import {
  createWorkspaceArchive,
  resolveWorkspaceBackingDirectoryPath,
  type ArchivedWorkspaceResult,
  type BlockedWorkspaceArchiveResult,
  type WorkspaceArchiveRequest,
  type WorkspaceArchiveRunResult,
} from "./workspace-archive/index.js";
import type { WorkspaceGitService } from "./workspace-git-service.js";
import type {
  PersistedWorkspaceRecord,
  WorkspaceArchiveContext,
  WorkspaceRegistry,
} from "./workspace-registry.js";
<<<<<<< HEAD
import { createRealpathAwarePathMatcher, isRealpathInsideRoot } from "../utils/path.js";
import { keepWorktree } from "../utils/cleanup-guard.js";
import { runWithGitCommandPriority } from "../utils/run-git-command.js";
import { WorkspaceAutomationBlockedError } from "./workspace-automation-gate.js";
=======
>>>>>>> refs/remotes/upstream/tags/v0.22.2

export type ActiveWorkspaceRef = Pick<
  PersistedWorkspaceRecord,
  "workspaceId" | "cwd" | "kind" | "worktreeRoot" | "isPaseoOwnedWorktree" | "mainRepoRoot"
> & {
  isPaseoOwnedDirectory?: boolean;
  worktreeManagerPluginId?: string | null;
  untrustedSource?: PersistedWorkspaceRecord["untrustedSource"];
};

export interface ArchiveDependencies {
  paseoHome?: string;
  // Base directory that may hold worktrees across repositories.
  paseoWorktreesBaseRoot?: string;
  worktreeManagers?: Pick<PluginWorktreeManagerRuntime, "removeWorktree">;
  workspaceArchiveOperations?: Pick<WorkspaceArchiveOperations, "withCheckout"> &
    Partial<Pick<WorkspaceArchiveOperations, "withBacking" | "waitForPendingRecovery" | "archive">>;
  github: ForgeService;
<<<<<<< HEAD
  workspaceGitService: Pick<WorkspaceGitService, "getSnapshot" | "invalidateWorktrees">;
  agentManager: Pick<
    AgentManager,
    | "listAgents"
    | "getAgent"
    | "archiveAgent"
    | "archiveSnapshot"
    | "trustedPlugins"
    | "preflightArchiveDescendants"
  >;
  agentStorage: Pick<AgentStorage, "listByWorkspace" | "list">;
=======
  workspaceGitService: Pick<WorkspaceGitService, "invalidateWorktrees" | "scheduleRefreshForCwd">;
  projectConfigStore: Pick<ProjectConfigStore, "read">;
  agentManager: Pick<AgentManager, "listAgents" | "getAgent" | "archiveAgent" | "archiveSnapshot">;
  agentStorage: Pick<AgentStorage, "listByWorkspace">;
>>>>>>> refs/remotes/upstream/tags/v0.22.2
  // Resolves the worktree at a path to its workspaceId for archive-by-path. The
  // path uniquely identifies a worktree workspace; this is a directory lookup for
  // the archive target, not status/ownership.
  findWorkspaceIdForCwd: (cwd: string) => Promise<string | null>;
  getWorkspace?: (workspaceId: string) => Promise<PersistedWorkspaceRecord | null>;
  // Active (non-archived) workspaces, used to decide whether the workspace being
  // archived is the last reference to its backing directory, and to break a
  // same-cwd tie in favor of the worktree-kind record when archiving by path.
  listActiveWorkspaces: () => Promise<ActiveWorkspaceRef[]>;
  archiveWorkspaceRecord: (workspaceId: string, archivedAt: string) => Promise<void>;
  emitWorkspaceUpdatesForWorkspaceIds: (workspaceIds: Iterable<string>) => Promise<void>;
  markWorkspaceArchiving: (workspaceIds: Iterable<string>, archivingAt: string) => void;
  clearWorkspaceArchiving: (workspaceIds: Iterable<string>) => void;
  killTerminalsForWorkspace: (workspaceId: string) => Promise<void>;
  stopWorkspaceSetup?: (workspaceId: string) => Promise<void>;
  assertWorkspaceAutomationAllowed: (workspaceId: string) => Promise<void>;
  isCheckoutUntrusted: (checkoutPath: string) => Promise<boolean>;
  sessionLogger?: Logger;
  /** Plugins' lifecycle, for `command.run.before` on teardown commands. */
  lifecycle: Pick<PluginLifecycle, "before"> | null;
}

export interface KillTerminalsForWorkspaceDependencies {
  detachTerminalStream?: (terminalId: string, options: { emitExit: boolean }) => void;
  sessionLogger: Logger;
  terminalManager: TerminalManager | null;
}

export type ArchiveScope =
  | { kind: "workspace"; workspaceId: string }
  | { kind: "worktree"; targetPath: string };

export type { ArchivedWorkspaceResult, BlockedWorkspaceArchiveResult };
export type ArchiveResult = WorkspaceArchiveRunResult;
export type ArchiveByScopeRequest = WorkspaceArchiveRequest;

// Cancellation carries the operation stamp even before the workspace record is archived.
export class WorkspaceArchiveCanceledError extends Error {
  constructor(public readonly archivedAt: string) {
    super("Workspace archive was canceled");
    this.name = "WorkspaceArchiveCanceledError";
  }
}

export async function requireActiveWorkspaceForArchive(
  dependencies: Pick<ArchiveDependencies, "listActiveWorkspaces">,
  workspaceId: string,
): Promise<ActiveWorkspaceRef> {
  const workspace = (await dependencies.listActiveWorkspaces()).find(
    (candidate) => candidate.workspaceId === workspaceId,
  );
  if (!workspace) {
    throw new Error(`Workspace not found: ${workspaceId}`);
  }
  return workspace;
}

export async function resolveWorkspaceIdAtPath(
  dependencies: Pick<ArchiveDependencies, "findWorkspaceIdForCwd" | "listActiveWorkspaces">,
  targetPath: string,
): Promise<string | null> {
  const matchesTarget = createRealpathAwarePathMatcher(targetPath);
  const activeWorkspaces = await dependencies.listActiveWorkspaces();
  const exactMatches = activeWorkspaces.filter((workspace) => matchesTarget(workspace.cwd));
  const worktreeMatch = exactMatches.find((workspace) => workspace.kind === "worktree");
  if (worktreeMatch) {
    return worktreeMatch.workspaceId;
  }
  return dependencies.findWorkspaceIdForCwd(targetPath);
}

export async function resolveWorkspaceBackingPath(
  workspace: ActiveWorkspaceRef,
  dependencies: Pick<ArchiveDependencies, "paseoHome" | "paseoWorktreesBaseRoot">,
): Promise<string> {
  return resolveWorkspaceBackingDirectoryPath(workspace, dependencies);
}

// Resolves the in-scope record set, runs safety checks before mutating anything,
// tears each down (agents + terminals + record), then disposes the backing iff
// it is Paseo-owned AND no active workspace still references it.
export async function archiveByScope(
  dependencies: ArchiveDependencies,
  request: ArchiveByScopeRequest,
): Promise<ArchiveResult> {
<<<<<<< HEAD
  return runWithGitCommandPriority("high", () => archiveByScopeWithPriority(dependencies, request));
}

async function admitWorkspaceArchives(
  dependencies: ArchiveWorkspaceContentsDependencies,
  workspaceIds: string[],
  operations = new Map<string, TrustedOperationHandle | undefined>(),
): Promise<Map<string, TrustedOperationHandle | undefined>> {
  for (const workspaceId of workspaceIds) {
    const records = await dependencies.agentStorage.listByWorkspace(workspaceId);
    const agents = new Map(
      records.filter((record) => !record.archivedAt).map((record) => [record.id, record]),
    );
    for (const agent of dependencies.agentManager.listAgents()) {
      if (agent.workspaceId === workspaceId) {
        dependencies.agentManager.trustedPlugins.input(
          agent,
          "archive",
          undefined,
          () =>
            operations.set(agent.id, dependencies.agentManager.trustedPlugins.captureOperation()),
          commandPayload("archive"),
          operations.get(agent.id),
        );
        agents.delete(agent.id);
      }
    }
    for (const record of agents.values()) {
      dependencies.agentManager.trustedPlugins.input(
        record,
        "archive",
        undefined,
        () =>
          operations.set(record.id, dependencies.agentManager.trustedPlugins.captureOperation()),
        commandPayload("archive"),
        operations.get(record.id),
      );
    }
  }
  // Complete every descendant preflight before callers cancel/archive any sibling.
  for (const agentId of operations.keys()) {
    await dependencies.agentManager.preflightArchiveDescendants(agentId);
  }
  return operations;
}

async function archiveByScopeWithPriority(
  dependencies: ArchiveDependencies,
  request: ArchiveByScopeRequest,
): Promise<ArchiveResult> {
  const target = await resolveArchiveTarget(dependencies, request.scope);
  const targetWorkspaceIds = target.workspaceIds;

  const operations = await admitWorkspaceArchives(dependencies, targetWorkspaceIds);
  await stopWorkspaceSetups(dependencies, target.setupWorkspaceIds, request.requestId);

  if (targetWorkspaceIds.length > 0) {
    dependencies.markWorkspaceArchiving(targetWorkspaceIds, new Date().toISOString());
  }

  let removedDirectory = false;
  let directoryLeftBehind: ArchiveResult["directoryLeftBehind"];

  try {
    if (targetWorkspaceIds.length > 0) {
      await dependencies.emitWorkspaceUpdatesForWorkspaceIds(targetWorkspaceIds);
    }

    const { archivedAgents, archivedWorkspaceIds } = await archiveTargetRecords(
      dependencies,
      targetWorkspaceIds,
      request.requestId,
      operations,
    );

    if (target.backing?.mainRepoRoot) {
      try {
        await dependencies.workspaceGitService.getSnapshot(target.backing.mainRepoRoot, {
          force: true,
          reason: "archive-worktree",
        });
      } catch (error) {
        dependencies.sessionLogger?.warn(
          { err: error, cwd: target.backing.mainRepoRoot, requestId: request.requestId },
          "Failed to force-refresh workspace git snapshot after archiving",
        );
      }
    }

    if (target.backing !== null) {
      const removal = await maybeRemoveDirectory(
        dependencies,
        request,
        target,
        archivedWorkspaceIds,
      );
      removedDirectory = removal.removedDirectory;
      directoryLeftBehind = removal.directoryLeftBehind;
    }

    return {
      archivedAgentIds: Array.from(archivedAgents),
      archivedWorkspaceIds,
      removedDirectory,
      ...(directoryLeftBehind ? { directoryLeftBehind } : {}),
    };
  } finally {
    if (targetWorkspaceIds.length > 0) {
      dependencies.clearWorkspaceArchiving(targetWorkspaceIds);
      await dependencies.emitWorkspaceUpdatesForWorkspaceIds(targetWorkspaceIds);
    }
  }
}

async function resolveArchiveTarget(
  dependencies: ArchiveDependencies,
  scope: ArchiveScope,
): Promise<ArchiveTarget> {
  const activeWorkspaces = await dependencies.listActiveWorkspaces();

  if (scope.kind === "workspace") {
    const workspaceId = scope.workspaceId;
    const record =
      (await dependencies.getWorkspace?.(workspaceId)) ??
      activeWorkspaces.find((workspace) => workspace.workspaceId === workspaceId);
    if (!record) {
      dependencies.sessionLogger?.warn(
        { workspaceId },
        "Workspace not found for archive-by-scope; skipping",
      );
      return { backing: null, teardownTargets: [], setupWorkspaceIds: [], workspaceIds: [] };
    }
    const isArchived = "archivedAt" in record && Boolean(record.archivedAt);
    return {
      backing: await resolveWorkspaceBackingDirectory(record, dependencies),
      teardownTargets: isArchived ? [] : [{ workspaceId, cwd: record.cwd }],
      setupWorkspaceIds: [workspaceId],
      workspaceIds: isArchived ? [] : [workspaceId],
    };
  }

  const backing = await resolveBackingDirectory(scope.targetPath, dependencies);
  const matchesBackingDirectory = createRealpathAwarePathMatcher(backing.path);
  const targetWorkspaces = (
    await Promise.all(
      activeWorkspaces.map(async (workspace) => {
        const backingDirectory = await resolveWorkspaceBackingDirectory(workspace, dependencies);
        return matchesBackingDirectory(backingDirectory.path) ? workspace : null;
      }),
    )
  ).filter((workspace): workspace is ActiveWorkspaceRef => workspace !== null);
  const recordedId = await dependencies.findWorkspaceIdForCwd(backing.path);
  const recorded = recordedId ? await dependencies.getWorkspace?.(recordedId) : null;
  const record =
    targetWorkspaces.find((workspace) => workspace.kind === "worktree") ??
    (recorded && matchesBackingDirectory(recorded.worktreeRoot ?? recorded.cwd)
      ? recorded
      : null) ??
    targetWorkspaces[0];
  return {
    backing: record ? await resolveWorkspaceBackingDirectory(record, dependencies) : backing,
    teardownTargets:
      targetWorkspaces.length > 0
        ? targetWorkspaces.map((workspace) => ({
            workspaceId: workspace.workspaceId,
            cwd: workspace.cwd,
          }))
        : [{ workspaceId: null, cwd: scope.targetPath }],
    setupWorkspaceIds: targetWorkspaces.map((workspace) => workspace.workspaceId),
    workspaceIds: targetWorkspaces.map((workspace) => workspace.workspaceId),
  };
}

async function stopWorkspaceSetups(
  dependencies: ArchiveDependencies,
  workspaceIds: string[],
  requestId: string,
): Promise<void> {
  if (!dependencies.stopWorkspaceSetup) {
    return;
  }
  const results = await Promise.allSettled(
    workspaceIds.map((workspaceId) => dependencies.stopWorkspaceSetup!(workspaceId)),
  );
  for (const [index, result] of results.entries()) {
    if (result?.status === "rejected") {
      dependencies.sessionLogger?.warn(
        { err: result.reason, workspaceId: workspaceIds[index], requestId },
        "Failed to stop workspace setup during archive; continuing",
      );
    }
  }
}

async function resolveWorkspaceBackingDirectory(
  workspace: ActiveWorkspaceRef,
  dependencies: Pick<ArchiveDependencies, "paseoHome" | "paseoWorktreesBaseRoot">,
): Promise<BackingDirectory> {
  if (workspace.isPaseoOwnedWorktree === false) {
    return {
      path: resolve(workspace.worktreeRoot ?? workspace.cwd),
      isPaseoOwnedWorktree: false,
      expectsPaseoOwnership: false,
      registryProven: false,
      mainRepoRoot: workspace.mainRepoRoot ?? null,
      paseoWorktreesRoot: null,
    };
  }
  if (workspace.isPaseoOwnedWorktree && workspace.worktreeRoot && workspace.mainRepoRoot) {
    return {
      path: resolve(workspace.worktreeRoot),
      isPaseoOwnedWorktree: true,
      expectsPaseoOwnership: true,
      registryProven: true,
      mainRepoRoot: workspace.mainRepoRoot,
      paseoWorktreesRoot: null,
    };
  }
  if (workspace.kind !== "worktree") {
    return {
      path: resolve(workspace.cwd),
      isPaseoOwnedWorktree: false,
      expectsPaseoOwnership: false,
      registryProven: false,
      mainRepoRoot: workspace.mainRepoRoot ?? null,
      paseoWorktreesRoot: null,
    };
  }

  // COMPAT(archiveMissingWorkspacePlacement): worktree records created before v0.1.110
  // lack durable backing ownership; remove filesystem discovery after 2027-01-17.
  const backing = await resolveBackingDirectory(
    workspace.worktreeRoot ?? workspace.cwd,
    dependencies,
  );
  return { ...backing, mainRepoRoot: workspace.mainRepoRoot ?? backing.mainRepoRoot };
}

async function resolveBackingDirectory(
  cwd: string,
  dependencies: Pick<ArchiveDependencies, "paseoHome" | "paseoWorktreesBaseRoot">,
): Promise<BackingDirectory> {
  const options = {
    paseoHome: dependencies.paseoHome,
    worktreesRoot: dependencies.paseoWorktreesBaseRoot,
  };
  const ownership = await isPaseoOwnedWorktreeCwd(cwd, options);
  return {
    path: resolve(ownership.allowed && ownership.worktreePath ? ownership.worktreePath : cwd),
    isPaseoOwnedWorktree: ownership.allowed,
    expectsPaseoOwnership: true,
    registryProven: false,
    mainRepoRoot: ownership.repoRoot ?? null,
    paseoWorktreesRoot: ownership.worktreeRoot ?? null,
  };
}

async function archiveTargetRecords(
  dependencies: ArchiveDependencies,
  targetWorkspaceIds: string[],
  requestId: string,
  operations: Map<string, TrustedOperationHandle | undefined>,
): Promise<{ archivedAgents: Set<string>; archivedWorkspaceIds: string[] }> {
  const archivedAgents = new Set<string>();
  const archivedWorkspaceIds: string[] = [];

  const results = await Promise.allSettled(
    targetWorkspaceIds.map(async (workspaceId) => {
      const agents = await archiveWorkspaceContents(dependencies, workspaceId, operations);
      await dependencies.archiveWorkspaceRecord(workspaceId);
      return { workspaceId, agents };
    }),
  );

  for (const result of results) {
    if (result.status === "fulfilled") {
      archivedWorkspaceIds.push(result.value.workspaceId);
      for (const agentId of result.value.agents) {
        archivedAgents.add(agentId);
      }
    } else {
      if (result.reason instanceof AdmissionDeniedError) throw result.reason;
      dependencies.sessionLogger?.warn(
        { err: result.reason, requestId },
        "archiveByScope workspace teardown failed; continuing",
      );
    }
  }

  return { archivedAgents, archivedWorkspaceIds };
}

async function maybeRemoveDirectory(
  dependencies: ArchiveDependencies,
  request: Pick<ArchiveByScopeRequest, "requestId">,
  target: ArchiveTarget,
  archivedWorkspaceIds: string[],
): Promise<{
  removedDirectory: boolean;
  directoryLeftBehind?: { path: string; reason: string };
}> {
  const backing = target.backing;
  if (!backing?.isPaseoOwnedWorktree) {
    // Missing ownership proof for a worktree-backed directory: the record
    // still archives, but the directory is left in place and surfaced.
    // Never delete an unproven directory.
    if (backing?.expectsPaseoOwnership) {
      const reason =
        "no ownership proof (not under the Paseo worktrees root, no paseo/worktree.json marker, no registry record)";
      dependencies.sessionLogger?.warn(
        { targetPath: backing.path, requestId: request.requestId },
        `Worktree directory left in place during archive: ${reason}`,
      );
      return {
        removedDirectory: false,
        directoryLeftBehind: { path: backing.path, reason },
      };
    }
    return { removedDirectory: false };
  }

  // FU-679: an agent or hold that keeps the tree also skips its teardown.
  const agentRefusal = await findAgentRefusal(dependencies, backing.path, archivedWorkspaceIds);
  if (agentRefusal !== null) {
    keepWorktree(backing.path, `${agentRefusal} Teardown skipped.`);
    return { removedDirectory: false };
  }

  const archivedWorkspaceIdSet = new Set(archivedWorkspaceIds);
  const teardownTargets = target.teardownTargets.filter(
    (teardownTarget) =>
      teardownTarget.workspaceId === null || archivedWorkspaceIdSet.has(teardownTarget.workspaceId),
  );

  try {
    const allowedTeardownTargets = await filterAllowedTeardownTargets(
      dependencies,
      teardownTargets,
    );
    for (const teardownTarget of uniqueTeardownTargets(allowedTeardownTargets)) {
      await runWorktreeTeardownCommands({
        worktreePath: backing.path,
        teardownCwd: teardownTarget.cwd,
        repoRootPath: backing.mainRepoRoot ?? undefined,
      });
    }
  } catch (error) {
    if (error instanceof WorktreeTeardownError) {
      dependencies.sessionLogger?.warn(
        { err: error, targetPath: backing.path, requestId: request.requestId },
        "Worktree teardown failed during archive; workspace already archived",
      );
      return { removedDirectory: false };
    }
    throw error;
  }

  const remainingActive = await dependencies.listActiveWorkspaces();
  if (
    !(await isDirectoryUnreferenced(
      remainingActive,
      backing.path,
      new Set(archivedWorkspaceIds),
      dependencies,
    ))
  ) {
    return { removedDirectory: false };
  }

  try {
    const removed = await deletePaseoWorktree({
      agentProof: () => worktreeRemovalProof(dependencies, backing.path, archivedWorkspaceIds),
      cwd: backing.mainRepoRoot,
      worktreePath: backing.path,
      teardownCwds: [],
      worktreesRoot: backing.paseoWorktreesRoot ?? undefined,
      paseoHome: dependencies.paseoHome,
      worktreesBaseRoot: dependencies.paseoWorktreesBaseRoot,
      registryProven: backing.registryProven,
    });
    if (removed) {
      dependencies.workspaceGitService.invalidateWorktrees();
      dependencies.github.invalidate({ cwd: backing.path });
    }
    return { removedDirectory: removed };
  } catch (error) {
    dependencies.sessionLogger?.warn(
      { err: error, targetPath: backing.path, requestId: request.requestId },
      "Worktree disk removal failed during archive; workspace already archived",
    );
    return { removedDirectory: false };
  }
}

// FU-679 check 1: every agent bound to the workspace is archived, and no agent is held
// (fulcra.hold). Returns the reason to keep the worktree, or null.
// FU-679: the proof that the removal runs before and again inside its per-path lock. A workspace
// opened on the tree after the first check, or a new agent, keeps it.
export async function worktreeRemovalProof(
  dependencies: Pick<
    ArchiveDependencies,
    | "agentManager"
    | "agentStorage"
    | "listActiveWorkspaces"
    | "paseoHome"
    | "paseoWorktreesBaseRoot"
  >,
  worktreePath: string,
  archivedWorkspaceIds: string[],
): Promise<string | null> {
  const active = await dependencies.listActiveWorkspaces();
  // A workspace restored after the first check is active again.
  const restored = active.find((workspace) => archivedWorkspaceIds.includes(workspace.workspaceId));
  if (restored) return `Workspace ${restored.workspaceId} is no longer archived.`;
  if (
    !(await isDirectoryUnreferenced(
      active,
      worktreePath,
      new Set(archivedWorkspaceIds),
      dependencies,
    ))
  ) {
    return "An active workspace uses the worktree.";
  }
  return findAgentRefusal(dependencies, worktreePath, archivedWorkspaceIds);
}

export async function findAgentRefusal(
  dependencies: Pick<ArchiveDependencies, "agentManager" | "agentStorage">,
  worktreePath: string,
  workspaceIds: string[],
): Promise<string | null> {
  const isInside = (cwd: string) => isRealpathInsideRoot(worktreePath, cwd);
  // Stored records of the workspaces, plus every stored record (loaded or not) whose cwd is
  // inside the tree.
  const records = new Map<string, StoredAgentRecord>();
  try {
    for (const workspaceId of workspaceIds) {
      for (const record of await dependencies.agentStorage.listByWorkspace(workspaceId)) {
        records.set(record.id, record);
      }
    }
    for (const record of await dependencies.agentStorage.list()) {
      if (isInside(record.cwd)) records.set(record.id, record);
    }
  } catch {
    return "The agent records could not be read.";
  }
  for (const record of records.values()) {
    if (record.labels?.["fulcra.hold"]?.trim()) return `Agent ${record.id} is held.`;
    if (!record.archivedAt) return `Agent ${record.id} is not archived.`;
  }
  const workspaceIdSet = new Set(workspaceIds);
  for (const agent of dependencies.agentManager.listAgents({ includeInternal: true })) {
    const bound =
      (agent.workspaceId !== undefined && workspaceIdSet.has(agent.workspaceId)) ||
      isInside(agent.cwd);
    if (bound && !records.has(agent.id)) return `Agent ${agent.id} is still live.`;
  }
  return null;
}

async function filterAllowedTeardownTargets(
  dependencies: ArchiveDependencies,
  targets: Array<{ workspaceId: string | null; cwd: string }>,
): Promise<Array<{ workspaceId: string | null; cwd: string }>> {
  const allowed: Array<{ workspaceId: string | null; cwd: string }> = [];
  const blockedCwds: string[] = [];
  for (const target of targets) {
    try {
      if (target.workspaceId)
        await dependencies.assertWorkspaceAutomationAllowed?.(target.workspaceId);
      allowed.push(target);
    } catch (error) {
      if (!(error instanceof WorkspaceAutomationBlockedError)) throw error;
      blockedCwds.push(target.cwd);
    }
  }
  return allowed.filter(
    (target) => !blockedCwds.some((cwd) => createRealpathAwarePathMatcher(cwd)(target.cwd)),
  );
}

function uniqueTeardownTargets<T extends { cwd: string }>(targets: T[]): T[] {
  const unique: T[] = [];
  for (const candidate of targets) {
    if (!unique.some((existing) => createRealpathAwarePathMatcher(existing.cwd)(candidate.cwd))) {
      unique.push(candidate);
    }
  }
  return unique;
=======
  return createWorkspaceArchive(dependencies).archive(request);
>>>>>>> refs/remotes/upstream/tags/v0.22.2
}

export type ArchiveWorkspaceContentsDependencies = Pick<
  ArchiveDependencies,
  "agentManager" | "agentStorage" | "killTerminalsForWorkspace" | "sessionLogger"
>;

// Tears down everything OWNED by a single workspace record: its live agents,
// its persisted-but-not-running agent snapshots, and its terminals. Scoped by
// workspaceId so a sibling workspace sharing the same directory is untouched.
// Returns the set of archived agent ids.
export async function archiveWorkspaceContents(
  dependencies: ArchiveWorkspaceContentsDependencies,
  workspaceId: string,
<<<<<<< HEAD
  operations?: Map<string, TrustedOperationHandle | undefined>,
=======
  archivedAt = new Date().toISOString(),
  options?: { actorAgentId?: string },
>>>>>>> refs/remotes/upstream/tags/v0.22.2
): Promise<Set<string>> {
  const admitted = await admitWorkspaceArchives(dependencies, [workspaceId], operations);
  const archivedAgents = new Set<string>();

  const liveAgents = dependencies.agentManager
    .listAgents({ includeInternal: true })
    .filter((agent) => agent.workspaceId === workspaceId);
  for (const agent of liveAgents) {
    archivedAgents.add(agent.id);
  }

  let storedRecords: StoredAgentRecord[] = [];
  try {
    storedRecords = await dependencies.agentStorage.listByWorkspace(workspaceId);
  } catch (error) {
    dependencies.sessionLogger?.warn(
      { err: error, workspaceId },
      "Failed to list stored agents during workspace archive; continuing",
    );
  }
  const matchingStoredRecords = storedRecords;
  for (const record of matchingStoredRecords) {
    archivedAgents.add(record.id);
  }

<<<<<<< HEAD
  const archivedAt = new Date().toISOString();
  const agentIdsToArchive = new Set([
    ...liveAgents.map((agent) => agent.id),
    ...matchingStoredRecords.filter((record) => !record.archivedAt).map((record) => record.id),
  ]);
  const archiveResults = await Promise.allSettled([
    ...[...agentIdsToArchive].map((agentId) =>
      dependencies.agentManager.getAgent(agentId)
        ? dependencies.agentManager.archiveAgent(agentId, admitted.get(agentId))
        : dependencies.agentManager.archiveSnapshot(agentId, archivedAt, admitted.get(agentId)),
=======
  const agentIdsToArchive = [
    ...new Set([
      ...liveAgents.map((agent) => agent.id),
      ...matchingStoredRecords.filter((record) => !record.archivedAt).map((record) => record.id),
    ]),
  ];
  const [agentResults, [terminalResult]] = await Promise.all([
    Promise.allSettled(
      agentIdsToArchive.map((agentId) => {
        const archiveOptions = options?.actorAgentId
          ? { actorAgentId: options.actorAgentId }
          : undefined;
        if (dependencies.agentManager.getAgent(agentId)) {
          return archiveOptions
            ? dependencies.agentManager.archiveAgent(agentId, archivedAt, archiveOptions)
            : dependencies.agentManager.archiveAgent(agentId, archivedAt);
        }
        return archiveOptions
          ? dependencies.agentManager.archiveSnapshot(agentId, archivedAt, archiveOptions)
          : dependencies.agentManager.archiveSnapshot(agentId, archivedAt);
      }),
>>>>>>> refs/remotes/upstream/tags/v0.22.2
    ),
    Promise.allSettled([dependencies.killTerminalsForWorkspace(workspaceId)]),
  ]);

  for (const [index, result] of agentResults.entries()) {
    const agentId = agentIdsToArchive[index]!;
    if (result.status === "rejected") {
      if (result.reason instanceof AdmissionDeniedError) throw result.reason;
      dependencies.sessionLogger?.warn(
        { err: result.reason, workspaceId, agentId },
        "Workspace archive teardown step failed; continuing",
      );
    }
  }
  if (terminalResult?.status === "rejected") {
    dependencies.sessionLogger?.warn(
      { err: terminalResult.reason, workspaceId },
      "Workspace archive teardown step failed; continuing",
    );
  }

  return archivedAgents;
}

export async function killTerminalsForWorkspace(
  dependencies: KillTerminalsForWorkspaceDependencies,
  workspaceId: string,
): Promise<void> {
  const terminalManager = dependencies.terminalManager;
  if (!terminalManager) {
    return;
  }

  const terminalIds: string[] = [];
  const terminalLists = await Promise.all(
    terminalManager.listDirectories().map(async (terminalCwd) => {
      try {
        return await terminalManager.getTerminals(terminalCwd, { workspaceId });
      } catch (error) {
        dependencies.sessionLogger.warn(
          { err: error, cwd: terminalCwd },
          "Failed to enumerate workspace terminals during archive",
        );
        return [];
      }
    }),
  );
  for (const terminals of terminalLists) {
    for (const terminal of terminals) {
      if (terminal.workspaceId === workspaceId) {
        terminalIds.push(terminal.id);
      }
    }
  }

  if (terminalIds.length === 0) {
    return;
  }

  await Promise.allSettled(
    terminalIds.map(async (terminalId) => {
      try {
        dependencies.detachTerminalStream?.(terminalId, { emitExit: true });
        await terminalManager.killTerminalAndWait(terminalId, {
          gracefulTimeoutMs: 2000,
          forceTimeoutMs: 1500,
        });
      } catch (error) {
        dependencies.sessionLogger.warn(
          { err: error, terminalId },
          "Terminal kill escalation failed during archive; proceeding anyway",
        );
      }
    }),
  );
}

// Archiving the last workspace of a project leaves the project record active.
// The user removes the project explicitly, so we never archive the parent here.
export async function archivePersistedWorkspaceRecord(input: {
  workspaceId: string;
  workspaceRegistry: Pick<WorkspaceRegistry, "get" | "archive">;
  archivedAt?: string;
  context?: WorkspaceArchiveContext;
}): Promise<PersistedWorkspaceRecord | null> {
  const existingWorkspace = await input.workspaceRegistry.get(input.workspaceId);
  if (!existingWorkspace) {
    return null;
  }

  if (existingWorkspace.archivedAt) {
    return existingWorkspace;
  }

  const archivedAt = input.archivedAt ?? new Date().toISOString();
  let head: string | null = null;
  if (existingWorkspace.kind === "worktree") {
    const cwd = existingWorkspace.worktreeRoot ?? existingWorkspace.cwd;
    head = await readWorktreeHeadReference(cwd);
  }
  await input.workspaceRegistry.archive(input.workspaceId, archivedAt, {
    ...input.context,
    ...(head ? { head } : {}),
  });

  return existingWorkspace;
}

export interface WorkspaceArchiveRestoreRequest {
  workspaceId: string;
  archivedAt: string;
  allowLegacyFallback?: boolean;
}

interface UnarchiveWorkspaceAgentsInput extends WorkspaceArchiveRestoreRequest {
  agentStorage: Pick<AgentStorage, "listByWorkspace">;
  unarchiveAgent: (agentId: string) => Promise<unknown>;
  sessionLogger?: Logger;
}

export async function unarchiveWorkspaceAgents(
  input: UnarchiveWorkspaceAgentsInput,
): Promise<void> {
  const { workspaceId, archivedAt, allowLegacyFallback = true } = input;
  const records = await input.agentStorage.listByWorkspace(workspaceId);
  const exact = records.filter((record) => record.archivedAt === archivedAt);
  // COMPAT(workspaceArchiveStamp): added in v0.15.3; remove after 2027-05-09 once old workspace archives no longer need restoration.
  const matching =
    exact.length > 0 || !allowLegacyFallback
      ? exact
      : records.filter((record) => {
          if (!record.archivedAt) return false;
          const age = Date.parse(archivedAt) - Date.parse(record.archivedAt);
          return age >= 0 && age <= 60_000;
        });
  const results = await Promise.allSettled(
    matching.map((record) => input.unarchiveAgent(record.id)),
  );
  for (const [index, result] of results.entries()) {
    if (result.status === "rejected") {
      input.sessionLogger?.warn(
        { err: result.reason, workspaceId, agentId: matching[index]!.id },
        "Failed to unarchive workspace agent",
      );
    }
  }
}
