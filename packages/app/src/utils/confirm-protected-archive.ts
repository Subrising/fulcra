import { i18n } from "@/i18n/i18next";
import { confirmDialog } from "./confirm-dialog";

const shown = new WeakSet<object>();
export function archiveNoticeShown(error: unknown) {
  return typeof error === "object" && error !== null && shown.has(error);
}
export function archivePrompt(name: string, error: unknown) {
  if (!error || typeof error !== "object") return null;
  const reasons =
    "reasons" in error && Array.isArray(error.reasons)
      ? error.reasons.filter((reason) => typeof reason === "string")
      : [];
  if (!reasons.length && error instanceof Error && /(Archive|Restore) refused:/.test(error.message))
    reasons.push(error.message);
  if (!reasons.length) return null;
  return {
    message: [name, ...reasons].filter(Boolean).join("\n\n"),
    canConfirm: "confirmationRequired" in error && error.confirmationRequired === true,
  };
}

export async function askArchive(name: string, error: unknown, restore = false) {
  const prompt = archivePrompt(name, error);
  if (!prompt) return false;
  if (typeof error === "object" && error !== null) shown.add(error);
  const action = restore ? "archiveGuard.restore" : "archiveGuard.archive";
  const hint = restore ? "archiveGuard.resume" : "archiveGuard.stop";
  return confirmDialog({
    noticeOnly: !prompt.canConfirm,
    scrollable: true,
    destructive: !restore,
    title: i18n.t("archiveGuard.title"),
    message: prompt.message + "\n\n" + i18n.t(prompt.canConfirm ? hint : "archiveGuard.resolve"),
    confirmLabel: prompt.canConfirm ? i18n.t(action) : undefined,
    cancelLabel: i18n.t(prompt.canConfirm ? "archiveGuard.cancel" : "archiveGuard.dismiss"),
  });
}

export async function tryProtectedAction<T>(
  name: string,
  restore: boolean,
  action: (confirmed?: boolean) => Promise<T>,
) {
  try {
    return await action();
  } catch (error) {
    if (!(await askArchive(name, error, restore))) throw error;
    try {
      return await action(true);
    } catch (updated) {
      await askArchive(name, updated, restore);
      throw updated;
    }
  }
}

export function showArchiveRefusal(name: string, error: unknown) {
  if (!archivePrompt(name, error)) return false;
  void askArchive(name, error);
  return true;
}

export async function askArchiveBatch(items: readonly { name: string; error: unknown }[]) {
  const prompts = items.flatMap(({ name, error }) => {
    const prompt = archivePrompt(name, error);
    if (!prompt) return [];
    if (error && typeof error === "object") shown.add(error);
    return [prompt];
  });
  if (!prompts.length) return false;
  return askArchive("", {
    reasons: prompts.map((p) => p.message),
    confirmationRequired: prompts.every((p) => p.canConfirm),
  });
}
