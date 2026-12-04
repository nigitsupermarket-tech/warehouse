"use client";
import { useEffect, useState } from "react";
import { get, wh, MASTER_TTL, cacheRead } from "./api";
import type { Settings } from "./types";

export const SETTINGS_CHANGED = "wh:settings-changed";
/** Tell every open screen (the sidebar, mainly) that settings were saved, so they re-read them. */
export const announceSettingsChanged = () => { if (typeof window !== "undefined") window.dispatchEvent(new Event(SETTINGS_CHANGED)); };

/**
 * Warehouse settings, kept in the device cache so the sidebar does not wait on the server.
 * `shelving` is false until an admin switches Shelves & Lines on. Until the first load answers we use
 * what this device last saw, and otherwise assume off.
 */
export function useSettings(enabled = true) {
  const [s, setS] = useState<Settings | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    const stale = cacheRead(wh("/settings")) as Settings | undefined;
    if (stale) setS(stale);
    const load = () => get<Settings>(wh("/settings"), undefined, { ttl: MASTER_TTL }).then((d) => alive && setS(d)).catch(() => {});
    load();
    window.addEventListener(SETTINGS_CHANGED, load);
    return () => { alive = false; window.removeEventListener(SETTINGS_CHANGED, load); };
  }, [enabled]);
  return { settings: s, shelving: s?.useShelves === true };
}
