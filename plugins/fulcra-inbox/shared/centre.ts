import { z } from "zod";
import { defineContract } from "./rpc-contract.js";

export const centreRpc = defineContract({
  name: "organization.centre",
  input: z.object({}).strict(),
  output: z
    .object({
      accounts: z
        .array(
          z
            .object({
              slot: z.number().int().positive(),
              provider: z.enum(["claude", "codex"]),
              status: z.enum([
                "ok",
                "limited",
                "revoked",
                "disabled",
                "auth-expired",
                "signing-in",
              ]),
              planRefused: z.boolean().optional(),
              sessions: z.number().int().nonnegative(),
              weekly: z.number().min(0).max(100).nullable(),
            })
            .strict(),
        )
        .nullable(),
      sessions: z.array(
        z
          .object({
            id: z.string(),
            title: z.string(),
            status: z.string(),
            lead: z.boolean(),
            main: z.boolean(),
            reportsTo: z.string().nullable(),
          })
          .strict(),
      ),
    })
    .strict(),
});
