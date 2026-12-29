"use client";
import { useEffect, useState } from "react";
import { get, post, wh, MASTER_TTL } from "@/lib/api";
import { friendlyError } from "@/lib/errors";
import { toast } from "@/store/toast";
import { Button, Field, Input, Modal, Select, Textarea } from "@/components/ui";
import type { Outlet, Route, Supplier } from "@/lib/types";

/** Create a supplier without leaving the purchase-order page. The currency must already have an exchange rate. */
export function SupplierQuick({ open, onClose, onCreated, currencies }: { open: boolean; onClose: () => void; onCreated: (s: Supplier) => void; currencies: string[] }) {
  const blank = { name: "", country: "", currency: currencies[0] ?? "NGN", contact: "", phone: "", email: "" };
  const [f, setF] = useState(blank); const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) setF({ ...blank, currency: currencies[0] ?? "NGN" }); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const save = async () => {
    if (!f.name.trim()) return toast.err("Supplier name is required");
    setBusy(true);
    try { const s = await post<Supplier>(wh("/suppliers"), f); toast.ok("Supplier added"); onCreated(s); onClose(); } catch (e) { toast.err(friendlyError(e)); } finally { setBusy(false); }
  };
  return (
    <Modal open={open} onClose={onClose} title="New supplier" footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={save}>Add supplier</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name"><Input autoFocus value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Invoices in" hint="Currencies from your Exchange Rates"><Select value={f.currency} onChange={(e) => setF({ ...f, currency: e.target.value })}>{currencies.map((c) => <option key={c}>{c}</option>)}</Select></Field>
        <Field label="Country"><Input value={f.country} onChange={(e) => setF({ ...f, country: e.target.value })} /></Field>
        <Field label="Contact person"><Input value={f.contact} onChange={(e) => setF({ ...f, contact: e.target.value })} /></Field>
        <Field label="Phone"><Input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
        <Field label="Email"><Input value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
      </div>
    </Modal>
  );
}

/** Create a route / consignment note inline. */
export function RouteQuick({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (r: Route) => void }) {
  const blank = { name: "", mode: "SEA", origin: "", destination: "", transitDays: "", consignmentNote: "" };
  const [f, setF] = useState(blank); const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) setF(blank); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const save = async () => {
    if (!f.name.trim()) return toast.err("Route name is required");
    setBusy(true);
    try { const r = await post<Route>(wh("/routes"), { ...f, transitDays: f.transitDays === "" ? undefined : Number(f.transitDays) }); toast.ok("Route added"); onCreated(r); onClose(); } catch (e) { toast.err(friendlyError(e)); } finally { setBusy(false); }
  };
  return (
    <Modal open={open} onClose={onClose} title="New route / consignment note" footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={save}>Add route</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2"><Field label="Route name"><Input autoFocus placeholder="Shenzhen → Lagos (sea)" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field></div>
        <Field label="Mode"><Select value={f.mode} onChange={(e) => setF({ ...f, mode: e.target.value })}><option value="SEA">Sea</option><option value="AIR">Air</option><option value="ROAD">Road</option><option value="RAIL">Rail</option></Select></Field>
        <Field label="Transit days"><Input type="number" min={0} value={f.transitDays} onChange={(e) => setF({ ...f, transitDays: e.target.value })} /></Field>
        <Field label="Origin"><Input value={f.origin} onChange={(e) => setF({ ...f, origin: e.target.value })} /></Field>
        <Field label="Destination"><Input value={f.destination} onChange={(e) => setF({ ...f, destination: e.target.value })} /></Field>
        <div className="sm:col-span-2"><Field label="Consignment note"><Textarea rows={2} value={f.consignmentNote} onChange={(e) => setF({ ...f, consignmentNote: e.target.value })} /></Field></div>
      </div>
    </Modal>
  );
}

