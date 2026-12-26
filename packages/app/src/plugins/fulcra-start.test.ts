import { describe, expect, it, vi } from "vitest";
import { closePluginPage, markPluginPageShown, wasPluginPageShown } from "./fulcra-start";

function fakeRouter(history: boolean) {
  return { canGoBack: () => history, back: vi.fn(), replace: vi.fn() };
}

describe("back from a plugin page", () => {
  it("goes to the page before when there is one", () => {
    const router = fakeRouter(true);
    closePluginPage(router, "host");
    expect(router.back).toHaveBeenCalledOnce();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it("goes to a page with the menu after a cold start, not to the host start page", () => {
    const router = fakeRouter(false);
    closePluginPage(router, "host one");
    expect(router.back).not.toHaveBeenCalled();
    // The host start page (/h/<host>) opens "For you" again.
    expect(router.replace).toHaveBeenCalledWith("/new?serverId=host+one");
  });

  it("remembers that a plugin page was shown", () => {
    expect(wasPluginPageShown()).toBe(false);
    markPluginPageShown();
    expect(wasPluginPageShown()).toBe(true);
  });
});
