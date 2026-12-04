import { get, put, tokens, wh } from "./api";
import { safeRedirect } from "./session";

const key = () => `wh_last:${tokens.uid ?? "anon"}`;
let timer: ReturnType<typeof setTimeout> | undefined;

/** Remember where the user is (this device immediately, the server a few seconds later so other devices agree). */
export function saveLastPage(path: string) {
  const p = safeRedirect(path); if (!p) return;
  try { localStorage.setItem(key(), p); } catch { /* ignore */ }
  clearTimeout(timer);
  timer = setTimeout(() => { if (tokens.access) put(wh("/last-page"), { path: p }).catch(() => {}); }, 4000);
}

/** Where to send someone after sign-in: this device's last page, else the server's, else the dashboard. */
export async function restoreLastPage(): Promise<string> {
  let p: string | null = null;
  try { p = safeRedirect(localStorage.getItem(key())); } catch { /* ignore */ }
  if (!p) { try { p = safeRedirect((await get<{ path: string | null }>(wh("/last-page"))).path); } catch { /* ignore */ } }
  return p ?? "/dashboard/";
}
