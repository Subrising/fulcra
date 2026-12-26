import { expect, test } from "../support/fixtures";
import { openDesktopUpdateSettings } from "../support/helpers/release-channel";

test("About keeps the update check and hides the automatic update and release channel settings", async ({
  page,
}) => {
  await openDesktopUpdateSettings(page);

  await expect(page.getByText("App updates", { exact: true })).toBeVisible();
  await expect(page.getByText("Release channel", { exact: true })).toHaveCount(0);
  await expect(page.getByText("Automatic updates", { exact: true })).toHaveCount(0);
});
