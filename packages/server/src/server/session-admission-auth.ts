import { compare } from "bcryptjs";
import type { WSHelloMessage } from "@getpaseo/protocol/messages";
import { OWNER_PERMISSIONS } from "./authorization/index.js";
import { matchesLocalCredential } from "./local-credential.js";
import type { SessionAdmission } from "./websocket-server.js";

export type AdmissionFailure = "password_required" | "incorrect_password" | "throttled";

type AdmissionResolution = { admission: SessionAdmission } | { rejection: AdmissionFailure };

export async function resolveSessionAdmission(input: {
  credential: WSHelloMessage["auth"];
  passwordHash: string | undefined;
  localCredential: string | null;
<<<<<<< HEAD
  transport: "direct" | "relay";
}): Promise<AdmissionResolution> {
  const { credential, passwordHash, localCredential, transport } = input;
  // Relay identity comes from the paired-device handshake, never a password or anonymous hello.
  if (transport === "relay") return { rejection: "password_required" };
=======
  allowLocalCredential: boolean;
  verifyPassword?: (candidate: string) => Promise<{ ok: boolean; throttled: boolean }>;
}): Promise<AdmissionResolution> {
  const { credential, passwordHash, localCredential, allowLocalCredential, verifyPassword } = input;
  // Check localCredential before returning early on !passwordHash so local desktop
  // and CLI sessions connected before a password exists carry authMethod: "local_credential".
  if (credential?.kind === "localCredential") {
    if (!allowLocalCredential) {
      return { rejection: "incorrect_password" };
    }
    if (localCredential && matchesLocalCredential(localCredential, credential.token)) {
      return {
        admission: {
          principalId: "owner",
          permissions: OWNER_PERMISSIONS,
          authMethod: "local_credential",
        },
      };
    }
    if (passwordHash) {
      return { rejection: "incorrect_password" };
    }
  }
>>>>>>> refs/remotes/upstream/tags/v0.21.0
  if (!passwordHash) {
    return {
      admission: {
        principalId: "owner",
        permissions: OWNER_PERMISSIONS,
        authMethod: "unprotected",
      },
    };
  }
  if (!credential) {
    return { rejection: "password_required" };
  }
<<<<<<< HEAD
  if (credential.kind === "localCredential") {
    if (localCredential && matchesLocalCredential(localCredential, credential.token)) {
      return {
        admission: {
          principalId: "owner",
          permissions: OWNER_PERMISSIONS,
          authentication: { id: "owner", authentication: "daemon-password", deviceId: null },
        },
      };
    }
    return { rejection: "incorrect_password" };
  }
  return (await compare(credential.password, passwordHash))
=======
  if (credential.kind !== "password") {
    return { rejection: "incorrect_password" };
  }
  if (verifyPassword) {
    const verification = await verifyPassword(credential.password);
    if (verification.throttled) {
      return { rejection: "throttled" };
    }
    return verification.ok
      ? {
          admission: {
            principalId: "owner",
            permissions: OWNER_PERMISSIONS,
            authMethod: "password",
          },
        }
      : { rejection: "incorrect_password" };
  }
  const ok = await compare(credential.password, passwordHash);
  return ok
>>>>>>> refs/remotes/upstream/tags/v0.21.0
    ? {
        admission: {
          principalId: "owner",
          permissions: OWNER_PERMISSIONS,
<<<<<<< HEAD
          authentication: { id: "owner", authentication: "daemon-password", deviceId: null },
=======
          authMethod: "password",
>>>>>>> refs/remotes/upstream/tags/v0.21.0
        },
      }
    : { rejection: "incorrect_password" };
}
