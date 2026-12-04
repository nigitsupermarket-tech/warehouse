"use client";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Download } from "lucide-react";
import { download, get, post, put, wh } from "@/lib/api";
import { outcome } from "@/lib/outcome";
import { useLoad } from "@/lib/useLoad";
import { friendlyError } from "@/lib/errors";
import { useAuth } from "@/store/auth";
import { toast } from "@/store/toast";
import { qty } from "@/lib/format";
import { Stocktake, StocktakeLine } from "@/lib/types";
import { ProductPicker } from "@/components/ProductPicker";
import { Badge, Button, Card, ErrorBox, Field, Input, Modal, PageHeader, Select, Spinner, StatusBadge } from "@/components/ui";

const KIND: Record<string, { label: string; tone: "green" | "red" | "amber" | "blue" | "gray" }> = { MATCH: { label: "Matches", tone: "green" }, SHORT: { label: "Short", tone: "red" }, MISSING: { label: "Missing", tone: "red" }, EXCESS: { label: "Excess", tone: "amber" }, UNEXPECTED: { label: "Not on books", tone: "blue" }, UNCOUNTED: { label: "Not counted", tone: "gray" } };

function View() {
  const id = useSearchParams().get("id") ?? "";
  const me = useAuth((s) => s.me)!; const pol = me.policy;
  const { data: st, loading, error, reload } = useLoad(() => get<Stocktake>(wh(`/stocktakes/${id}`)), [id]);
  const [busy, setBusy] = useState(false); const [vals, setVals] = useState<Record<string, string>>({}); const [expl, setExpl] = useState<Record<string, string>>({});
  const [add, setAdd] = useState(false); const [nf, setNf] = useState({ productId: "", productName: "", batchNo: "", countedQty: "", explanation: "" });
  const [onlyDiff, setOnlyDiff] = useState(false);
  if (loading && !st) return <Spinner />;
  if (error || !st) return <ErrorBox text={error ?? "Not found"} retry={reload} />;
  const counting = st.status === "COUNTING"; const reviewing = st.status === "SUBMITTED";
  const run = async (fn: () => Promise<any>, ok: (r: any) => string) => { setBusy(true); try { const r = await fn(); toast.ok(ok(r)); await reload(); } catch (e) { toast.err(friendlyError(e)); } finally { setBusy(false); } };
  const lines = (st.lines ?? []).filter((l) => !onlyDiff || (l.kind && l.kind !== "MATCH"));
  const saveCount = (l: StocktakeLine) => vals[l.id] !== undefined && run(() => put(wh(`/stocktakes/${st.id}/lines/${l.id}`), { countedQty: Number(vals[l.id]) }), () => "Saved");
  const saveWhy = (l: StocktakeLine) => run(() => put(wh(`/stocktakes/${st.id}/lines/${l.id}/review`), { explanation: expl[l.id] ?? l.explanation ?? "" }), () => "Explanation saved");
  const s = st.summary;
  return (
    <>
      <PageHeader crumb="Warehouse & Stock" title={`Stocktake ${st.number}`} sub={`${st.locationName} · started by ${st.createdByName}${st.assignedToNames?.length ? ` · counting: ${st.assignedToNames.join(", ")}` : ""}`}
        actions={<><StatusBadge s={st.status} />{!counting && pol.canStocktake && <Button variant="ghost" onClick={() => download(wh(`/stocktakes/${st.id}/export`), {}, `${st.number}.csv`).catch((e) => toast.err(friendlyError(e)))}><Download className="h-4 w-4" />Export</Button>}
          {counting && <Button loading={busy} onClick={() => run(() => post(wh(`/stocktakes/${st.id}/submit`)), () => "Count handed in")}>Hand in count</Button>}
          {reviewing && pol.canStocktake && <Button loading={busy} onClick={() => run(() => post(wh(`/stocktakes/${st.id}/request-approval`)), (r) => outcome(r, "Adjustments applied", "Sent to the owner for approval").text)}>Send for approval</Button>}
          {["COUNTING", "SUBMITTED"].includes(st.status) && pol.canStocktake && <Button variant="ghost" onClick={() => confirm("Cancel this stocktake? Stock is not changed.") && run(() => post(wh(`/stocktakes/${st.id}/cancel`)), () => "Cancelled")}>Cancel</Button>}</>} />
      {counting && st.blind && <p className="mb-4 rounded-lg bg-blue-50 px-3 py-2 text-sm text-blue-800">Blind count: the quantity the system expects is hidden. Count what you see and enter 0 for anything you cannot find.</p>}
      {s && <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-5">{[["Lines", s.lines], ["Matched", s.matched], ["Short / missing", s.short + s.missing], ["Excess / not on books", s.excess + s.unexpected], ["Net pieces", s.netVariance]].map(([k, v]) => <Card key={String(k)} className="p-3"><p className="label">{k}</p><p className="text-xl font-bold">{String(v)}</p></Card>)}</div>}
      {s?.movedDuringCount > 0 && <p className="mb-4 rounded-lg bg-amber-soft px-3 py-2 text-sm text-amber-ink">{s.movedDuringCount} line(s) had stock move while counting. Variance is measured against the balance now, and the movement is shown on each line.</p>}
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/40 px-4 py-3">{!counting ? <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={onlyDiff} onChange={(e) => setOnlyDiff(e.target.checked)} />Only differences</label> : <span />}
          {counting && <Button size="sm" variant="ghost" onClick={() => setAdd(true)}>Found something not on the list</Button>}</div>
        <div className="overflow-x-auto"><table className="w-full text-sm"><thead className="bg-surface-low text-left text-xs text-outline"><tr>{["Product", "Batch", "Location", ...(st.canSeeExpected ? ["System"] : []), "Physical", ...(st.canSeeExpected ? ["Variance"] : []), "Explanation", "Status"].map((h) => <th key={h} className="px-3 py-2 font-medium">{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-line/30">{lines.map((l) => {
            const k = l.kind ? KIND[l.kind] : undefined;
            return (<tr key={l.id}>
              <td className="px-3 py-2"><b>{l.productName}</b><span className="block text-xs text-outline">{l.sku}{l.shelf ? ` · ${l.shelf}-${l.line}` : ""}</span></td><td className="px-3 py-2">{l.batchNo || "—"}</td><td className="px-3 py-2">{st.locationName}</td>
              {st.canSeeExpected && <td className="px-3 py-2">{qty(l.liveQty ?? 0)}{!!l.movedDuringCount && <span className="block text-xs text-amber-700">moved {l.movedDuringCount > 0 ? "+" : ""}{qty(l.movedDuringCount)}</span>}</td>}
              <td className="px-3 py-2">{counting ? <Input className="!w-24" type="number" min="0" value={vals[l.id] ?? (l.countedQty ?? "")} onChange={(e) => setVals({ ...vals, [l.id]: e.target.value })} onBlur={() => saveCount(l)} /> : reviewing && pol.canStocktake ? <Input className="!w-24" type="number" min="0" defaultValue={l.countedQty ?? ""} onBlur={(e) => e.target.value !== String(l.countedQty) && run(() => put(wh(`/stocktakes/${st.id}/lines/${l.id}/review`), { recount: Number(e.target.value) }), () => "Recounted")} /> : l.countedQty ?? "—"}</td>
              {st.canSeeExpected && <td className={`px-3 py-2 font-semibold ${(l.variance ?? 0) < 0 ? "text-error" : (l.variance ?? 0) > 0 ? "text-amber-700" : ""}`}>{(l.variance ?? 0) > 0 ? "+" : ""}{qty(l.variance ?? 0)}</td>}
              <td className="px-3 py-2">{reviewing && pol.canStocktake && l.kind && l.kind !== "MATCH" ? <Input value={expl[l.id] ?? l.explanation ?? ""} placeholder="Why?" onChange={(e) => setExpl({ ...expl, [l.id]: e.target.value })} onBlur={() => saveWhy(l)} /> : counting && l.unexpected ? l.explanation : l.explanation ?? "—"}</td>
              <td className="px-3 py-2">{k ? <Badge tone={k.tone}>{k.label}</Badge> : l.countedQty != null ? <Badge tone="green">Counted</Badge> : <Badge>To count</Badge>}</td></tr>);
          })}</tbody></table></div>
      </Card>
      <Modal open={add} onClose={() => setAdd(false)} title="Found something not on the list" footer={<><Button variant="ghost" onClick={() => setAdd(false)}>Cancel</Button><Button loading={busy} onClick={() => run(() => post(wh(`/stocktakes/${st.id}/unexpected`), { productId: nf.productId, batchNo: nf.batchNo, countedQty: Number(nf.countedQty), explanation: nf.explanation }), () => "Added").then(() => setAdd(false))}>Add</Button></>}>
        <div className="space-y-3"><Field label="Product">{nf.productId ? <p className="text-sm font-medium">{nf.productName} <button type="button" className="text-xs text-primary underline" onClick={() => setNf({ ...nf, productId: "", productName: "" })}>change</button></p> : <ProductPicker onPick={(p) => setNf({ ...nf, productId: p.id, productName: p.name })} />}</Field>
          <Field label="Batch / lot (if shown)"><Input value={nf.batchNo} onChange={(e) => setNf({ ...nf, batchNo: e.target.value })} /></Field>
          <Field label="How many found"><Input type="number" min="0" value={nf.countedQty} onChange={(e) => setNf({ ...nf, countedQty: e.target.value })} /></Field>
          <Field label="Where / why"><Input value={nf.explanation} onChange={(e) => setNf({ ...nf, explanation: e.target.value })} /></Field></div>
      </Modal>
    </>
  );
}
export default function Page() { return <Suspense fallback={<Spinner />}><View /></Suspense>; }
