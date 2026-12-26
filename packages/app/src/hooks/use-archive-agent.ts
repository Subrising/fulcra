import { useCallback, useMemo, useSyncExternalStore } from "react";
import { getHostRuntimeStore } from "@/runtime/host-runtime";
<<<<<<< HEAD
import { confirmProtectedArchive } from "@/utils/confirm-protected-archive";
import { useCallback, useMemo } from "react";
import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
  type QueryKey,
} from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useSessionStore } from "@/stores/session-store";
import { agentHistoryQueryKey, allAgentHistoryQueryRootKey } from "./agent-history-query-key";

export const ARCHIVE_AGENT_PENDING_QUERY_KEY = ["archive-agent-pending"] as const;
const EMPTY_PENDING_ARCHIVE_AGENT_IDS = new Set<string>();
=======
>>>>>>> refs/remotes/upstream/tags/v0.22.1

export interface ArchiveAgentInput {
  serverId: string;
  agentId: string;
  confirmed?: boolean;
}

const EMPTY_PENDING_ARCHIVE_AGENT_IDS = new Set<string>();

export function toArchiveKey(input: ArchiveAgentInput): string {
  const serverId = input.serverId.trim();
  const agentId = input.agentId.trim();
  if (!serverId || !agentId) {
    return "";
  }
  return `${serverId}:${agentId}`;
}

export function selectPendingArchiveAgentIds(
  pendingKeys: ReadonlySet<string>,
  serverId: string,
): ReadonlySet<string> {
  const normalizedServerId = serverId.trim();
  if (!normalizedServerId) {
    return EMPTY_PENDING_ARCHIVE_AGENT_IDS;
  }

  const prefix = `${normalizedServerId}:`;
  let agentIds: string[] | null = null;
  for (const key of pendingKeys) {
    if (!key.startsWith(prefix)) {
      continue;
    }
    const agentId = key.slice(prefix.length);
    if (!agentId) {
      continue;
    }
    agentIds ??= [];
    agentIds.push(agentId);
  }

  if (!agentIds || agentIds.length === 0) {
    return EMPTY_PENDING_ARCHIVE_AGENT_IDS;
  }
  return new Set(agentIds);
}

export function isAgentArchiving(input: ArchiveAgentInput): boolean {
  const serverId = input.serverId.trim();
  const agentId = input.agentId.trim();
  if (!serverId || !agentId) {
    return false;
  }
  return getHostRuntimeStore().isAgentArchiving(serverId, agentId);
}

export function usePendingArchiveAgentKeys(): ReadonlySet<string> {
  const subscribe = useCallback(
    (listener: () => void) => getHostRuntimeStore().subscribeAgentArchive(listener),
    [],
  );
  const getSnapshot = useCallback(() => getHostRuntimeStore().getPendingArchiveAgentKeys(), []);
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

export function usePendingArchiveAgentIds(serverId: string): ReadonlySet<string> {
  const pendingKeys = usePendingArchiveAgentKeys();
  return useMemo(
    () => selectPendingArchiveAgentIds(pendingKeys, serverId),
    [pendingKeys, serverId],
  );
}

<<<<<<< HEAD
export function useArchiveAgent() {
  const queryClient = useQueryClient();
  const { t } = useTranslation();

  const pendingQuery = useArchiveAgentPendingQuery();

  const archiveMutation = useMutation({
    mutationFn: async (input: ArchiveAgentInput): Promise<{ archivedAt: string }> => {
      const client = useSessionStore.getState().sessions[input.serverId]?.client ?? null;
      if (!client) {
        throw new Error(t("common.errors.daemonClientUnavailable"));
      }
      return await client.archiveAgent(input.agentId, { confirmed: input.confirmed });
    },
    onMutate: (input) => {
      const context: ArchiveAgentMutationContext = {
        agent: getStoredAgentSnapshot(input),
        lists: getArchivedAgentListCacheSnapshot(queryClient, input.serverId),
      };
      const archivedAt = new Date().toISOString();

      applyArchivedAgentCloseResults({
        queryClient,
        serverId: input.serverId,
        results: [{ agentId: input.agentId, archivedAt }],
        invalidateQueries: false,
      });
      setAgentArchiving({
        queryClient,
        serverId: input.serverId,
        agentId: input.agentId,
        isArchiving: true,
      });
      return context;
    },
    onSuccess: (result, input) => {
      markAgentArchivedInStore({
        serverId: input.serverId,
        agentId: input.agentId,
        archivedAt: result.archivedAt,
      });
    },
    onError: (_error, input, context) => {
      if (!context) {
        return;
      }
      restoreAgentSnapshot({
        serverId: input.serverId,
        agentId: input.agentId,
        agent: context.agent,
      });
      restoreArchivedAgentListCacheSnapshot(queryClient, input.serverId, context.lists);
    },
    onSettled: (_result, _error, input) => {
      clearArchiveAgentPending({
        queryClient,
        serverId: input.serverId,
        agentId: input.agentId,
      });
      void queryClient.invalidateQueries({
        queryKey: ["sidebarAgentsList", input.serverId],
      });
      void queryClient.invalidateQueries({
        queryKey: ["allAgents", input.serverId],
      });
      void queryClient.invalidateQueries({
        queryKey: agentHistoryQueryKey(input.serverId),
      });
      void queryClient.invalidateQueries({
        queryKey: allAgentHistoryQueryRootKey(),
      });
=======
/**
 * Archives an agent immediately through the host runtime archive reconciler.
 */
export async function archiveAgent(input: ArchiveAgentInput): Promise<void> {
  const serverId = input.serverId.trim();
  const agentId = input.agentId.trim();
  if (!serverId || !agentId) {
    return;
  }
  const runtime = getHostRuntimeStore();
  let capturedError: unknown = null;
  let hasError = false;
  runtime.setAgentArchiveDesired(serverId, agentId, "archived", {
    immediate: true,
    onError: (error) => {
      capturedError = error;
      hasError = true;
>>>>>>> refs/remotes/upstream/tags/v0.22.1
    },
  });
  await runtime.whenAgentArchiveSettled(serverId, agentId);
  if (hasError) {
    throw capturedError;
  }
}

export function useArchiveAgent() {
  const pendingKeys = usePendingArchiveAgentKeys();

<<<<<<< HEAD
  const archiveAgent = useCallback(
    async (input: ArchiveAgentInput): Promise<void> => {
      const session = useSessionStore.getState().sessions[input.serverId];
      if (!session?.client) throw new Error(t("common.errors.daemonClientUnavailable"));
      const supported = session.serverInfo?.features?.agentArchiveSafety === true;
      if (!supported) throw new Error("Update the host to use safe agent archive.");
      const confirmed = await confirmProtectedArchive({
        client: session.client,
        agentId: input.agentId,
        supported,
      });
      await archiveMutateAsync({ ...input, confirmed });
    },
    [archiveMutateAsync, t],
  );
=======
  const archive = useCallback((input: ArchiveAgentInput): Promise<void> => archiveAgent(input), []);
>>>>>>> refs/remotes/upstream/tags/v0.22.1

  const isArchivingAgent = useCallback(
    (input: ArchiveAgentInput): boolean => {
      const key = toArchiveKey(input);
      return key ? pendingKeys.has(key) : false;
    },
    [pendingKeys],
  );

  return {
    archiveAgent: archive,
    isArchivingAgent,
  };
}
