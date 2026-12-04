import axios, { InternalAxiosRequestConfig } from "axios";
import { makeCache } from "./cache";
import { needsRefresh, isAuthFailure, safeRedirect } from "./session";

export const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api/v1";
const ACCESS = "wh_access", REFRESH = "wh_refresh", UID = "wh_uid";
const browser = typeof window !== "undefined";

export const tokens = {
  get access() { return browser ? localStorage.getItem(ACCESS) : null; },
  get refresh() { return browser ? localStorage.getItem(REFRESH) : null; },
  get uid() { return browser ? localStorage.getItem(UID) : null; },
  set(a: string, r?: string) { localStorage.setItem(ACCESS, a); if (r) localStorage.setItem(REFRESH, r); },
  setUser(id: string) { localStorage.setItem(UID, id); },
  clear() { localStorage.removeItem(ACCESS); localStorage.removeItem(REFRESH); },
};

// ── local data cache (per user). Reference data is kept for MASTER_TTL; any successful change empties it. ──
export const MASTER_TTL = 10 * 60_000;
export const LIST_TTL = 60_000;
const cache = () => (browser && tokens.uid ? makeCache(localStorage, tokens.uid) : null);
export const bustCache = () => cache()?.bustAll();
export const cacheRead = (key: string) => cache()?.getStale(key);
export const cacheWrite = (key: string, v: unknown) => cache()?.set(key, v);

export const api = axios.create({ baseURL: API_URL, timeout: 30000, headers: { "Content-Type": "application/json" } });

// ── session: this app has its OWN login (body tokens, own refresh slot on the server) ──
let refreshing: Promise<string> | null = null;
/** One refresh shared by every request that needs it. If another tab already rotated the token, use theirs. */
function refreshSession(): Promise<string> {
  refreshing ??= (async () => {
    let lastErr: any;
    for (let attempt = 0; attempt < 2; attempt++) {
      const used = tokens.refresh;
      if (!used) throw Object.assign(new Error("No session"), { response: { status: 401 } });
      try {
        const r = await axios.post(`${API_URL}/auth/refresh-token`, { refreshToken: used, app: "WAREHOUSE" }, { timeout: 30000 });
        tokens.set(r.data.data.accessToken, r.data.data.refreshToken);
        return r.data.data.accessToken as string;
      } catch (e) {
        lastErr = e;
        if (!(isAuthFailure(e) && tokens.refresh && tokens.refresh !== used)) break; // another tab refreshed meanwhile → retry with its token
      }
    }
    throw lastErr;
  })().finally(() => { refreshing = null; });
  return refreshing;
}

export function goLogin() {
  tokens.clear();
  if (!browser || location.pathname.startsWith("/login")) return;
  const back = safeRedirect(location.pathname + location.search);
  location.href = back ? `/login/?redirect=${encodeURIComponent(back)}` : "/login/";
}

api.interceptors.request.use(async (cfg: InternalAxiosRequestConfig) => {
  // Renew shortly BEFORE the token runs out so a long-open page never hits a 401 at all.
  if (!(cfg.url ?? "").includes("/auth/") && tokens.refresh && needsRefresh(tokens.access, Date.now(), 5 * 60_000)) await refreshSession().catch(() => {});
  const t = tokens.access;
  if (t) cfg.headers.Authorization = `Bearer ${t}`;
  return cfg;
});

api.interceptors.response.use(
  (r) => r,
  async (error) => {
    const cfg = error.config as InternalAxiosRequestConfig & { _retry?: boolean };
    const url = cfg?.url ?? "";
    if (error.response?.status !== 401 || cfg._retry || url.includes("/auth/")) return Promise.reject(error);
    cfg._retry = true;
    try {
      const t = await refreshSession();
      cfg.headers.Authorization = `Bearer ${t}`;
      return api(cfg);
    } catch (e) {
      // Only a clear "session is gone" answer signs the user out; a flaky connection must not.
      if (isAuthFailure(e)) goLogin();
      return Promise.reject(isAuthFailure(e) ? error : e);
    }
  },
);

/** Keep the session alive while the tab is open: check on focus and every few minutes. */
export function startSessionKeeper() {
  const tick = () => { if (tokens.refresh && needsRefresh(tokens.access, Date.now(), 10 * 60_000)) refreshSession().catch((e) => { if (isAuthFailure(e)) goLogin(); }); };
  const onVis = () => { if (document.visibilityState === "visible") tick(); };
  document.addEventListener("visibilitychange", onVis);
  const t = setInterval(tick, 4 * 60_000);
  tick();
  return () => { document.removeEventListener("visibilitychange", onVis); clearInterval(t); };
}

// ── helpers ──
export const get = async <T = any>(url: string, params?: any, opts?: { ttl?: number }): Promise<T> => {
  const c = opts?.ttl ? cache() : null;
  const key = url + (params ? `?${JSON.stringify(params)}` : "");
  if (c) { const hit = c.get(key, opts!.ttl!); if (hit !== undefined) return hit as T; }
  const d = (await api.get(url, { params })).data.data;
  c?.set(key, d);
  return d;
};
/** Like get, but also returns paging info (`meta`) and extra fields. Not cached. */
export const getPage = async <T = any>(url: string, params?: any): Promise<{ data: T; meta: any; [k: string]: any }> => (await api.get(url, { params })).data;
const changed = <T,>(r: { data: { data: T } }) => { bustCache(); return r.data.data; };
export const post = async <T = any>(url: string, body?: any): Promise<T> => changed(await api.post(url, body));
export const put = async <T = any>(url: string, body?: any): Promise<T> => changed(await api.put(url, body));
export const patch = async <T = any>(url: string, body?: any): Promise<T> => changed(await api.patch(url, body));
export const del = async <T = any>(url: string): Promise<T> => changed(await api.delete(url));
export const upload = async <T = any>(url: string, form: FormData): Promise<T> => changed(await api.post(url, form, { headers: { "Content-Type": "multipart/form-data" }, timeout: 120000 }));
/** Download a generated file (export) with the signed-in user's token. */
export async function download(url: string, params: any, fallbackName: string) {
  const r = await api.get(url, { params, responseType: "blob", timeout: 120000 });
  const name = /filename="?([^";]+)"?/.exec(String(r.headers["content-disposition"] ?? ""))?.[1] ?? fallbackName;
  const a = document.createElement("a"); a.href = URL.createObjectURL(r.data); a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}
export const wh = (p: string) => `/warehouse${p}`;
