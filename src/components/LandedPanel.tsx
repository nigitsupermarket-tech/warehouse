"use client";
import { useMemo } from "react";
import { computeLandedCost, AllocMethod } from "@/lib/landedCost";
import { money, naira, pct, qty } from "@/lib/format";
import { Badge, Card, Table, Td } from "@/components/ui";
import { POItem, POSurcharge } from "@/lib/types";

const METHOD_NOTE: Record<string, string> = { WEIGHT: "Weight pro-rata", VALUE: "Value pro-rata", VOLUME: "Volume pro-rata", PER_UNIT: "Per piece", PER_PACK: "Per pack", EQUAL: "Split equally" };

/** The "Landed Cost" screen: FOB → surcharges → true cost → suggested price → margin. Pure display of computeLandedCost. */
export function LandedPanel({ items, surcharges, rate, currency, markupPct, currentPrices, symbol, rateOf }:
  { items: POItem[]; surcharges: POSurcharge[]; rate: number; currency: string; markupPct: number; currentPrices?: Record<string, number>; symbol?: string; rateOf?: (currency: string) => number | undefined }) {
  const r = useMemo(() => computeLandedCost({
    items: items.map((i, idx) => ({ key: String(idx), pieces: i.unitQty * i.piecesPerUnit, unitCost: i.unitCost, piecesPerUnit: i.piecesPerUnit, weightKg: i.weightKg ?? undefined, volumeCbm: i.volumeCbm ?? undefined, currentPrice: currentPrices?.[i.productId], currency: i.currency || currency, rate: i.rateNgn ?? (i.currency && i.currency !== currency ? rateOf?.(i.currency) : undefined) })),
    rate: rate || 0, currency,
    surcharges: surcharges.map((s) => ({ name: s.name, method: s.method as AllocMethod, amountNgn: s.amountNgn })),
    pricing: { markupPct, roundTo: 10 },
  }), [items, surcharges, rate, currency, markupPct, currentPrices, rateOf]);

  const t = r.totals;
  const bySurcharge = surcharges.filter((s) => s.amountNgn > 0);
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4"><p className="label">PO base (FOB)</p><p className="mt-1 text-xl font-bold num">{naira(t.fobNgn)}</p><p className="text-xs text-ink-variant">{Object.keys(t.fobByCurrency ?? {}).filter((c) => c !== "NGN").length ? Object.entries(t.fobByCurrency ?? {}).filter(([c]) => c !== "NGN").map(([c, v]) => `${money(v as number, c)}`).join(" + ") + " converted at each line's rate" : "Naira invoice"}</p></Card>
        <Card className="p-4"><p className="label">Allocated surcharges</p><p className="mt-1 text-xl font-bold num text-primary">+{naira(t.surchargeNgn)}</p><p className="text-xs text-ink-variant">{bySurcharge.length} cost line(s)</p></Card>
        <Card className="p-4"><p className="label">Landed total</p><p className="mt-1 text-xl font-bold num">{naira(t.landedNgn)}</p><p className="text-xs text-ink-variant">+{pct(t.upliftPct, 2)} over FOB</p></Card>
        <Card className="p-4"><p className="label">Pieces</p><p className="mt-1 text-xl font-bold num">{qty(t.pieces)}</p><p className="text-xs text-ink-variant">Avg overhead {naira(t.avgOverheadPerPiece)} / piece</p></Card>
      </div>
      {bySurcharge.length > 0 && (
        <Card className="p-4">
          <div className="flex h-2 overflow-hidden rounded-full bg-surface-container">
            {bySurcharge.map((s, i) => <div key={i} style={{ width: `${(s.amountNgn / (t.surchargeNgn || 1)) * 100}%`, opacity: 1 - i * 0.14 }} className="bg-primary" title={s.name} />)}
          </div>
          <div className="mt-3 grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-4">
            {bySurcharge.map((s, i) => <div key={i}><p className="font-medium">{s.name}</p><p className="num">{naira(s.amountNgn)} <span className="text-xs text-outline">({pct((s.amountNgn / (t.surchargeNgn || 1)) * 100, 0)})</span></p><p className="text-xs text-outline">{METHOD_NOTE[s.method] ?? s.method}</p></div>)}
          </div>
        </Card>
      )}
      <Card>
        <Table head={["Product", { t: "Order", right: true }, { t: "Supplier cost / pc", right: true }, { t: "Surcharge / pc", right: true }, { t: "True cost / pc", right: true }, { t: "True cost / unit", right: true }, { t: "Suggested price", right: true }, { t: "Margin", right: true }]} empty={!items.length}>
          {items.map((i, idx) => {
            const l = r.lines[idx];
            const m = l.marginPct;
            return (
              <tr key={idx}>
                <Td><span className="font-medium">{i.name}</span><span className="block text-xs text-outline">{i.sku}</span></Td>
                <Td right>{qty(i.unitQty)} {i.unitName}<span className="block text-xs text-outline">{qty(l.pieces)} pcs</span></Td>
                <Td right>{naira(l.fobPerPiece)}</Td><Td right className="text-primary">+{naira(l.allocatedPerPiece)}</Td>
                <Td right className="font-semibold">{naira(l.landedPerPiece)}</Td><Td right>{naira(l.landedPerUnit)}<span className="block text-xs text-outline">/ {i.unitName}</span></Td>
                <Td right className="font-semibold">{naira(l.suggestedPrice)}</Td>
                <Td right>{m == null ? "—" : <Badge tone={m < 15 ? "red" : "green"}>{pct(m)}</Badge>}</Td>
              </tr>
            );
          })}
        </Table>
      </Card>
    </div>
  );
}
