import { defineSettings } from "@getpaseo/plugin";
import { useSettings } from "@getpaseo/plugin/client";
import { onlineManager } from "@tanstack/react-query";
import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { z } from "zod";

const fold = defineSettings({
  id: "all-sessions",
  scope: "device",
  version: 1,
  schema: z.object({ open: z.boolean().default(true), tappedAt: z.number().optional() }),
});
interface Tap {
  open: boolean;
  tappedAt: number;
}
interface Attempt {
  tap: Tap;
  revision: string;
  connection: number;
  retry: boolean;
  result?: "saved" | "failed" | "reloaded";
}

// The revision is the serialized value. Two identical saves can share one.
function waiting(
  last: Attempt | null,
  revision: string,
  saved?: { open: boolean; tappedAt?: number },
) {
  if (!last) return false;
  if (!last.result) return true;
  if (last.result === "failed" || revision !== last.revision) return false;
  return (
    last.result !== "saved" || saved?.tappedAt !== last.tap.tappedAt || saved.open !== last.tap.open
  );
}

export function useSessionFold() {
  const settings = useSettings(fold);
  const [tap, setTap] = useState<Tap>();
  const saved = settings.status === "ready" ? settings.values : undefined;
  const open = tap?.open ?? saved?.open ?? true;
  const toggle = useCallback(() => {
    const tappedAt = Date.now();
    setTap((previous) => ({ open: !(previous?.open ?? open), tappedAt }));
  }, [open]);
  const attempt = useRef<Attempt | null>(null);
  const [connection, reconnect] = useReducer((n) => n + 1, 0);
  const [, refresh] = useReducer((n) => n + 1, 0);
  useEffect(
    () =>
      onlineManager.subscribe((online) => {
        if (online) reconnect();
      }),
    [],
  );
  // One mutation at a time. Its promise has no revision or error. Wait for
  // useSettings to publish them before submitting another tap.
  useEffect(() => {
    if (!tap || !onlineManager.isOnline() || !("revision" in settings)) return;
    const last = attempt.current;
    if (waiting(last, settings.revision, saved)) return;
    const sameTap = last?.tap === tap;
    if ((saved?.tappedAt ?? 0) > tap.tappedAt || (last?.result === "saved" && sameTap)) {
      setTap(undefined);
      return;
    }
    if (last?.result === "failed") {
      if (sameTap && last.retry) return;
      if (settings.saveError === "Settings changed. Reload before saving.") {
        last.result = undefined;
        void settings.reload().then(() => {
          last.result = "reloaded";
          return refresh();
        });
        return;
      }
      if (sameTap && connection === last.connection) return;
    }
    const next: Attempt = {
      tap,
      revision: settings.revision,
      connection,
      retry: sameTap,
    };
    attempt.current = next;
    void settings.save(tap, next.revision).then((ok) => {
      next.result = ok ? "saved" : "failed";
      return refresh();
    });
  }, [settings, tap, connection, saved]);
  return { open, toggle, loading: settings.status === "loading" };
}
