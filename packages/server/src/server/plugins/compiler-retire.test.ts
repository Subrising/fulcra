import { EventEmitter } from "node:events";
import { expect, test, vi } from "vitest";
import { runCompilerTask } from "./compiler.js";

const { fork, terminate } = vi.hoisted(() => ({ fork: vi.fn(), terminate: vi.fn() }));
vi.mock("node:child_process", async (original) => ({
  ...(await original<typeof import("node:child_process")>()),
  fork,
}));
vi.mock("../../utils/tree-kill.js", () => ({ terminateWithTreeKill: terminate }));

test("retires a stuck compiler after IPC closes and hides its Windows console", async () => {
  vi.useFakeTimers();
  const child = Object.assign(new EventEmitter(), {
    connected: true,
    ref: vi.fn(),
    unref: vi.fn(),
    disconnect: vi.fn(),
    send: () => child.emit("message", { kind: "result" }),
  });
  fork.mockReturnValue(child);
  terminate.mockImplementation(async () => {
    child.emit("exit");
    return "terminated";
  });
  try {
    await runCompilerTask({ kind: "prepare", directory: ".", commands: [], environment: {} });
    await vi.advanceTimersByTimeAsync(1000);
    expect(child.disconnect).toHaveBeenCalledOnce();
    expect(terminate).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(5000);
    expect(terminate).toHaveBeenCalledWith(child, expect.anything());
    expect(fork.mock.calls[0]?.[2].windowsHide).toBe(true);
  } finally {
    child.emit("exit");
    vi.useRealTimers();
  }
});
