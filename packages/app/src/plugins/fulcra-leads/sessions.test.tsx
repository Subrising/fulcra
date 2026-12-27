// @vitest-environment jsdom
import { useState } from "react";
import { onlineManager } from "@tanstack/react-query";
import { createDeviceSettings } from "../settings/device";
import { afterEach, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import type { PluginAgentSnapshot } from "@getpaseo/plugin";
import type { PluginSidebarViewProps } from "@getpaseo/plugin/client";
import {
  PluginClientStateProvider,
  createEntityRefs,
  type PluginClientStateSource,
} from "@getpaseo/plugin/client/host";
import { AllSessions } from "../../../../../plugins/fulcra-leads/client/all-sessions";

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
const settings = vi.hoisted(() =>
  vi.fn<(definition: import("@getpaseo/plugin").SettingsDefinition) => unknown>(() => ({
    status: "invalid",
  })),
);
const renders = vi.hoisted(() => vi.fn());
vi.mock("react-native", () => ({
  Text: "span",
  View: "div",
  Pressable: ({
    testID,
    children,
    accessibilityLabel,
    accessibilityRole,
    onPress,
    disabled,
    "aria-expanded": expanded,
  }: {
    testID?: string;
    children: React.ReactNode;
    accessibilityLabel?: string;
    accessibilityRole: "link" | "button";
    onPress: () => void;
    disabled?: boolean;
    "aria-expanded"?: boolean;
  }) => {
    if (testID === "fulcra-session") renders();
    return (
      <button
        type="button"
        role={accessibilityRole}
        aria-label={accessibilityLabel}
        aria-expanded={expanded}
        disabled={!!disabled}
        onClick={onPress}
      >
        {children}
      </button>
    );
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
  useSettings: settings,
}));

async function mountList() {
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
  const tree = render(
    <PluginClientStateProvider source={source}>
      <AllSessions {...view} />
    </PluginClientStateProvider>,
  );
  const header = () => tree.container.querySelector<HTMLButtonElement>("button[aria-expanded]")!;
  return {
    header,
    links: () => tree.getAllByRole("link"),
    tap: async () => {
      await act(async () => {
        fireEvent.click(header());
      });
    },
    open: () => header().getAttribute("aria-expanded") === "true",
    change: (pendingPermissionCount = 0) => {
      agents = agents.with(0, { ...agent("0", "idle", 1), pendingPermissionCount });
      for (const fn of listeners) fn();
    },
  };
}

it("keeps folding locally when the device cannot save", async () => {
  const save = vi.fn(async () => false);
  settings.mockReturnValue({ status: "ready", values: { open: true }, revision: "1", save });
  const a = await mountList();
  await a.tap();
  expect(save).toHaveBeenCalledWith(expect.objectContaining({ open: false }), "1");
  expect(a.open()).toBe(false);
  await a.tap();
  expect(a.open()).toBe(true);
});

it("renders 100 rows on four hosts, then only the changed row", async () => {
  renders.mockClear();
  const { header, change, links } = await mountList();
  expect(renders).toHaveBeenCalledTimes(100);
  expect(links()).toHaveLength(100);
  expect(links()[0].getAttribute("aria-label")).toBe("0, Working, All sessions");
  renders.mockClear();
  await act(async () => {
    change();
  });
  expect(renders).toHaveBeenCalledTimes(1);
  renders.mockClear();
  await act(async () => change(2));
  expect(renders).toHaveBeenCalledTimes(1);
  expect(header().getAttribute("aria-label")).toContain("1 needs input");
  expect(header().getAttribute("aria-label")).toContain(
    "99 running · 0 working in background · 0 idle",
  );
});

afterEach(() => {
  cleanup();
  settings.mockReset();
  onlineManager.setOnline(true);
});

// Separate hook state per tab, shared device storage. As in useSettings,
// the promise returns a boolean and the next render carries the revision.
function device() {
  let raw: string | null = null;
  let pause: Promise<void> | undefined;
  let fail = false;
  const store = createDeviceSettings({
    getItem: async () => raw,
    setItem: async (_, value) => {
      raw = value;
    },
  });
  const writes = vi.fn();
  const reads = vi.fn();
  settings.mockImplementation(function useDevice(definition) {
    const local = store("fulcra-leads", definition);
    const [data, setData] = useState<Awaited<ReturnType<typeof local.read>>>({
      status: "ready",
      values: { open: true },
      revision: "missing",
    });
    const [saving, setSaving] = useState(false);
    const [saveError, setError] = useState<string | null>(null);
    return {
      ...data,
      saving,
      saveError,
      async save(values: { open: boolean }, revision: string) {
        writes(values.open);
        setSaving(true);
        setError(null);
        try {
          await pause;
          if (fail) throw new Error("Storage unavailable");
          const result = await local.write({ values, revision });
          if (result.status !== "saved") throw new Error(result.error);
          setData({ ...result, status: "ready" });
          return true;
        } catch (error) {
          setError(String((error as Error).message));
          return false;
        } finally {
          setSaving(false);
        }
      },
      async reload() {
        reads();
        setError(null);
        setData(await local.read());
      },
    };
  });
  return {
    writes,
    reads,
    open: () => JSON.parse(raw ?? "{}").values?.open,
    pause: (p: Promise<void>) => {
      pause = p;
    },
    fail: (value: boolean) => {
      fail = value;
    },
  };
}
function createGate() {
  let resolve!: () => void;
  const promise = new Promise<void>((release) => {
    resolve = release;
  });
  return { promise, resolve };
}

it("folds immediately during a paused save and saves the last fast tap", async () => {
  const store = device();
  const gate = createGate();
  store.pause(gate.promise);
  const a = await mountList();
  await a.tap();
  expect(a.open()).toBe(false);
  expect(a.header().disabled).toBeFalsy();
  await a.tap();
  await a.tap();
  await a.tap();
  expect(a.open()).toBe(true);
  await act(async () => gate.resolve());
  expect(store.writes.mock.calls).toEqual([[false], [true]]);
  expect(store.open()).toBe(true);
});
it("queues only the last offline tap and retries a failed write on reconnect", async () => {
  const store = device();
  const a = await mountList();
  await act(async () => onlineManager.setOnline(false));
  await a.tap();
  await a.tap();
  expect(store.writes).not.toHaveBeenCalled();
  store.fail(true);
  await act(async () => onlineManager.setOnline(true));
  expect(store.writes).toHaveBeenCalledTimes(1);
  store.fail(false);
  await act(async () => onlineManager.setOnline(false));
  await act(async () => onlineManager.setOnline(true));
  expect(store.open()).toBe(true);
  expect(store.writes).toHaveBeenCalledTimes(2);
});
it("reloads a stale tab once and saves its newest tap", async () => {
  const store = device();
  const a = await mountList(),
    b = await mountList();
  expect(store.writes).not.toHaveBeenCalled();
  await a.tap();
  expect(store.open()).toBe(false);
  await b.tap();
  expect(store.reads).toHaveBeenCalledTimes(1);
  expect(store.writes).toHaveBeenCalledTimes(3);
  await b.tap();
  expect(store.open()).toBe(true);
});
it("counts a question once in the folded header", async () => {
  device();
  const a = await mountList();
  await act(async () => a.change(2));
  await a.tap();
  expect(a.header().getAttribute("aria-label")).toContain("1 needs input");
});

it("does not replay an older paused tab over a newer tap after conflict", async () => {
  const store = device();
  const a = await mountList(),
    b = await mountList();
  const gate = createGate();
  const clock = vi.spyOn(Date, "now").mockReturnValue(100);
  try {
    store.pause(gate.promise);
    await a.tap();
    clock.mockReturnValue(200);
    store.pause(Promise.resolve());
    await b.tap();
    await b.tap();
    await act(async () => gate.resolve());
    expect(store.reads).toHaveBeenCalledTimes(1);
    expect(store.open()).toBe(true);
    expect(a.open()).toBe(true);
    expect(store.writes).toHaveBeenCalledTimes(3);
  } finally {
    clock.mockRestore();
  }
});
