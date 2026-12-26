import { buildNewWorkspaceRoute } from "@/utils/host-routes";
import { test, expect } from "../support/fixtures";
import {
  buildPairingLink,
  cancelHostConfirmation,
  connectToConfirmedHost,
  expectHostConfirmationFor,
  expectHostIdentityChangedWarning,
  expectHostInHostPicker,
  hostConfirmation,
  openPairingLink,
  reopenPairingLinkWithSavedHosts,
  replaceHostIdentity,
  type LinkedHost,
} from "../support/helpers/host-confirmation";

// An unreachable relay: Fulcra claims the pairing on the relay after the answer, so a link that
// is accepted ends on the pairing error page and saves nothing.
const linkedHost: LinkedHost = {
  serverId: "srv_link_confirmation",
  relayEndpoint: "127.0.0.1:59998",
  // Fulcra shows a fingerprint of the key, so it must be a real 32-byte public key.
  daemonPublicKeyB64: Buffer.alloc(32, 7).toString("base64"),
};

<<<<<<< HEAD
const PAIRING_ERROR_ROUTE = /\/pair\?error=/;

test("a pairing link for a new host asks before saving it", async ({ page }) => {
  const link = buildPairingLink(linkedHost);

  await test.step("Cancel saves nothing", async () => {
=======
test("a pairing link asks before saving a host and reconnects without asking again", async ({
  page,
}) => {
  const link = buildPairingLink(linkedHost);

  const expectedHomeRoute = buildNewWorkspaceRoute({ serverId: linkedHost.serverId });

  await test.step("Cancel saves nothing and stays on the page", async () => {
>>>>>>> refs/remotes/upstream/tags/v0.21.1
    await openPairingLink(page, link);
    await expectHostConfirmationFor(page, linkedHost);
    await cancelHostConfirmation(page);
    await expect(page).toHaveURL(PAIRING_ERROR_ROUTE);
    await page.goto("/settings/general");
    await expectHostInHostPicker(page, linkedHost.serverId, "not listed");
  });

  await test.step("Connect closes the question and saves nothing while the relay is unreachable", async () => {
    await openPairingLink(page, link);
    await expectHostConfirmationFor(page, linkedHost);
    await connectToConfirmedHost(page);
<<<<<<< HEAD
    await expect(page).toHaveURL(PAIRING_ERROR_ROUTE, { timeout: 30_000 });
    await page.goto("/settings/general");
    await expectHostInHostPicker(page, linkedHost.serverId, "not listed");
=======
    await expectAppRoute(page, expectedHomeRoute);
    await openSettings(page);
    await expectHostInHostPicker(page, linkedHost.serverId, "listed");
>>>>>>> refs/remotes/upstream/tags/v0.21.1
  });

  await test.step("reopening the saved host link connects without asking", async () => {
    await reopenPairingLinkWithSavedHosts(page, link);
    await expectAppRoute(page, expectedHomeRoute, { timeout: 30_000 });
    await expect(hostConfirmation(page)).toHaveCount(0);
  });
});

test("a pairing link with a different key for a saved host warns before replacing its identity", async ({
  page,
}) => {
  const rotatedHost: LinkedHost = {
    ...linkedHost,
    daemonPublicKeyB64: "cm90YXRlZEhvc3RJZGVudGl0eQ",
  };
  const rotatedLink = buildPairingLink(rotatedHost);
  const warning = {
    savedHost: linkedHost.serverId,
    savedKey: "bGlu a0Nv … lvbk tleQ",
    newKey: "cm90 YXRl … VudG l0eQ",
    relayEndpoint: linkedHost.relayEndpoint,
  };

  const expectedHomeRoute = buildNewWorkspaceRoute({ serverId: linkedHost.serverId });

<<<<<<< HEAD
  // No question: the link goes straight to the relay claim, which fails on the unreachable relay.
  await expect(page).toHaveURL(PAIRING_ERROR_ROUTE, { timeout: 30_000 });
  await expect(hostConfirmation(page)).toHaveCount(0);
=======
  await test.step("save the host", async () => {
    await openPairingLink(page, buildPairingLink(linkedHost));
    await expectHostConfirmationFor(page, linkedHost);
    await connectToConfirmedHost(page);
    await expectAppRoute(page, expectedHomeRoute);
  });

  await test.step("Cancel keeps the saved identity", async () => {
    await reopenPairingLinkWithSavedHosts(page, rotatedLink);
    await expectHostIdentityChangedWarning(page, warning);
    await cancelHostConfirmation(page);
    await expectAppRoute(page, "/settings/general");
  });

  await test.step("Replace host identity saves the new key", async () => {
    await reopenPairingLinkWithSavedHosts(page, rotatedLink);
    await expectHostIdentityChangedWarning(page, warning);
    await replaceHostIdentity(page);
    await expectAppRoute(page, expectedHomeRoute);
  });

  await test.step("the new key is now the saved identity", async () => {
    await reopenPairingLinkWithSavedHosts(page, rotatedLink);
    await expectAppRoute(page, expectedHomeRoute, { timeout: 30_000 });
    await expect(hostConfirmation(page)).toHaveCount(0);
  });
>>>>>>> refs/remotes/upstream/tags/v0.21.1
});
