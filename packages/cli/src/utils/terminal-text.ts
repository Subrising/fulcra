/** Text that came from the daemon or a provider, safe to write to a terminal. */
export function terminalSafe(text: string): string {
  return text.replace(/[\p{Cc}\p{Cf}\u2028\u2029]+/gu, " ").slice(0, 120);
}
