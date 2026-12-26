// What For you needs from the app and the browser. Each app part is optional, so an older app still shows the screen.
import type { ComponentType } from "react";
import * as kit from "@getpaseo/plugin/client/ui";
import type { DeviceStorage } from "./outbox.mjs";

interface DictationProps {
  serverId: string;
  disabled?: boolean;
  onText(text: string): void;
}
const host = kit as {
  DictationButton?: ComponentType<DictationProps>;
  deviceStorage?: DeviceStorage;
};
/** The app's own dictation. Without it the keyboard's microphone still works. */
export const DictationButton = host.DictationButton;

const memory = new Map<string, string>();
const browser = () =>
  (
    globalThis as {
      localStorage?: { getItem(k: string): string | null; setItem(k: string, v: string): void };
    }
  ).localStorage;
/** Storage that survives a restart: the browser's on web, the app's on a phone. Memory only when there is none. */
export function deviceStorage(web: boolean): DeviceStorage {
  if (web)
    return {
      get: (key) => browser()?.getItem(key) ?? null,
      set: (key, value) => {
        const target = browser();
        if (!target) throw new Error("No browser storage");
        target.setItem(key, value);
      },
    };
  return (
    host.deviceStorage ?? {
      get: (key) => memory.get(key) ?? null,
      set: (key, value) => {
        memory.set(key, value);
        throw new Error("This app cannot save answers on the device");
      },
    }
  );
}
interface KeyEvent {
  key: string;
  metaKey: boolean;
  ctrlKey: boolean;
  altKey: boolean;
  target: {
    tagName?: string;
    isContentEditable?: boolean;
    type?: string;
    getAttribute?(name: string): string | null;
  } | null;
  preventDefault(): void;
}
interface Listenable {
  addEventListener(name: string, listener: (event: never) => void): void;
  removeEventListener(name: string, listener: (event: never) => void): void;
}
const isButton = (t: KeyEvent["target"]) =>
  t?.tagName === "BUTTON" || t?.getAttribute?.("role") === "button";
/** Keys for a computer. They stay off while a person writes. */
export function onKeys(web: boolean, handle: (key: string) => boolean): () => void {
  const page = (globalThis as { document?: Listenable }).document;
  if (!web || !page) return () => {};
  const listener = (event: KeyEvent) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const t = event.target;
    const writes =
      t?.isContentEditable ||
      t?.tagName === "TEXTAREA" ||
      (t?.tagName === "INPUT" && t.type !== "range");
    // Space and Enter press a focused button; that is the button's own work.
    if (writes || (isButton(t) && event.key === " ")) return;
    if (handle(event.key === " " ? "space" : event.key.toLowerCase())) event.preventDefault();
  };
  page.addEventListener("keydown", listener as never);
  return () => page.removeEventListener("keydown", listener as never);
}
/** Calls back when the browser has a connection again. */
export function onOnline(web: boolean, back: () => void): () => void {
  const target = globalThis as unknown as Partial<Listenable>;
  if (!web || !target.addEventListener) return () => {};
  target.addEventListener("online", back);
  return () => target.removeEventListener?.("online", back);
}
