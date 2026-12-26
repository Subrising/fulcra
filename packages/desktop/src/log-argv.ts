/** A link can hold a pairing claim and a password, so no argument with "://" goes to the log. */
export function argvForLog(argv: readonly string[]): string[] {
  return argv.map((argument) => (argument.includes("://") ? "<link>" : argument));
}
