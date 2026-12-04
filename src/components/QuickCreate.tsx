"use client";
import { useEffect, useState } from "react";
import { post, wh } from "@/lib/api";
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
