"use client";
import { ShoppingBag } from "lucide-react";
import { useSite } from "@/lib/useSite";

/** Same mark as the supermarket admin: green square + name. `text` is the text wordmark used on the login card. */
export function LogoMark({ sub = "Warehouse" }: { sub?: string }) {
  const site = useSite();
  return (
    <div className="flex items-center gap-2.5">
      {site.logo
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={site.logo} alt={site.name} className="h-9 w-9 rounded-lg object-contain" />
        : <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600 text-white"><ShoppingBag className="h-5 w-5" /></div>}
      <div className="leading-tight"><p className="text-sm font-bold text-gray-900">{site.name}</p><p className="text-[11px] text-gray-500">{sub}</p></div>
    </div>
  );
}

export function LogoText() {
  const site = useSite();
  if (site.logo) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={site.logo} alt={site.name} className="mx-auto h-12 object-contain" />;
  }
  const n = site.name; const cut = n.toLowerCase().endsWith("triple") ? n.length - 6 : n.length;
  return <span className="text-3xl font-bold tracking-tight"><span className="text-brand-700">{n.slice(0, cut)}</span><span className="text-gold-500">{n.slice(cut)}</span></span>;
}
