import { z } from "zod";

<<<<<<< HEAD
/** Where Vibe's login lives. Env and Keychain are fixed places; only the `.env` path varies. */
=======
/** Where Vibe's login lives. Only non-secret locators cross into the daemon cache. */
>>>>>>> refs/remotes/upstream/tags/v0.23.1
export const inputSchema = z.discriminatedUnion("store", [
  z.object({ store: z.literal("env") }).strict(),
  z.object({ store: z.literal("keychain") }).strict(),
  z.object({ store: z.literal("dotenv"), path: z.string().min(1) }).strict(),
<<<<<<< HEAD
]);
export type UsageInput = z.infer<typeof inputSchema>;
=======
  z
    .object({
      store: z.literal("oidc"),
      vibeHome: z.string().min(1),
      tokenStore: z.enum(["keyring", "file"]).optional(),
      issuer: z.string().min(1),
      clientId: z.string().min(1),
      audience: z.string().min(1),
      organizationId: z.string().min(1).optional(),
      workspaceId: z.string().min(1).optional(),
      subjectKey: z.string().min(1),
      expectedOrgId: z.string().min(1).optional(),
    })
    .strict(),
]);
export type UsageInput = z.infer<typeof inputSchema>;
export type OidcUsageInput = Extract<UsageInput, { store: "oidc" }>;
>>>>>>> refs/remotes/upstream/tags/v0.23.1
