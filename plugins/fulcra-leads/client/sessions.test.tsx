import { expect, it, vi } from "vitest";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import type { PluginAgentSnapshot } from "@getpaseo/plugin";
import type { PluginSidebarViewProps } from "@getpaseo/plugin/client";
import {
  PluginClientStateProvider,
  createEntityRefs,
  type PluginClientStateSource,
} from "@getpaseo/plugin/client/host";
import { AllSessions } from "./all-sessions.js";
import { sessions, sessionText, previewSize } from "./sessions.js";

const refs = createEntityRefs();
function agent(id: string, status: PluginAgentSnapshot["status"] = "idle", jobs = 0, host = "0") {
  return {
    ref: refs.agent(host, id),
    hostId: host,
    title: id,
    status,
    background: false,
    attentionReason: null,
    backgroundWork: { count: jobs },
  } as PluginAgentSnapshot;
}
it("sorts by priority, name and key and keeps failed chats with idle chats", () => {
  const rows = [
    agent("Z", "running"),
    agent("C", "error"),
    agent("B"),
    agent("A", "initializing"),
    agent("F", "idle", 2),
    { ...agent("E"), attentionReason: "permission" as const },
    { ...agent("D"), title: "B" },
    agent("closed", "closed"),
    { ...agent("helper"), background: true },
  ]
    .filter(sessions.where)
    .toReversed()
    .sort(sessions.orderBy);
  expect(rows.map((row) => row.ref.id)).toEqual(["A", "Z", "E", "F", "B", "D", "C"]);
  expect(rows.map((row) => sessionText(row).state)).toEqual([
    "Starting",
    "Working",
    "Needs input",
    "Working in background (2 jobs)",
    "Idle",
    "Idle",
    "Failed",
  ]);
  expect(sessionText(agent("a", "idle", 1)).state).toBe("Working in background (1 job)");
  expect(sessionText({ ...agent("z", "running"), attentionReason: "permission" }).state).toBe(
    "Needs input",
  );
  expect(rows.map((row) => sessions.groupBy(row)[1])).toEqual([
    "running",
    "running",
    "idle",
    "background",
    "idle",
    "idle",
    "idle",
  ]);
  expect(previewSize(4)).toBe(8);
  expect(previewSize(11)).toBe(11);
});

const renders = vi.hoisted(() => vi.fn());
vi.mock("react-native", () => ({
  Text: "text",
  View: "view",
  Pressable: ({ testID, children }: { testID: string; children: React.ReactNode }) => {
    if (testID === "fulcra-session") renders();
    return children;
  },
}));
vi.mock("@getpaseo/plugin/client/ui", () => ({ Icon: () => null }));
vi.mock("@getpaseo/plugin/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@getpaseo/plugin/client")>()),
  useHosts: () =>
    Array.from({ length: 4 }, (_, i) => ({
      serverId: String(i),
      status: "online",
      label: String(i),
    })),
  useSettings: () => ({ status: "invalid" }),
}));

it("renders 100 rows on four hosts, then only the changed row", async () => {
  let agents = Array.from({ length: 100 }, (_, i) =>
    agent(String(i % 25), "running", 0, String(Math.floor(i / 25))),
  );
  const listeners = new Set<() => void>();
  function makeSource(): PluginClientStateSource {
    return {
      subscribe(fn) {
        listeners.add(fn);
        return () => listeners.delete(fn);
      },
      getAgent: (ref) => agents.find((a) => a.ref === ref) ?? null,
      getSnapshot: () => ({ agents, workspaces: [], projects: [], terminals: [] }),
      getWorkspace: () => null,
      getTerminal: () => null,
      getProject: () => null,
    };
  }
  const source = makeSource();
  const view = { theme: { colors: {} }, navigation: {}, active: {} } as PluginSidebarViewProps;
  let tree: ReactTestRenderer;
  await act(async () => {
    tree = create(
      <PluginClientStateProvider source={source}>
        <AllSessions {...view} />
      </PluginClientStateProvider>,
    );
  });
  expect(renders).toHaveBeenCalledTimes(100);
  renders.mockClear();
  await act(async () => {
    agents = agents.with(0, agent("0", "idle", 1));
    for (const fn of listeners) fn();
  });
  expect(renders).toHaveBeenCalledTimes(1);
  await act(async () => tree.unmount());
});
