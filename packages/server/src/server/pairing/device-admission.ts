import type { Logger } from "pino";
import type { WSHelloMessage } from "@getpaseo/protocol/messages";
import { RELAY_DEVICE_DEFAULT_PERMISSIONS } from "../authorization/index.js";
import type { SessionAdmission } from "../websocket-server.js";
import { admitCredential } from "./claim-store.js";

// FULCRA(pairing): the admission of every socket that did not come in on the daemon's own listener
// and that nothing else admitted. A relay link alone gives no rights.

export const DEVICE_NOT_PAIRED = {
  reason: "device_not_paired",
  // "invite" makes the app offer "pair with a link" or "scan a code" next to this text.
  accepts: ["invite"],
  message:
    "This computer does not know this device. Make a new pairing link on the computer and use it on this device.",
};

export type DeviceAdmissionFailure = "password_required" | "incorrect_password" | "throttled";

export async function resolveDeviceAdmission(input: {
  home: string;
  hello: Pick<WSHelloMessage, "auth" | "clientInfo" | "clientType">;
  passwordHash: string | undefined;
  verifyPassword: (candidate: string) => Promise<{ ok: boolean; throttled: boolean }>;
  logger: Pick<Logger, "error">;
}): Promise<
  | { admission: SessionAdmission }
  | { rejection: DeviceAdmissionFailure }
  | { rejection: "device_not_paired" }
> {
  const { auth, clientInfo, clientType } = input.hello;
  if (auth?.kind !== "device") return { rejection: "device_not_paired" };
  // The password comes first, so a wrong password does not use up the link.
  if (input.passwordHash) {
    if (!auth.password) return { rejection: "password_required" };
    const verification = await input.verifyPassword(auth.password);
    if (verification.throttled) return { rejection: "throttled" };
    if (!verification.ok) return { rejection: "incorrect_password" };
  }
  try {
    const device = await admitCredential(input.home, {
      credential: auth.credential,
      ...(auth.claim ? { claim: auth.claim } : {}),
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
    return { rejection: "device_not_paired" };
  }
}
