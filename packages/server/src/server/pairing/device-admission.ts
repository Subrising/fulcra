import type { Logger } from "pino";
import type { WSHelloMessage } from "@getpaseo/protocol/messages";
import type { SecurityMode } from "@getpaseo/relay/e2ee";
import { RELAY_DEVICE_DEFAULT_PERMISSIONS } from "../authorization/index.js";
import type { SessionAdmission } from "../websocket-server.js";
import { admitCredential, checkCredential } from "./claim-store.js";

// FULCRA(pairing): the admission of every socket that did not come in on the daemon's own listener
// and that nothing else admitted. A relay link alone gives no rights.

export const DEVICE_NOT_PAIRED = {
  reason: "device_not_paired",
  // "invite" makes the app offer "pair with a link" or "scan a code" next to this text.
  accepts: ["invite"],
  message: "This device is not paired. Make a new pairing link on the computer.",
};

export type DeviceAdmissionFailure = "password_required" | "incorrect_password" | "throttled";

// A fault of the device file is not "not paired": the device must keep its pairing and try again.
export const DEVICE_STORE_UNAVAILABLE = "Cannot read the paired device file on the computer";

export async function resolveDeviceAdmission(input: {
  home: string;
  hello: Pick<WSHelloMessage, "auth" | "clientInfo" | "clientType">;
  passwordHash: string | undefined;
  verifyPassword: (candidate: string) => Promise<{ ok: boolean; throttled: boolean }>;
  securityMode: SecurityMode | undefined;
  logger: Pick<Logger, "error">;
}): Promise<
  | { admission: SessionAdmission }
  | { rejection: DeviceAdmissionFailure }
  | { rejection: "device_not_paired" | "device_store_unavailable" }
> {
  const { auth, clientInfo, clientType } = input.hello;
  if (auth?.kind !== "device") return { rejection: "device_not_paired" };
  // A channel without replay protection would let a relay send a recorded session again.
  if (input.securityMode !== "protected") return { rejection: "device_not_paired" };
  const proof = { credential: auth.credential, ...(auth.claim ? { claim: auth.claim } : {}) };
  try {
    // Before the password, so a stranger learns nothing about it and cannot fill its queue.
    if (!(await checkCredential(input.home, proof))) return { rejection: "device_not_paired" };
    // Before the claim is used up, so a wrong password does not use up the link.
    if (input.passwordHash) {
      if (!auth.password) return { rejection: "password_required" };
      const verification = await input.verifyPassword(auth.password);
      if (verification.throttled) return { rejection: "throttled" };
      if (!verification.ok) return { rejection: "incorrect_password" };
    }
    const device = await admitCredential(input.home, {
      ...proof,
      name: clientInfo?.name ?? clientType,
    });
    if (!device) return { rejection: "device_not_paired" };
    return {
      admission: {
        principalId: `device:${device.deviceId}`,
        permissions: RELAY_DEVICE_DEFAULT_PERMISSIONS,
        authMethod: "paired_device",
      },
    };
  } catch (error) {
    input.logger.error(
      { err: error },
      "Cannot read or write the paired device file; relay devices are refused",
    );
    return { rejection: "device_store_unavailable" };
  }
}
