import path from "node:path";
import { createKeychain } from "@getpaseo/server/fulcra-accounts";
import { askOnce } from "@getpaseo/server/fulcra-accounts/ask";
import { createAskJobs } from "./ask-jobs.js";

// Fulcra 0.2.48 ran `fulcra ask` in the controller. The daemon runs it now: it can read the
// account Keychain, also when the command comes in over ssh.

type AskInput = Parameters<typeof askOnce>[0]["input"];

const services = new Map<string, ReturnType<typeof createAskJobs<AskInput>>>();

/** One job list for each daemon home, shared by all connections. */
export function askJobsFor(paseoHome: string) {
  const root = path.join(paseoHome, "command-centre");
  let jobs = services.get(root);
  if (!jobs) {
    jobs = createAskJobs<AskInput>({
      run: (input) => askOnce({ root, keychain: createKeychain(), input }),
    });
    services.set(root, jobs);
  }
  return jobs;
}
