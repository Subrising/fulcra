import type { Page } from "@playwright/test";
import { getE2EDaemonPort } from "./daemon-port";

/**
 * Fulcra plugins load after startup and push workspace rows down.
 * Wait for both buttons before measuring or hovering so the row stays under the pointer.
 */
export async function waitForFulcraSidebarRows(page: Page): Promise<void> {
  await page.getByRole("button", { name: "For you", exact: true }).waitFor({ state: "visible" });
  await page
    .getByRole("button", { name: "Command Centre", exact: true })
    .waitFor({ state: "visible" });
}

/**
 * Fulcra ships the Inbox and Leads plugins. They cannot be turned off, and they add their own
 * sidebar items and settings rows. A spec that needs an exact set of plugins takes them out of the
 * daemon's answers for its page. Such a spec does not cover the Fulcra default with these plugins.
 */
export async function hideFulcraPlugins(page: Page): Promise<void> {
  await page.routeWebSocket(new RegExp(`:${getE2EDaemonPort()}\\b`), (socket) => {
    const daemon = socket.connectToServer();
    socket.onMessage((message) => daemon.send(message));
    daemon.onMessage((message) => socket.send(withoutFulcraPlugins(message)));
  });
}

function withoutFulcraPlugins(message: string | Buffer): string | Buffer {
  if (typeof message !== "string" || !/"plugin\.(catalog\.get|list)\.response"/.test(message)) {
    return message;
  }
  const frame = JSON.parse(message) as {
    message: { payload: { plugins: { id: string }[] } };
  };
  const { payload } = frame.message;
  payload.plugins = payload.plugins.filter((plugin) => !plugin.id.startsWith("fulcra-"));
  return JSON.stringify(frame);
}
