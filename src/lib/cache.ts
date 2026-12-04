// A small per-user cache in localStorage. Reference data (suppliers, rates, shelves…) and
// recently viewed lists are kept here so the app does not ask the server again for what it
// already has. Any successful change empties it (see api.ts), so nothing stale survives an edit.
type Store = Pick<Storage, "getItem" | "setItem" | "removeItem" | "key" | "length">;

export function makeCache(store: Store, userId: string, now: () => number = Date.now) {
  const prefix = `wh:c:${userId}:`;
  const read = (key: string): { t: number; v: any } | undefined => {
    try { const raw = store.getItem(prefix + key); return raw ? JSON.parse(raw) : undefined; } catch { return undefined; }
  };
  return {
    /** Fresh data only: younger than `ttlMs`. */
    get(key: string, ttlMs: number) { const e = read(key); return e && now() - e.t < ttlMs ? e.v : undefined; },
    /** Whatever is stored, however old — to show immediately while a refresh runs. */
    getStale(key: string) { return read(key)?.v; },
    set(key: string, v: unknown) { try { store.setItem(prefix + key, JSON.stringify({ t: now(), v })); } catch { /* storage full or blocked: carry on without a cache */ } },
    bustAll() {
      const doomed: string[] = [];
      for (let i = 0; i < store.length; i++) { const k = store.key(i); if (k && k.startsWith(prefix)) doomed.push(k); }
      doomed.forEach((k) => store.removeItem(k));
    },
  };
}
