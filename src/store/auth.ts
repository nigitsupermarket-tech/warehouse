"use client";
import { create } from "zustand";
import { get, post, tokens, wh, api, bustCache } from "@/lib/api";
import { isAuthFailure } from "@/lib/session";

export interface Policy {
  canView: boolean; canApprove: boolean; canMoveStock: boolean; canEditPOs: boolean; canEditMasterData: boolean; canManageRates: boolean; canSeeCosts: boolean;
  canEditProducts: boolean; canManagePricing: boolean; canViewPricing: boolean; canImport: boolean; canImportInvoice?: boolean; canManageOutlets: boolean;
  canDeleteRecords?: boolean; canViewActivity?: boolean; canViewReports?: boolean; canVerify?: boolean; canStocktake?: boolean; canCount?: boolean;
}
/** deletableKinds: which set-up records this person may delete (or ask to delete). Missing on an older saved session, hence optional. */
export interface Me { id: string; name: string; role: string; policy: Policy; deletableKinds?: string[] }

const ME = "wh_me";
const stored = (): Me | null => { try { return JSON.parse(localStorage.getItem(ME) || "null"); } catch { return null; } };
const keep = (me: Me | null) => { try { me ? localStorage.setItem(ME, JSON.stringify(me)) : localStorage.removeItem(ME); } catch { /* ignore */ } };

interface S {
  me: Me | null; ready: boolean; loading: boolean;
  boot: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

export const useAuth = create<S>((set) => ({
  me: null, ready: false, loading: false,
  boot: async () => {
    if (!tokens.access && !tokens.refresh) { set({ ready: true, me: null }); return; }
    // Show the app straight away from what this device remembers, then confirm quietly in the background.
    const cached = stored();
    if (cached && tokens.uid === cached.id) set({ me: cached, ready: true });
    try {
      const me = await get<Me>(wh("/me"));
      tokens.setUser(me.id); keep(me); set({ me, ready: true });
    } catch (e) {
      // Only a real "not signed in" ends the session. A slow or unreachable server must not log anyone out.
      if (isAuthFailure(e)) { tokens.clear(); keep(null); set({ me: null, ready: true }); }
      else set({ me: cached, ready: true });
    }
  },
  login: async (email, password) => {
    set({ loading: true });
    try {
      // `app` makes the server refuse anyone without warehouse access and gives this app its own session.
      const d = await post<{ accessToken: string; refreshToken: string }>("/auth/login", { email, password, app: "WAREHOUSE" });
      tokens.set(d.accessToken, d.refreshToken);
      const me = await get<Me>(wh("/me"));
      tokens.setUser(me.id); keep(me); set({ me, ready: true });
    } finally { set({ loading: false }); }
  },
  logout: async () => {
    try { await api.post("/auth/logout", { app: "WAREHOUSE" }); } catch { /* the token may already be dead */ }
    bustCache(); tokens.clear(); keep(null); set({ me: null });
  },
}));
