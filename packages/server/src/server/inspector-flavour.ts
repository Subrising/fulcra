// FULCRA(security): a daemon process must not open a Node inspector on SIGUSR1: any process of the
// same user could then run code inside the daemon. Fixed in the code, as in 0.2.48: no environment
// variable, file or argument turns it off.

/** Node flags that the supervisor and the daemon worker start with. */
export function packagedInspectorFlags(): string[] {
  return ["--disable-sigusr1"];
}
