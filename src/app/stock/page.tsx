"use client";
import { useSettings } from "@/lib/useSettings";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Download, Filter, MoveRight, Search, X } from "lucide-react";
import { download, get, getPage, post, wh, MASTER_TTL } from "@/lib/api";
import { useLoad } from "@/lib/useLoad";
import { useStored } from "@/lib/useStored";
import { useAuth } from "@/store/auth";
import { toast } from "@/store/toast";
import { friendlyError } from "@/lib/errors";
import { outcome, qsOf, binCode } from "@/lib/outcome";
import { fmtDate, naira, qty } from "@/lib/format";
import type { Batch, Location } from "@/lib/types";
import { BinSelect } from "@/components/Stockbits";
import { Badge, Button, Card, ErrorBox, Field, Input, Modal, PageHeader, Select, Spinner, Table, Td } from "@/components/ui";

interface Row { productId: string; sku: string; productName: string; qty: number; value?: number; batches: number }
const BLANK = { q: "", locationId: "", shelf: "", line: "", binId: "", unplaced: false, status: "", expiry: "", minQty: "", maxQty: "", sort: "name", dir: "asc", view: "batches", page: 1 };

function StockPage() {
  const pol = useAuth((s) => s.me!.policy);
  const url = useSearchParams();
  const { shelving } = useSettings();
  const [f, setF, reset] = useStored("stock-filters", BLANK);
  const [more, setMore] = useState(false);
  const [mv, setMv] = useState<Batch | null>(null); const [mvQty, setMvQty] = useState(""); const [mvBin, setMvBin] = useState(""); const [busy, setBusy] = useState(false);
  // A link from the shelves page (…/stock/?binId=) overrides the saved filters once.
  useEffect(() => { const b = url.get("binId"); if (b) setF({ ...BLANK, binId: b }); }, [url]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (p: Partial<typeof BLANK>) => setF({ ...f, page: 1, ...p });
  const params = { q: f.q, locationId: f.locationId, shelf: shelving ? f.shelf : "", line: shelving ? f.line : "", binId: shelving ? f.binId : "", unplaced: shelving && f.unplaced, status: f.status, expiry: f.expiry, minQty: f.minQty, maxQty: f.maxQty };
  const key = qsOf(params);

  const lookups = useLoad(() => get<Location[]>(wh("/locations"), undefined, { ttl: MASTER_TTL }).then((l) => l.filter((x) => x.isActive)));
  const summary = useLoad(() => (f.view === "products" ? get<Row[]>(wh(`/stock?${key}`)) : Promise.resolve(null as Row[] | null)), [key, f.view]);
  const list = useLoad(() => (f.view === "batches" ? getPage<Batch[]>(wh(`/batches?${key}&sort=${f.sort}&dir=${f.dir}&page=${f.page}&limit=50`)) : Promise.resolve(null)), [key, f.sort, f.dir, f.page, f.view]);
  const active = Object.entries(params).filter(([, v]) => v !== "" && v !== false).length;
  const hasValue = (summary.data ?? []).some((r) => r.value !== undefined);
  const meta = list.data?.meta; const batches = list.data?.data ?? [];
  const where = useMemo(() => (f.view === "batches" ? list : summary), [f.view, list, summary]);

  const relocate = async () => {
    if (!mv) return;
    if (!mvBin) return toast.err("Choose the shelf and line to move it to");
    const n = Number(mvQty || mv.qty);
    if (!(n > 0) || n > mv.qty) return toast.err(`Enter a number of pieces between 1 and ${qty(mv.qty)}`);
    setBusy(true);
    try {
      const o = outcome(await post(wh("/relocations"), { batchId: mv.id, qty: n, toBinId: mvBin }), "Moved", "Move sent to an admin");
      toast.ok(o.text); setMv(null); list.reload();
    } catch (e) { toast.err(friendlyError(e)); } finally { setBusy(false); }
  };
  const exportIt = (format: "xlsx" | "csv") => download(wh("/export/stock"), { ...params, format }, `stock-on-hand.${format}`).catch((e) => toast.err(friendlyError(e)));

  return (
    <>
      <PageHeader crumb="Warehouse & Stock" title="Stock on hand" sub="Everything in the warehouse, by product or by batch with its exact shelf and line. Goods reach the store only through an approved stock invoice."
        actions={<><Button variant="ghost" onClick={() => exportIt("xlsx")}><Download className="h-4 w-4" />Excel</Button><Button variant="ghost" onClick={() => exportIt("csv")}>CSV</Button></>} />
      <Card>
        <div className="space-y-3 border-b border-gray-100 p-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-56 flex-1"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <Input className="pl-9" placeholder={shelving ? "Search product, SKU, batch, shelf (e.g. A-3)…" : "Search product, SKU or batch…"} value={f.q} onChange={(e) => set({ q: e.target.value })} /></div>
            <Select className="!w-auto" value={f.locationId} onChange={(e) => set({ locationId: e.target.value, binId: "" })}><option value="">All locations</option>{lookups.data?.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</Select>
            <Button variant={more || active > 1 ? "soft" : "ghost"} onClick={() => setMore(!more)}><Filter className="h-4 w-4" />Advanced{active ? ` (${active})` : ""}</Button>
            <div className="flex rounded-xl border border-gray-200 p-0.5 text-sm">
              {([["batches", "By batch"], ["products", "By product"]] as const).map(([v, l]) => <button key={v} onClick={() => set({ view: v })} className={`rounded-lg px-3 py-1.5 font-medium ${f.view === v ? "bg-brand-600 text-white" : "text-gray-600"}`}>{l}</button>)}
            </div>
          </div>
          {more && (
            <div className="grid gap-3 rounded-xl bg-gray-50 p-3 sm:grid-cols-2 lg:grid-cols-4">
              {shelving && <>
                <Field label="Shelf"><Input placeholder="A" value={f.shelf} onChange={(e) => set({ shelf: e.target.value })} /></Field>
                <Field label="Line"><Input placeholder="3" value={f.line} onChange={(e) => set({ line: e.target.value })} /></Field>
                <Field label="Placement"><Select value={f.unplaced ? "no" : "any"} onChange={(e) => set({ unplaced: e.target.value === "no" })}><option value="any">Any</option><option value="no">Not on a shelf yet</option></Select></Field>
              </>}
              <Field label="Status"><Select value={f.status} onChange={(e) => set({ status: e.target.value })}><option value="">Usable &amp; held</option><option value="ACTIVE">Active</option><option value="QUARANTINE">Quarantine</option><option value="DAMAGED">Damaged</option></Select></Field>
              <Field label="Expiry"><Select value={f.expiry} onChange={(e) => set({ expiry: e.target.value })}><option value="">Any</option><option value="expired">Expired</option><option value="soon">Expiring soon</option><option value="none">No expiry</option></Select></Field>
              <Field label="At least (pieces)"><Input type="number" min={0} value={f.minQty} onChange={(e) => set({ minQty: e.target.value })} /></Field>
              <Field label="At most (pieces)"><Input type="number" min={0} value={f.maxQty} onChange={(e) => set({ maxQty: e.target.value })} /></Field>
              <Field label="Sort"><div className="flex gap-2"><Select value={f.sort} onChange={(e) => set({ sort: e.target.value })}><option value="name">Product</option><option value="expiry">Expiry</option><option value="qty">Quantity</option><option value="location">Location / shelf</option><option value="received">Received</option></Select>
                <Select className="!w-24" value={f.dir} onChange={(e) => set({ dir: e.target.value })}><option value="asc">↑</option><option value="desc">↓</option></Select></div></Field>
              <div className="sm:col-span-2 lg:col-span-4"><button className="inline-flex items-center gap-1 text-sm font-medium text-brand-700 hover:underline" onClick={reset}><X className="h-4 w-4" />Clear all filters</button></div>
            </div>
          )}
          {f.binId && <p className="text-sm text-gray-600">Showing one shelf/line only. <button className="font-medium text-brand-700 hover:underline" onClick={() => set({ binId: "" })}>Show all</button></p>}
        </div>
        {where.loading && !where.data ? <Spinner /> : where.error ? <div className="p-4"><ErrorBox text={where.error} retry={where.reload} /></div> : f.view === "products" ? (
          <Table head={["Product", "SKU", { t: "Batches", right: true }, { t: "Pieces", right: true }, ...(hasValue ? [{ t: "Value (landed)", right: true }] : [])]} empty={!summary.data?.length}>
            {(summary.data ?? []).map((r) => <tr key={r.productId}><Td className="font-medium">{r.productName}</Td><Td className="text-outline">{r.sku}</Td><Td right>{r.batches}</Td><Td right className="font-semibold">{qty(r.qty)}</Td>{hasValue && <Td right>{naira(r.value)}</Td>}</tr>)}
          </Table>
        ) : (
          <>
            <Table head={["Product", "Batch", "Location", ...(shelving ? ["Shelf / line"] : []), { t: "Pieces", right: true }, "Expiry", ...(shelving ? [""] : [])]} empty={!batches.length}>
              {batches.map((b) => (
                <tr key={b.id}>
                  <Td><span className="font-medium">{b.productName}</span><span className="block text-xs text-outline">{b.sku}</span></Td>
                  <Td className="num">{b.batchNo}{b.status !== "ACTIVE" && <> <Badge tone="amber">{b.status}</Badge></>}</Td>
                  <Td>{b.locationName}</Td>
                  {shelving && <Td>{b.shelf ? <Badge tone="green">{binCode(b.shelf, b.line)}</Badge> : <span className="text-outline">Not placed</span>}</Td>}
                  <Td right className="font-semibold">{qty(b.qty)}</Td>
                  <Td className="whitespace-nowrap">{b.expiryDate ? fmtDate(b.expiryDate) : "—"}</Td>
                  {shelving && <Td className="text-right">{pol.canMoveStock && <Button size="sm" variant="ghost" onClick={() => { setMv(b); setMvQty(""); setMvBin(""); }}><MoveRight className="h-3.5 w-3.5" />Shelf</Button>}</Td>}
                </tr>
              ))}
            </Table>
            {meta && <div className="flex items-center justify-between border-t border-gray-100 px-4 py-3 text-sm text-gray-600">
              <span>{meta.total.toLocaleString()} batches · {qty(meta.pieces)} pieces</span>
              <span className="flex items-center gap-2"><Button size="sm" variant="ghost" disabled={f.page <= 1} onClick={() => setF({ ...f, page: f.page - 1 })}>Previous</Button>Page {meta.page} of {meta.pages}<Button size="sm" variant="ghost" disabled={f.page >= meta.pages} onClick={() => setF({ ...f, page: f.page + 1 })}>Next</Button></span>
            </div>}
          </>
        )}
      </Card>
      <Modal open={!!mv} onClose={() => setMv(null)} title="Move to another shelf / line" footer={<><Button variant="ghost" onClick={() => setMv(null)}>Cancel</Button><Button loading={busy} onClick={relocate}>Move</Button></>}>
        {mv && <div className="space-y-4">
          <p className="text-sm"><b>{mv.productName}</b> · batch {mv.batchNo}<br /><span className="text-outline">{qty(mv.qty)} pieces at {mv.locationName}, now {mv.shelf ? binCode(mv.shelf, mv.line) : "not placed"}</span></p>
          <Field label="New shelf / line"><BinSelect locationId={mv.locationId} value={mvBin} onChange={setMvBin} blank="Choose…" onlyKnown /></Field>
          <Field label="Pieces to move" hint={`Leave blank to move all ${qty(mv.qty)}`}><Input type="number" min={1} max={mv.qty} value={mvQty} onChange={(e) => setMvQty(e.target.value)} /></Field>
        </div>}
      </Modal>
    </>
  );
}
export default function Stock() { return <Suspense><StockPage /></Suspense>; }
