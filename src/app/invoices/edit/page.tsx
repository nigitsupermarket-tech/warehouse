"use client";
import { Credit } from "@/components/Credit";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { get, post, put, wh, MASTER_TTL } from "@/lib/api";
import { useAuth } from "@/store/auth";
import { OutletQuick } from "@/components/QuickCreate";
import { useLoad } from "@/lib/useLoad";
import { friendlyError } from "@/lib/errors";
import { toast } from "@/store/toast";
import { naira, qty } from "@/lib/format";
import { Batch, InvItem, Invoice, Location, Outlet, Settings, Unit } from "@/lib/types";
import { ProductPicker } from "@/components/ProductPicker";
import { Upload } from "@/components/Upload";
import { Button, Card, ErrorBox, Field, Input, PageHeader, Select, Spinner, Textarea } from "@/components/ui";

const num = (v: any) => (v === "" || v == null ? 0 : Number(v));

function Editor() {
  const id = useSearchParams().get("id"); const router = useRouter();
  const ref = useLoad(async () => ({
    locations: (await get<Location[]>(wh("/locations"), undefined, { ttl: MASTER_TTL })).filter((l) => l.isActive), units: (await get<Unit[]>(wh("/units"), undefined, { ttl: MASTER_TTL })).filter((u) => u.isActive),
    outlets: (await get<Outlet[]>(wh("/outlets"), undefined, { ttl: MASTER_TTL })).filter((o) => o.isActive),
    settings: await get<Settings>(wh("/settings"), undefined, { ttl: MASTER_TTL }), inv: id ? await get<Invoice>(wh(`/invoices/${id}`)) : null,
  }), [id]);
  const canAddOutlet = useAuth((s) => s.me!.policy.canManageOutlets);
  const [outletId, setOutletId] = useState(""); const [toName, setToName] = useState(""); const [newOutlet, setNewOutlet] = useState(false); const [added, setAdded] = useState<Outlet[]>([]);
  const [from, setFrom] = useState(""); const [unitDisplay, setUnitDisplay] = useState<"ITEM" | "GROUP">("ITEM");
  const [items, setItems] = useState<InvItem[]>([]); const [notes, setNotes] = useState(""); const [att, setAtt] = useState<string[]>([]); const [saving, setSaving] = useState(false);
  const [avail, setAvail] = useState<Record<string, number>>({});
  const d = ref.data;

  useEffect(() => {
    if (!d) return;
    if (d.inv) { setFrom(d.inv.fromLocationId); setToName(d.inv.toName); setOutletId(d.inv.outletId ?? d.outlets.find((o) => o.name === d.inv!.toName)?.id ?? ""); setUnitDisplay(d.inv.unitDisplay); setItems(d.inv.items); setNotes(d.inv.notes ?? ""); setAtt(d.inv.attachmentIds ?? []); }
    else { if (d.locations[0]) setFrom((f) => f || d.locations[0].id); const sm = d.outlets.find((o) => o.type === "SUPERMARKET"); if (sm) { setOutletId((o) => o || sm.id); setToName((n) => n || sm.name); } }
  }, [d]);
  useEffect(() => {
    if (!from) return;
    get<Batch[]>(wh("/batches"), { locationId: from }).then((bs) => { const m: Record<string, number> = {}; bs.filter((b) => b.status === "ACTIVE").forEach((b) => (m[b.productId] = (m[b.productId] ?? 0) + b.qty)); setAvail(m); }).catch(() => {});
  }, [from]);

  if (ref.loading && !d) return <Spinner />;
  if (ref.error || !d) return <ErrorBox text={ref.error ?? "Could not load"} retry={ref.reload} />;

  const outlets = [...d.outlets, ...added.filter((a) => !d.outlets.some((o) => o.id === a.id))];
  const patch = (i: number, p: Partial<InvItem>) => setItems((a) => a.map((x, k) => { if (k !== i) return x; const n = { ...x, ...p }; n.pieces = n.unitQty * n.piecesPerUnit; n.lineTotal = Math.round(n.pieces * n.unitPrice * 100) / 100; return n; }));
  const total = items.reduce((s, i) => s + i.lineTotal, 0);
  const over = items.filter((i) => i.pieces > (avail[i.productId] ?? 0));

  const save = async () => {
    if (!from) return toast.err("Choose the location goods leave from");
    if (!items.length) return toast.err("Add at least one product");
    setSaving(true);
    try {
      if (!outletId && !toName.trim()) return toast.err("Choose who the goods are for");
      const body = { fromLocationId: from, outletId: outletId || undefined, toName, unitDisplay, items, notes, attachmentIds: att };
      const inv = id ? await put<Invoice>(wh(`/invoices/${id}`), body) : await post<Invoice>(wh("/invoices"), body);
      toast.ok("Invoice saved"); router.push(`/invoices/view/?id=${inv.id}`);
    } catch (e) { toast.err(friendlyError(e)); } finally { setSaving(false); }
  };

  return (
    <>
      <PageHeader crumb="To the Store" title={id ? "Edit invoice" : "New store invoice"} sub="List what is leaving the warehouse for the shop. Nothing moves until an admin approves it."
        actions={<><Button variant="ghost" onClick={() => router.back()}>Cancel</Button><Button loading={saving} onClick={save}>Save draft</Button></>} />
      <Card className="mb-6 grid gap-4 p-5 sm:grid-cols-3">
        <Field label="Goods leave from"><Select value={from} disabled={items.length > 0} onChange={(e) => setFrom(e.target.value)}>{d.locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</Select></Field>
        <Field label="Deliver to" hint={outlets.find((o) => o.id === outletId)?.type === "SUPERMARKET" ? "Approving adds this stock to the store" : outletId ? "Recorded as stock leaving the warehouse" : undefined}>
          <div className="flex gap-2"><Select value={outletId} onChange={(e) => { setOutletId(e.target.value); setToName(outlets.find((o) => o.id === e.target.value)?.name ?? toName); }}>
            <option value="">{toName && !outletId ? `${toName} (typed)` : "Select customer…"}</option>{outlets.map((o) => <option key={o.id} value={o.id}>{o.name} · {o.type.toLowerCase()}</option>)}</Select>
            {canAddOutlet && <Button variant="soft" className="shrink-0" onClick={() => setNewOutlet(true)} aria-label="New customer"><Plus className="h-4 w-4" /></Button>}</div></Field>
        <Field label="Units on the printed invoice"><Select value={unitDisplay} onChange={(e) => setUnitDisplay(e.target.value as any)}><option value="ITEM">Item by item</option><option value="GROUP">Grouped by unit type</option></Select></Field>
      </Card>
      <Card className="mb-6 p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3"><h2 className="font-semibold">Products</h2><div className="w-full sm:w-96"><ProductPicker onPick={(p) => {
          if (items.some((i) => i.productId === p.id)) return toast.info("Already on this invoice");
          const u = d.units.find((x) => x.code === "PCS") ?? d.units[0];
          setItems((a) => [...a, { productId: p.id, sku: p.sku, name: p.name, unitTypeId: u?.id ?? null, unitName: u?.name ?? "Pcs", piecesPerUnit: u?.piecesPer ?? 1, unitQty: 1, pieces: u?.piecesPer ?? 1, unitPrice: p.price ?? 0, lineTotal: (u?.piecesPer ?? 1) * (p.price ?? 0) }]);
        }} /></div></div>
        {!items.length ? <p className="py-8 text-center text-sm text-outline">Search above to add the first product.</p> : (
          <div className="space-y-3">{items.map((i, k) => (
            <div key={i.productId} className="rounded-lg border border-line/50 p-3">
              <div className="mb-2 flex items-start justify-between"><div><p className="font-medium">{i.name}</p><p className="text-xs text-outline">{i.sku} · <span className={i.pieces > (avail[i.productId] ?? 0) ? "font-semibold text-error" : ""}>{qty(avail[i.productId] ?? 0)} available</span></p></div>
                <button aria-label="Remove" className="rounded p-1.5 text-error hover:bg-error-soft" onClick={() => setItems((a) => a.filter((_, n) => n !== k))}><Trash2 className="h-4 w-4" /></button></div>
              <div className="grid gap-3 sm:grid-cols-5">
                <Field label="Unit type"><Select value={i.unitTypeId ?? ""} onChange={(e) => { const u = d.units.find((x) => x.id === e.target.value); patch(k, { unitTypeId: u?.id ?? null, unitName: u?.name ?? "Pcs", piecesPerUnit: u?.piecesPer ?? i.piecesPerUnit }); }}><option value="">Pieces</option>{d.units.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</Select></Field>
                <Field label="Pieces / unit"><Input type="number" min="0" step="any" value={i.piecesPerUnit} onChange={(e) => patch(k, { piecesPerUnit: num(e.target.value) })} /></Field>
                <Field label={`Qty (${i.unitName})`}><Input type="number" min="0" step="any" value={i.unitQty} onChange={(e) => patch(k, { unitQty: num(e.target.value) })} /></Field>
                <Field label="Price / piece (₦)"><Input type="number" min="0" step="any" value={i.unitPrice} onChange={(e) => patch(k, { unitPrice: num(e.target.value) })} /></Field>
                <div className="self-end text-right"><p className="label">Line total</p><p className="text-lg font-bold num">{naira(i.lineTotal)}</p><p className="text-xs text-outline">{qty(i.pieces)} pieces</p></div>
              </div>
            </div>))}</div>
        )}
        {over.length > 0 && <p className="mt-3 rounded-lg bg-error-soft px-3 py-2 text-sm text-error-ink">Not enough stock at this location for: {over.map((i) => i.name).join(", ")}. The invoice can't be approved until stock is available.</p>}
        <p className="mt-4 text-right text-lg font-bold">Total <span className="num">{naira(total)}</span></p>
      </Card>
      <OutletQuick open={newOutlet} onClose={() => setNewOutlet(false)} onCreated={(o) => { setAdded((a) => [...a, o]); setOutletId(o.id); setToName(o.name); }} />
      <Card className="mb-8 grid gap-4 p-5 sm:grid-cols-2">
        <Upload kind="DISPATCH_PROOF" label="Dispatch proof / delivery note" required={d.settings.requiredUploads.includes("DISPATCH_PROOF")} value={att} onChange={setAtt} />
        <Field label="Notes"><Textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
      </Card>
      <Credit />
    </>
  );
}
export default function Page() { return <Suspense fallback={<Spinner />}><Editor /></Suspense>; }
