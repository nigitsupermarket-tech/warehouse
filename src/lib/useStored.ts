"use client";
import { useCallback, useEffect, useState } from "react";
import { tokens } from "./api";

/** useState that survives reloads: filters and form drafts live in localStorage, per signed-in user. */
export function useStored<T>(key: string, initial: T): [T, (v: T | ((p: T) => T)) => void, () => void] {
  const full = () => `wh_ui:${tokens.uid ?? "anon"}:${key}`;
  const [v, setV] = useState<T>(initial);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    try { const raw = localStorage.getItem(full()); if (raw) setV({ ...(typeof initial === "object" && initial ? initial : {}), ...JSON.parse(raw) } as T); } catch { /* ignore */ }
    setReady(true);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  useEffect(() => { if (ready) try { localStorage.setItem(full(), JSON.stringify(v)); } catch { /* ignore */ } }, [v, ready]); // eslint-disable-line react-hooks/exhaustive-deps
  const reset = useCallback(() => setV(initial), []); // eslint-disable-line react-hooks/exhaustive-deps
  return [v, setV, reset];
}
