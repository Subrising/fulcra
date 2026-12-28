import { Alert } from "react-native";
import { getDesktopHost, type DesktopDialogAskOptions } from "@/desktop/host";
import { isNative, isWeb } from "@/constants/platform";

export interface ConfirmDialogInput {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  noticeOnly?: boolean;
  scrollable?: boolean;
}

interface ConfirmButtonConfig {
  confirmLabel: string;
  cancelLabel: string;
}

function resolveButtonLabels(input: ConfirmDialogInput): ConfirmButtonConfig {
  return {
    confirmLabel: input.confirmLabel ?? "Confirm",
    cancelLabel: input.cancelLabel ?? "Cancel",
  };
}

async function showNativeConfirmDialog(input: ConfirmDialogInput): Promise<boolean> {
  const labels = resolveButtonLabels(input);

  return new Promise<boolean>((resolve) => {
    Alert.alert(
      input.title,
      input.message,
      [
        {
          text: labels.cancelLabel,
          style: "cancel",
          onPress: () => resolve(false),
        },
        ...(input.noticeOnly
          ? []
          : [
              {
                text: labels.confirmLabel,
                style: input.destructive ? ("destructive" as const) : ("default" as const),
                onPress: () => resolve(true),
              },
            ]),
      ],
      {
        cancelable: true,
        onDismiss: () => resolve(false),
      },
    );
  });
}

function getDesktopApi() {
  if (isNative) {
    return null;
  }
  return getDesktopHost();
}

function buildDesktopAskOptions(input: ConfirmDialogInput): DesktopDialogAskOptions {
  const labels = resolveButtonLabels(input);

  return {
    title: input.title,
    okLabel: labels.confirmLabel,
    cancelLabel: labels.cancelLabel,
    kind: input.destructive ? "warning" : "info",
  };
}

function blurActiveWebElement(): void {
  if (isNative) {
    return;
  }
  const activeElement = (globalThis as { document?: Document }).document?.activeElement;
  (activeElement as HTMLElement | null)?.blur?.();
}

async function showDesktopConfirmDialog(input: ConfirmDialogInput): Promise<boolean | null> {
  const desktopApi = getDesktopApi();
  if (!desktopApi) {
    return null;
  }

  blurActiveWebElement();
  const options = buildDesktopAskOptions(input);
  const desktopAsk = desktopApi.dialog?.ask;

  if (typeof desktopAsk === "function") {
    return await desktopAsk(input.message, options);
  }

  return null;
}

function showWebConfirmDialog(input: ConfirmDialogInput): boolean {
  const browserConfirm = (globalThis as { confirm?: (message?: string) => boolean }).confirm;
  if (typeof browserConfirm !== "function") {
    throw new Error("[ConfirmDialog] No web confirmation backend is available.");
  }

  blurActiveWebElement();
  const promptMessage = `${input.title}\n\n${input.message}`;
  return browserConfirm(promptMessage);
}

// Browser confirm() can truncate long messages and does not expose button labels.
async function showScrollableConfirm(input: ConfirmDialogInput): Promise<boolean> {
  const { UnistylesRuntime } = await import("react-native-unistyles");
  const { surface1, foreground } = UnistylesRuntime.getTheme().colors;
  const labels = resolveButtonLabels(input);
  return new Promise((resolve) => {
    const dialog = document.createElement("dialog");
    dialog.setAttribute("aria-label", input.title);
    dialog.style.cssText =
      "box-sizing:border-box;width:min(440px,92vw);max-height:85dvh;overflow:auto;overflow-wrap:anywhere;border:0;border-radius:16px;padding:20px;font:16px/1.45 system-ui;color-scheme:light dark";
    dialog.style.backgroundColor = surface1;
    dialog.style.color = foreground;
    const heading = document.createElement("strong");
    heading.textContent = input.title;
    const message = document.createElement("p");
    message.style.whiteSpace = "pre-wrap";
    message.textContent = input.message;
    dialog.append(heading, message);
    for (const [index, label] of [
      labels.cancelLabel,
      input.noticeOnly ? undefined : labels.confirmLabel,
    ].entries()) {
      if (!label) continue;
      const button = document.createElement("button");
      button.style.cssText =
        "display:block;width:100%;min-height:48px;margin-top:8px;border-radius:10px;border:1px solid currentColor;font:inherit;cursor:pointer;background:transparent;color:inherit";
      button.textContent = label;
      button.addEventListener("click", () => dialog.close(String(index)));
      dialog.append(button);
    }
    dialog.addEventListener("close", () => {
      dialog.remove();
      resolve(dialog.returnValue === "1");
    });
    document.body.append(dialog);
    dialog.showModal();
  });
}

export async function confirmDialog(input: ConfirmDialogInput): Promise<boolean> {
  if (isNative) {
    return showNativeConfirmDialog(input);
  }

  if (
    isWeb &&
    input.scrollable &&
    typeof document !== "undefined" &&
    typeof HTMLDialogElement !== "undefined" &&
    (!getDesktopApi() || input.noticeOnly)
  )
    return showScrollableConfirm(input);
  if (input.noticeOnly) {
    globalThis.alert(input.title + "\n\n" + input.message);
    return false;
  }
  const desktopResult = await showDesktopConfirmDialog(input);
  if (desktopResult !== null) {
    return desktopResult;
  }

  return showWebConfirmDialog(input);
}

export const __private__ = {
  blurActiveWebElement,
  buildDesktopAskOptions,
};
