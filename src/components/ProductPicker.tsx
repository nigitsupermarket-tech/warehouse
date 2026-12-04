"use client";
import { useEffect, useRef, useState } from "react";
import { Search } from "lucide-react";
import { get, wh } from "@/lib/api";
import { Input } from "@/components/ui";

export interface ProductHit { id: string; name: string; sku: string; price?: number; warehouseStock?: number }

export function ProductPicker({ onPick, placeholder = "Search product, SKU or barcode…" }: { onPick: (p: ProductHit) => void; placeholder?: string }) {
  const [q, setQ] = useState(""); const [hits, setHits] = useState<ProductHit[]>([]); const [open, setOpen] = useState(false);
  const seq = useRef(0);
  useEffect(() => {
    if (q.trim().length < 2) { setHits([]); return; }
    const my = ++seq.current;
    const t = setTimeout(() => { get<ProductHit[]>(wh("/products"), { q }).then((r) => my === seq.current && setHits(r)).catch(() => {}); }, 250);
    return () => clearTimeout(t);
  }, [q]);
  return (
    <div className="relative no-print">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-outline" />
      <Input className="pl-9" value={q} placeholder={placeholder} onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)} />
      {open && hits.length > 0 && (
        <ul className="absolute z-20 mt-1 max-h-64 w-full overflow-auto rounded-lg border border-line/50 bg-card shadow-lg">
          {hits.map((h) => (
            <li key={h.id}><button type="button" className="flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-surface-low" onMouseDown={() => { onPick(h); setQ(""); setHits([]); }}>
              <span><span className="font-medium">{h.name}</span><span className="ml-2 text-xs text-outline">{h.sku}</span></span>
              <span className="text-xs text-outline">In warehouse: {h.warehouseStock ?? 0}</span>
            </button></li>
          ))}
        </ul>
      )}
    </div>
  );
}
