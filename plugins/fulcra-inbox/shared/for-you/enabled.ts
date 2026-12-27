export const FOR_YOU_ENABLED = false;

export function isDisabledInboxScreen(id: string) {
  return !FOR_YOU_ENABLED && (id === "for-you" || id === "home" || id === "inbox");
}
