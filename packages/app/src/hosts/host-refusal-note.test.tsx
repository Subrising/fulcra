/**
 * @vitest-environment jsdom
 */
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";

const runtime = vi.hoisted(() => ({ rejection: null as object | null, push: vi.fn() }));

vi.mock("react-native-unistyles", () => ({
  StyleSheet: { create: () => ({}) },
}));
// The app's pressable, drawn as a plain button.
vi.mock("@/components/ui/press-highlight", () => ({
  PressHighlight: (props: { children: React.ReactNode; onPress: () => void; testID: string }) => (
    <button type="button" data-testid={props.testID} onClick={props.onPress}>
      {props.children}
    </button>
  ),
}));
vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("expo-router", () => ({ useRouter: () => ({ push: runtime.push }) }));
vi.mock("@/runtime/host-runtime", () => ({
  useHostRuntimeHelloRejection: () => runtime.rejection,
}));

vi.stubGlobal("React", React);
vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);

import { HostRefusalNote } from "./host-refusal-note";

const container = document.createElement("div");
document.body.appendChild(container);
let root = createRoot(container);

afterEach(() => {
  act(() => root.unmount());
  root = createRoot(container);
  runtime.rejection = null;
  runtime.push.mockClear();
});

const note = () => container.querySelector<HTMLElement>('[data-testid="host-refusal-note"]');

it("says nothing for a host that accepts this device", () => {
  act(() => root.render(<HostRefusalNote serverId="srv_a" />));

  expect(note()).toBeNull();
});

it("names the refusal and opens the host settings", () => {
  runtime.rejection = { reason: "device_not_paired", accepts: ["invite"] };
  act(() => root.render(<HostRefusalNote serverId="srv_a" />));

  expect(note()?.textContent).toBe("hostRefusal.shortStatus.pairingRequired");
  act(() => note()!.click());
  expect(runtime.push).toHaveBeenCalledWith("/settings/hosts/srv_a");
});
