// @vitest-environment jsdom
import { fireEvent, render } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import type { PluginSidebarViewProps } from "@getpaseo/plugin/client";
import { Leads } from "../../../../../plugins/fulcra-leads/index.client.js";

const ref = { kind: "agent", hostId: "remote", id: "a", key: "remote/a" };
const agent = { ref, title: "Remote", labels: { "fulcra.role": "lead" } };
let online = true;
vi.mock("../../../../../plugins/fulcra-leads/client/all-sessions.js", () => ({
  AllSessions: () => null,
}));
vi.mock("react-native", () => vi.importActual("react-native-web"));
vi.mock("@getpaseo/plugin/client/ui", () => ({ Icon: () => null }));
vi.mock("@getpaseo/plugin/client", () => ({
  usePaseo: () => ({}),
  useHosts: () => [{ serverId: "remote", status: online ? "online" : "offline" }],
  useAgents: () => (online ? [ref] : []),
  useAgent: () => (online ? agent : null),
}));

it("keeps a draft visible and disabled without the host, then restores it to the same lead", () => {
  const view = { active: {}, theme: { colors: {} }, navigation: {} } as PluginSidebarViewProps;
  const ui = render(<Leads {...view} />);
  fireEvent.click(ui.getByRole("button", { name: "New work for Remote" }));
  fireEvent.change(ui.getByRole("textbox"), { target: { value: "Keep this draft" } });
  online = false;
  ui.rerender(<Leads {...view} />);
  expect(ui.getByText("This computer is offline.")).toBeTruthy();
  expect(ui.getByDisplayValue("Keep this draft")).toBeTruthy();
  expect(ui.getByRole("button", { name: "Send" }).getAttribute("aria-disabled")).toBe("true");
  ui.rerender(<Leads key="remount" {...view} />);
  expect(ui.getByDisplayValue("Keep this draft")).toBeTruthy();
  online = true;
  ui.rerender(<Leads key="remount" {...view} />);
  expect(ui.getByDisplayValue("Keep this draft")).toBeTruthy();
  expect(ui.queryByText("This computer is offline.")).toBeNull();
  fireEvent.click(ui.getByRole("button", { name: "Cancel" }));
  expect(ui.queryByRole("textbox")).toBeNull();
  ui.unmount();
});