/** Create an outlet / customer inline (admin only on the server). */
export function OutletQuick({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (o: Outlet) => void }) {
  const blank = { name: "", type: "OTHER", contact: "", phone: "", email: "", address: "" };
  const [f, setF] = useState(blank); const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) setF(blank); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const save = async () => {
    if (!f.name.trim()) return toast.err("Name is required");
    setBusy(true);
    try { const o = await post<Outlet>(wh("/outlets"), f); toast.ok("Customer added"); onCreated(o); onClose(); } catch (e) { toast.err(friendlyError(e)); } finally { setBusy(false); }
  };
  return (
    <Modal open={open} onClose={onClose} title="New customer / outlet" footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={save}>Add</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name"><Input autoFocus value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Type"><Select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}><option value="SUPERMARKET">Supermarket</option><option value="RESTAURANT">Restaurant</option><option value="OTHER">Other customer</option></Select></Field>
        <Field label="Contact person"><Input value={f.contact} onChange={(e) => setF({ ...f, contact: e.target.value })} /></Field>
        <Field label="Phone"><Input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
        <div className="sm:col-span-2"><Field label="Email"><Input value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field></div>
      </div>
    </Modal>
  );
}

export interface NewProduct { id: string; sku: string; name: string; unitsPerCarton: number | null; packUnitName: string | null }
/**
 * Create a catalogue product without leaving the purchase order (admin only on the server).
 * The SKU is made automatically; the server refuses a name or barcode that already exists and says which product has it.
 */
export function ProductQuick({ open, onClose, onCreated, defaultName = "", defaultCategoryId = "", defaultBarcode = "", defaultPerCarton }: { open: boolean; onClose: () => void; onCreated: (p: NewProduct) => void; defaultName?: string; defaultCategoryId?: string; defaultBarcode?: string; defaultPerCarton?: number }) {
  const [look, setLook] = useState<{ categories: { id: string; name: string }[]; brands: { id: string; name: string }[] }>({ categories: [], brands: [] });
  const [f, setF] = useState({ name: "", categoryId: "", brandId: "", barcode: "", unitsPerCarton: "" }); const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  useEffect(() => {
    if (!open) return;
    setErr(""); setF({ name: defaultName, categoryId: defaultCategoryId, brandId: "", barcode: defaultBarcode, unitsPerCarton: defaultPerCarton && defaultPerCarton > 1 ? String(defaultPerCarton) : "" });
    get<any>(wh("/catalog/lookups"), undefined, { ttl: MASTER_TTL }).then(setLook).catch(() => {});
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const save = async () => {
    if (f.name.trim().length < 2) return setErr("Enter the product name");
    if (!f.categoryId) return setErr("Choose a category");
    setBusy(true); setErr("");
    try {
      const p = await post<NewProduct>(wh("/catalog/products/quick"), { name: f.name.trim(), categoryId: f.categoryId, brandId: f.brandId || undefined, barcode: f.barcode.trim() || undefined, unitsPerCarton: f.unitsPerCarton ? Number(f.unitsPerCarton) : undefined, packUnitName: f.unitsPerCarton ? "Carton" : undefined });
      toast.ok(`Product added (${p.sku})`); onCreated(p); onClose();
    } catch (e) { setErr(friendlyError(e)); } finally { setBusy(false); }
  };
  return (
    <Modal open={open} onClose={onClose} title="New product" footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={save}>Add product</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name"><Input autoFocus value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Category"><Select value={f.categoryId} onChange={(e) => setF({ ...f, categoryId: e.target.value })}><option value="">Choose…</option>{look.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
        <Field label="Brand (optional)"><Select value={f.brandId} onChange={(e) => setF({ ...f, brandId: e.target.value })}><option value="">None</option>{look.brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select></Field>
        <Field label="Barcode (optional)"><Input value={f.barcode} onChange={(e) => setF({ ...f, barcode: e.target.value })} /></Field>
        <Field label="Pieces per carton (optional)"><Input type="number" min="1" step="1" value={f.unitsPerCarton} onChange={(e) => setF({ ...f, unitsPerCarton: e.target.value })} /></Field>
        <Field label="SKU" hint="Made automatically when you add the product"><Input disabled value="Automatic" /></Field>
      </div>
      {err && <p className="mt-3 rounded-lg bg-error-soft p-3 text-sm text-error">{err}</p>}
    </Modal>
  );
}
