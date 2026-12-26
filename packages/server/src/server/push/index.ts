import type pino from "pino";
import {
  normalizeNotificationPreferences,
  shouldDeliverNotification,
  type NotificationKind,
  type NotificationPreferences,
  type NotificationPreferencesInput,
} from "@getpaseo/protocol/notification-preferences";

import { PushService, type PushPayload } from "./push-service.js";
import { redactPushPayload } from "./redact.js";
import { PushTokenStore } from "./token-store.js";

export type { PushPayload };

const PUSH_TOKEN_LEASE_MS = 48 * 60 * 60 * 1000;

<<<<<<< HEAD
export interface PushDeliveryReport {
  // Registered devices the push was addressed to, and how many the push service accepted.
  devices: number;
  accepted: number;
}
=======
// COMPAT(pushNotificationPreferences): added in v0.18.0, remove after 2027-06-01.
// Mobile apps predating notification preferences cannot opt back into finished pushes, so
// tokens registered without explicit preferences retain the pre-v0.18 push filter.
const LEGACY_PUSH_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  enabled: true,
  hidePreviews: false,
  events: {
    agentPermission: true,
    agentError: false,
    agentFinished: true,
    terminalNeedsInput: true,
    terminalFinished: true,
  },
  plugins: {
    enabled: true,
    muted: [],
  },
};
>>>>>>> refs/remotes/upstream/tags/v0.22.4

export interface PushNotifications {
  renew(token: string, preferences?: NotificationPreferencesInput): void;
  revoke(token: string): void;
<<<<<<< HEAD
  send(payload: PushPayload): Promise<void>;
  // Throws when the push service could not be reached, so the caller can retry.
  sendReporting(payload: PushPayload): Promise<PushDeliveryReport>;
=======
  send(payload: PushPayload, kind?: NotificationKind): Promise<void>;
>>>>>>> refs/remotes/upstream/tags/v0.22.4
}

export type PushNotificationSender = Pick<PushNotifications, "send">;

export function createPushNotifications(options: {
  logger: pino.Logger;
  filePath: string;
  now?: () => number;
  deliver?: (tokens: string[], payload: PushPayload) => Promise<void>;
  deliverReporting?: (tokens: string[], payload: PushPayload) => Promise<number>;
}): PushNotifications {
  const now = options.now ?? Date.now;
  const store = new PushTokenStore(options.logger, options.filePath, now, PUSH_TOKEN_LEASE_MS);
  const service = new PushService({
    logger: options.logger,
    revokeToken: (token) => store.revokeToken(token),
  });
  const deliver =
    options.deliver ??
    ((tokens: string[], payload: PushPayload) => service.sendPush(tokens, payload));
  const deliverReporting =
    options.deliverReporting ??
    ((tokens: string[], payload: PushPayload) => service.sendPushReporting(tokens, payload));

  return {
    renew(token, preferences) {
      store.renewToken(token, preferences);
    },
    revoke(token) {
      store.revokeToken(token);
    },
    async send(payload, kind) {
      const subscriptions = store.getActiveSubscriptions();
      const fullTokens: string[] = [];
      const redactedTokens: string[] = [];
      for (const entry of subscriptions) {
        const preferences =
          entry.preferences !== undefined
            ? normalizeNotificationPreferences(entry.preferences)
            : LEGACY_PUSH_NOTIFICATION_PREFERENCES;
        const eligible = kind ? shouldDeliverNotification(preferences, kind) : preferences.enabled;
        if (!eligible) continue;
        if (preferences.hidePreviews) {
          redactedTokens.push(entry.token);
        } else {
          fullTokens.push(entry.token);
        }
      }
      options.logger.info(
        {
          tokenCount: fullTokens.length + redactedTokens.length,
          fullTokenCount: fullTokens.length,
          redactedTokenCount: redactedTokens.length,
          activeTokenCount: subscriptions.length,
          kind,
        },
        "Sending push notification",
      );
      const deliveries: Promise<void>[] = [];
      if (fullTokens.length > 0) {
        deliveries.push(deliver(fullTokens, payload));
      }
      if (redactedTokens.length > 0) {
        deliveries.push(deliver(redactedTokens, redactPushPayload(payload, kind)));
      }
      await Promise.all(deliveries);
    },
    async sendReporting(payload) {
      const tokens = store.getActiveTokens();
      if (tokens.length === 0) return { devices: 0, accepted: 0 };
      return { devices: tokens.length, accepted: await deliverReporting(tokens, payload) };
    },
  };
}
