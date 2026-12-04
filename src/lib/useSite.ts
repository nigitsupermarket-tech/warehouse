"use client";
import { useEffect, useState } from "react";
import axios from "axios";
import { API_URL } from "./api";
import { DEFAULT_SITE, Site, siteFrom } from "./site";

const KEY = "wh_site", TTL = 10 * 60_000;
const read = (): { t: number; v: Site } | null => { try { return JSON.parse(localStorage.getItem(KEY) || "null"); } catch { return null; } };

function paint(s: Site) {
  if (s.favicon) {
    const all = Array.from(document.querySelectorAll<HTMLLinkElement>("link[rel='icon']"));
    const l = all[0] ?? Object.assign(document.createElement("link"), { rel: "icon" });
    all.slice(1).forEach((x) => x.remove()); // the built-in .ico/.svg pair must not override the brand favicon
    if (!l.parentNode) document.head.appendChild(l);
    l.removeAttribute("type"); l.removeAttribute("sizes"); l.href = s.favicon;
  }
  if (s.primary) document.documentElement.style.setProperty("--color-primary", s.primary);
  document.title = `${s.name} Warehouse`;
}

/** Site name/logo/favicon/colour from the store's public settings (cached 10 min in localStorage). */
export function useSite(): Site {
  const [site, setSite] = useState<Site>(DEFAULT_SITE);
  useEffect(() => {
    const c = read();
    if (c) { setSite(c.v); paint(c.v); }
    if (c && Date.now() - c.t < TTL) return;
    let alive = true;
    axios.get(`${API_URL}/settings`, { timeout: 15000 }).then((r) => {
      const v = siteFrom(r.data);
      try { localStorage.setItem(KEY, JSON.stringify({ t: Date.now(), v })); } catch { /* ignore */ }
      if (alive) { setSite(v); paint(v); }
    }).catch(() => {});
    return () => { alive = false; };
  }, []);
  return site;
}
