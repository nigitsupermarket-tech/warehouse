"use client";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { FileUp, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { get, post, put, wh, MASTER_TTL } from "@/lib/api";
import { SupplierQuick, RouteQuick, ProductQuick } from "@/components/QuickCreate";
import { InvoiceImport, ImportResult } from "@/components/InvoiceImport";
import { useLoad } from "@/lib/useLoad";
import { friendlyError } from "@/lib/errors";
import { useAuth } from "@/store/auth";
import { toast } from "@/store/toast";
import { Location, PO, POItem, POSurcharge, Rate, Route, Settings, SurchargeRule, Supplier, Unit } from "@/lib/types";
import { ProductPicker } from "@/components/ProductPicker";
import { LandedPanel } from "@/components/LandedPanel";
import { CURRENCIES, symbolFor } from "@/lib/currencies";
import { money } from "@/lib/format";
import { Upload } from "@/components/Upload";
import { Button, Card, ErrorBox, Field, Input, PageHeader, Select, Spinner, Textarea } from "@/components/ui";

const METHODS = [["WEIGHT", "By weight"], ["VALUE", "By value"], ["VOLUME", "By volume"], ["PER_UNIT", "Per piece"], ["PER_PACK", "Per pack"], ["EQUAL", "Split equally"]];
const num = (v: any) => (v === "" || v == null ? 0 : Number(v));

function Editor() {
  const id = useSearchParams().get("id");
  const router = useRouter();
  const me = useAuth((s) => s.me)!;
  const costs = me.policy.canSeeCosts;

  const ref = useLoad(async () => {
    // Reference lists come from the local cache while fresh (saves server calls); the PO itself is always fetched.
    const ttl = { ttl: MASTER_TTL };
    const [suppliers, locations, units, rules, rates, routes, settings, po] = await Promise.all([
      get<Supplier[]>(wh("/suppliers"), undefined, ttl), get<Location[]>(wh("/locations"), undefined, ttl), get<Unit[]>(wh("/units"), undefined, ttl), get<SurchargeRule[]>(wh("/surcharge-rules"), undefined, ttl),
      get<Rate[]>(wh("/rates"), undefined, { ttl: 120_000 }), get<Route[]>(wh("/routes"), undefined, ttl), get<Settings>(wh("/settings"), undefined, ttl), id ? get<PO>(wh(`/purchase-orders/${id}`)) : Promise.resolve(null),
    ]);
    return { suppliers: suppliers.filter((s) => s.isActive), locations: locations.filter((l) => l.isActive), units: units.filter((u) => u.isActive), rules: rules.filter((r) => r.isActive), rates, routes: routes.filter((r) => r.isActive), settings, po };
  }, [id]);

  const [supplierId, setSupplierId] = useState(""); const [supplierName, setSupplierName] = useState("");
  const [currency, setCurrency] = useState("NGN"); const [rate, setRate] = useState<string>("1"); const [rateId, setRateId] = useState(""); const [routeId, setRouteId] = useState("");
  const [newSupplier, setNewSupplier] = useState(false); const [newRoute, setNewRoute] = useState(false); const [newProduct, setNewProduct] = useState(false); const [importOpen, setImportOpen] = useState(false);
  const [extra, setExtra] = useState<{ suppliers: Supplier[]; routes: Route[] }>({ suppliers: [], routes: [] });
  const [destinationId, setDestinationId] = useState(""); const [expectedDate, setExpectedDate] = useState("");
  const [originNote, setOriginNote] = useState(""); const [notes, setNotes] = useState(""); const [unitDisplay, setUnitDisplay] = useState<"ITEM" | "GROUP">("ITEM");
  const [items, setItems] = useState<POItem[]>([]); const [surcharges, setSurcharges] = useState<POSurcharge[]>([]); const [attachmentIds, setAttachmentIds] = useState<string[]>([]);
  const [markup, setMarkup] = useState(25); const [prices, setPrices] = useState<Record<string, number>>({});
  const [saving, setSaving] = useState(false);

  const d = ref.data;
  const suppliers = [...(d?.suppliers ?? []), ...extra.suppliers.filter((s) => !d?.suppliers.some((x) => x.id === s.id))];
  const routes = [...(d?.routes ?? []), ...extra.routes.filter((r) => !d?.routes.some((x) => x.id === r.id))];
  // Rates for this PO's currency, from the Exchange Rates module: the default first, then newest.
  const ratesFor = (cur: string) => (d?.rates ?? []).filter((r) => r.currency === cur).sort((a, b) => Number(b.isDefault) - Number(a.isDefault) || +new Date(b.effectiveAt) - +new Date(a.effectiveAt));
  const defaultRate = (cur: string) => (cur === "NGN" ? 1 : ratesFor(cur)[0]?.rateNgn);
  const currencies = ["NGN", ...new Set((d?.rates ?? []).map((r) => r.currency).filter((c) => c !== "NGN"))];
  // In API mode any common currency can be used: its rate is fetched live and saved when the PO is saved.
  const apiMode = d?.settings.exchangeRateMode === "API";
  const pickable = [...currencies, ...(apiMode ? CURRENCIES.map((c) => c.code).filter((c) => !currencies.includes(c)) : [])];
  const signOf = (cur: string) => (cur === "NGN" ? "₦" : symbolFor(cur, (d?.rates ?? []).find((r) => r.currency === cur && r.symbol)?.symbol));
  const sign = signOf(currency);
  // NGN per 1 unit of any currency: the PO's own (as picked above), otherwise that currency's default in Exchange Rates.
  const rateOf = (cur: string): number | undefined => (cur === "NGN" ? 1 : cur === currency ? (num(rate) > 0 ? num(rate) : undefined) : defaultRate(cur));
  // A line or surcharge in a currency with no rate can only be saved in API mode, where the rate is fetched on save.
  const rateMissing = (cur: string) => cur !== "NGN" && !rateOf(cur) && !apiMode;
  const curOf = (i: POItem) => i.currency || currency;
  // Surcharges are always converted by the rate their own currency has in Exchange Rates; nothing is typed by hand.
  const surWithNgn = useMemo(() => surcharges.map((s) => ({ ...s, rateNgn: rateOf(s.currency) ?? null, amountNgn: Math.round(num(s.amount) * (rateOf(s.currency) ?? 0) * 100) / 100 })), [surcharges, rate, currency, d]); // eslint-disable-line react-hooks/exhaustive-deps
  const itemsWithRate = useMemo(() => items.map((i) => ({ ...i, currency: curOf(i), rateNgn: rateOf(curOf(i)) ?? null })), [items, rate, currency, d]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!d) return;
    setMarkup(d.settings.defaultMarkupPct);
    const p = d.po;
    if (p) {
      if (p.status !== "DRAFT") { router.replace(`/purchase-orders/view/?id=${p.id}`); return; }
      setSupplierId(p.supplierId ?? ""); setSupplierName(p.supplierName); setCurrency(p.currency); setRate(String(p.exchangeRate ?? 1)); setRateId(p.rateId ?? ""); setRouteId(p.routeId ?? "");
      setDestinationId(p.destinationId ?? ""); setExpectedDate(p.expectedDate ? p.expectedDate.slice(0, 10) : ""); setOriginNote(p.originNote ?? ""); setNotes(p.notes ?? "");
      setUnitDisplay(p.unitDisplay); setItems(p.items); setSurcharges(p.surcharges ?? []); setAttachmentIds(p.attachmentIds ?? []);
    }
  }, [d]); // eslint-disable-line react-hooks/exhaustive-deps

  const pickSupplier = (sid: string) => {
    setSupplierId(sid);
    const s = suppliers.find((x) => x.id === sid);
    // The supplier decides the currency; the rate then comes from the Exchange Rates module.
    if (s) { setSupplierName(s.name); setCurrency(s.currency); setRateId(""); const r = defaultRate(s.currency); if (r) setRate(String(r)); }
  };
  // The creator may invoice the PO in any currency: the rate is re-taken from Exchange Rates and
  // surcharges entered in the new PO currency are re-converted to naira.
  const changeCurrency = (cur: string) => {
    const old = currency;
    setCurrency(cur); setRateId("");
    const r = defaultRate(cur);
    setRate(r ? String(r) : "");
    // Lines that were in the old PO currency follow the change; lines the person put in another currency stay as they are.
    setItems((a) => a.map((i) => ((i.currency || old) === old ? { ...i, currency: cur } : i)));
  };
  const pickRate = (id2: string) => { setRateId(id2); const r = d?.rates.find((x) => x.id === id2); if (r) setRate(String(r.rateNgn)); };

  const patchItem = (i: number, p: Partial<POItem>) => setItems((a) => a.map((x, k) => (k === i ? { ...x, ...p } : x)));
  const patchSur = (i: number, p: Partial<POSurcharge>) => setSurcharges((a) => a.map((x, k) => (k === i ? { ...x, ...p } : x)));
  const addRule = (rid: string) => {
    const r = d?.rules.find((x) => x.id === rid); if (!r) return;
    const amt = r.defaultAmount ?? 0;
    setSurcharges((a) => [...a, { ruleId: r.id, name: r.name, category: r.category, method: r.method, amount: amt, currency: r.currency, amountNgn: 0, attachmentIds: [] }]);
  };

  const currentPrices = useMemo(() => prices, [prices]);
  const addProductLine = (p: { id: string; sku: string; name: string; price?: number; unitsPerCarton?: number | null }) => {
    if (items.some((i) => i.productId === p.id)) return toast.info("Already on this order");
    const u = d?.units.find((x) => x.code === "PCS") ?? d?.units[0];
    setItems((a) => [...a, { productId: p.id, sku: p.sku, name: p.name, unitTypeId: u?.id ?? null, unitName: u?.name ?? "Pcs", piecesPerUnit: u?.piecesPer ?? 1, unitQty: 1, unitCost: 0, currency, weightKg: null, volumeCbm: null }]);
    setPrices((x) => ({ ...x, [p.id]: p.price ?? 0 }));
  };
  const applyImport = (r: ImportResult) => {
    if (r.supplier && !supplierId) { setSupplierId(r.supplier.id); setSupplierName(r.supplier.name); }
    // The order's own currency starts as the invoice's when it has a rate; each line keeps the currency it was priced in.
    if (r.currency && r.currency !== currency && (r.currency === "NGN" || defaultRate(r.currency) || apiMode) && !items.length) { setCurrency(r.currency); setRateId(""); const dr = defaultRate(r.currency); setRate(dr ? String(dr) : ""); }
    setItems((a) => { const ids = new Set(r.items.map((i) => i.productId)); return [...a.filter((i) => !ids.has(i.productId)), ...r.items]; });
    if (r.fileName || r.invoiceNo) setNotes((n) => (n ? n + "\n" : "") + `Imported from ${r.invoiceNo ?? r.fileName}`);
  };
  const needsDoc = (s: POSurcharge) => d?.rules.find((r) => r.id === s.ruleId)?.requiresDocument || d?.settings.requiredUploads.includes("SURCHARGE_RECEIPT");

  const body = () => ({
    supplierId: supplierId || undefined, supplierName, currency: costs ? currency : undefined, rateId: rateId || undefined, routeId: routeId || undefined, originNote: routeId ? undefined : originNote || undefined, destinationId: destinationId || undefined, expectedDate: expectedDate || undefined,
    notes, unitDisplay, items: items.map((i) => ({ ...i, currency: curOf(i) })), surcharges: surcharges.map((s) => ({ ...s, rateNgn: undefined, amountNgn: undefined })), attachmentIds,
  });
  const save = async (andOpen = true) => {
    if (!supplierId) return toast.err("Choose a supplier (or add a new one)");
    if (!items.length) return toast.err("Add at least one product");
    if (costs) {
      const missing = [...new Set([currency, ...items.map(curOf), ...surcharges.map((s) => s.currency)])].filter(rateMissing);
      if (missing.length) return toast.err(`There is no exchange rate for ${missing.join(", ")}. Add it under Exchange Rates first.`);
    }
    setSaving(true);
    try {
      const po = id ? await put<PO>(wh(`/purchase-orders/${id}`), body()) : await post<PO>(wh("/purchase-orders"), body());
      toast.ok("Purchase order saved");
      if (andOpen) router.push(`/purchase-orders/view/?id=${po.id}`);
    } catch (e) { toast.err(friendlyError(e)); } finally { setSaving(false); }
  };

  if (ref.loading && !d) return <Spinner />;
  if (ref.error || !d) return <ErrorBox text={ref.error ?? "Could not load"} retry={ref.reload} />;

  return (
    <>
      <PageHeader crumb="Purchases & Costs" title={id ? "Edit purchase order" : "New purchase order"} sub="Add what you're buying, then the freight and customs that come with it. Costs update live."
        actions={<><Button variant="ghost" onClick={() => router.back()}>Cancel</Button><Button loading={saving} onClick={() => save()}>Save draft</Button></>} />

      <Card className="mb-6 grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Supplier"><div className="flex gap-2"><Select value={supplierId} onChange={(e) => pickSupplier(e.target.value)}><option value="">Select…</option>{suppliers.map((s) => <option key={s.id} value={s.id}>{s.name} · {s.currency}</option>)}</Select>
          {me.policy.canEditPOs && <Button variant="soft" className="shrink-0" onClick={() => setNewSupplier(true)} aria-label="New supplier"><Plus className="h-4 w-4" /></Button>}</div></Field>
        <Field label="Receive into"><Select value={destinationId} onChange={(e) => setDestinationId(e.target.value)}><option value="">Choose at receiving</option>{d.locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</Select></Field>
        <Field label="Expected arrival"><Input type="date" value={expectedDate} onChange={(e) => setExpectedDate(e.target.value)} /></Field>
        <Field label="Route / consignment note"><div className="flex gap-2"><Select value={routeId} onChange={(e) => setRouteId(e.target.value)}><option value="">None</option>{routes.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</Select>
          {me.policy.canEditPOs && <Button variant="soft" className="shrink-0" onClick={() => setNewRoute(true)} aria-label="New route"><Plus className="h-4 w-4" /></Button>}</div></Field>
        {costs && <Field label="Currency" hint="Starts as the supplier's; choose any currency this order is invoiced in"><Select value={currency} onChange={(e) => changeCurrency(e.target.value)}>{pickable.map((c) => <option key={c} value={c}>{c} · {signOf(c)}{CURRENCIES.find((x) => x.code === c)?.name ? ` · ${CURRENCIES.find((x) => x.code === c)!.name}` : ""}{!currencies.includes(c) ? " (live rate)" : ""}</option>)}</Select></Field>}
        {costs && <Field label={`₦ per 1 ${currency}`} hint={currency === "NGN" ? "Base currency" : !defaultRate(currency) ? (apiMode ? "Fetched live and saved when you save this order" : "No rate yet — add one in Exchange Rates") : "From Exchange Rates, locked on this PO"}>
          {currency !== "NGN" && ratesFor(currency).length > 1 ? <Select value={rateId || ratesFor(currency)[0]?.id} onChange={(e) => pickRate(e.target.value)}>{ratesFor(currency).map((r) => <option key={r.id} value={r.id}>₦{r.rateNgn.toLocaleString()}{r.isDefault ? " · default" : ""} · {new Date(r.effectiveAt).toLocaleDateString()}</option>)}</Select> : <Input disabled value={rate} />}</Field>}
        {costs && currency !== "NGN" && me.policy.canManageRates && <p className="self-end pb-2 text-xs text-gray-500"><Link className="font-medium text-brand-700 hover:underline" href="/rates/">Manage exchange rates</Link></p>}
        {routeId && routes.find((r) => r.id === routeId)?.consignmentNote && <p className="rounded-xl bg-gray-50 p-3 text-xs text-gray-600 sm:col-span-2 lg:col-span-4"><b>Consignment note:</b> {routes.find((r) => r.id === routeId)!.consignmentNote}</p>}
        <Field label="Units on the printed PO"><Select value={unitDisplay} onChange={(e) => setUnitDisplay(e.target.value as any)}><option value="ITEM">Item by item</option><option value="GROUP">Grouped by unit type</option></Select></Field>
      </Card>

      <Card className="mb-6 p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3"><h2 className="font-semibold">Products</h2>
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:flex-1 sm:justify-end">
            <div className="w-full sm:w-80"><ProductPicker onPick={(p) => addProductLine(p)} /></div>
            {me.policy.canImportInvoice && <Button variant="soft" onClick={() => setNewProduct(true)}><Plus className="h-4 w-4" />New product</Button>}
            {me.policy.canImportInvoice && costs && <Button variant="soft" onClick={() => setImportOpen(true)}><FileUp className="h-4 w-4" />Import invoice</Button>}
          </div></div>
        {!items.length ? <p className="py-8 text-center text-sm text-outline">Search above to add the first product.</p> : (
          <div className="space-y-3">
            {items.map((i, k) => (
              <div key={i.productId} className="rounded-lg border border-line/50 p-3">
                <div className="mb-2 flex items-start justify-between"><div><p className="font-medium">{i.name}</p><p className="text-xs text-outline">{i.sku} · {(i.unitQty * i.piecesPerUnit).toLocaleString()} pieces</p></div>
                  <button aria-label="Remove" className="rounded p-1.5 text-error hover:bg-error-soft" onClick={() => setItems((a) => a.filter((_, n) => n !== k))}><Trash2 className="h-4 w-4" /></button></div>
                <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
                  <Field label="Unit type"><Select value={i.unitTypeId ?? ""} onChange={(e) => { const u = d.units.find((x) => x.id === e.target.value); patchItem(k, { unitTypeId: u?.id ?? null, unitName: u?.name ?? "Pcs", piecesPerUnit: u?.piecesPer ?? i.piecesPerUnit }); }}><option value="">Pieces</option>{d.units.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</Select></Field>
                  <Field label="Pieces / unit"><Input type="number" min="0" step="any" value={i.piecesPerUnit} onChange={(e) => patchItem(k, { piecesPerUnit: num(e.target.value) })} /></Field>
                  <Field label={`Qty (${i.unitName})`}><Input type="number" min="0" step="any" value={i.unitQty} onChange={(e) => patchItem(k, { unitQty: num(e.target.value) })} /></Field>
                  {costs && <Field label="Currency" hint={rateMissing(curOf(i)) ? "No exchange rate yet" : curOf(i) !== "NGN" ? `₦${(rateOf(curOf(i)) ?? 0).toLocaleString()} per 1 ${curOf(i)}` : "Naira"}><Select value={curOf(i)} onChange={(e) => patchItem(k, { currency: e.target.value })}>{[...new Set([...pickable, curOf(i)])].map((c) => <option key={c} value={c}>{c} · {signOf(c)}</option>)}</Select></Field>}
                  {costs && <Field label={`Cost / ${i.unitName.toLowerCase()} (${signOf(curOf(i))})`} hint={i.piecesPerUnit > 1 ? "Worked out from the cost per piece" : undefined}><Input type="number" min="0" step="any" value={i.unitCost ? Math.round(i.unitCost * i.piecesPerUnit * 10000) / 10000 : ""} onChange={(e) => patchItem(k, { unitCost: i.piecesPerUnit > 0 ? Math.round((num(e.target.value) / i.piecesPerUnit) * 1e6) / 1e6 : 0 })} /></Field>}
                  {costs && <Field label={`Cost / piece (${signOf(curOf(i))})`} hint={curOf(i) !== "NGN" && rateOf(curOf(i)) && num(i.unitCost) > 0 ? `≈ ${money(num(i.unitCost) * rateOf(curOf(i))!, "NGN")} each` : undefined}><Input type="number" min="0" step="any" value={i.unitCost} onChange={(e) => patchItem(k, { unitCost: num(e.target.value) })} /></Field>}
                  <Field label="Weight / pc (kg)"><Input type="number" min="0" step="any" value={i.weightKg ?? ""} onChange={(e) => patchItem(k, { weightKg: e.target.value === "" ? null : num(e.target.value) })} /></Field>
                  <Field label="Volume / pc (cbm)"><Input type="number" min="0" step="any" value={i.volumeCbm ?? ""} onChange={(e) => patchItem(k, { volumeCbm: e.target.value === "" ? null : num(e.target.value) })} /></Field>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {costs && (
        <Card className="mb-6 p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3"><h2 className="font-semibold">Landed cost surcharges</h2>
            <div className="flex gap-2"><Select className="!w-auto" value="" onChange={(e) => e.target.value && addRule(e.target.value)}><option value="">+ Add from rule…</option>{d.rules.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</Select>
              <Button size="sm" variant="soft" onClick={() => setSurcharges((a) => [...a, { name: "", category: "OTHER", method: "VALUE", amount: 0, currency, amountNgn: 0, attachmentIds: [] }])}><Plus className="h-3.5 w-3.5" />Custom</Button></div></div>
          {!surcharges.length && <p className="py-4 text-center text-sm text-outline">No surcharges. Add freight, customs or storage costs to get the true landed cost.</p>}
          <div className="space-y-3">
            {surcharges.map((s, k) => (
              <div key={k} className="rounded-lg border border-line/50 p-3">
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                  <Field label="Name"><Input value={s.name} onChange={(e) => patchSur(k, { name: e.target.value })} /></Field>
                  <Field label="Spread"><Select value={s.method} onChange={(e) => patchSur(k, { method: e.target.value })}>{METHODS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select></Field>
                  <Field label="Amount"><Input type="number" min="0" step="any" value={s.amount} onChange={(e) => patchSur(k, { amount: num(e.target.value) })} /></Field>
                  <Field label="Currency"><Select value={s.currency} onChange={(e) => patchSur(k, { currency: e.target.value })}>{[...new Set([...pickable, s.currency])].map((c) => <option key={c} value={c}>{c} · {signOf(c)}</option>)}</Select></Field>
                  <Field label="In naira" hint={rateMissing(s.currency) ? "No exchange rate yet. Add one under Exchange Rates." : s.currency !== "NGN" ? `At ₦${(rateOf(s.currency) ?? 0).toLocaleString()} per 1 ${s.currency}` : undefined}><Input disabled value={surWithNgn[k] ? surWithNgn[k].amountNgn.toLocaleString("en-NG", { maximumFractionDigits: 2 }) : ""} /></Field>
                </div>
                <div className="mt-2 flex items-end justify-between gap-3"><div className="min-w-0 flex-1"><Upload kind="SURCHARGE_RECEIPT" label="Receipt" required={!!needsDoc(s)} value={s.attachmentIds} onChange={(ids) => patchSur(k, { attachmentIds: ids })} /></div>
                  <button aria-label="Remove" className="rounded p-1.5 text-error hover:bg-error-soft" onClick={() => setSurcharges((a) => a.filter((_, n) => n !== k))}><Trash2 className="h-4 w-4" /></button></div>
              </div>
            ))}
          </div>
        </Card>
      )}

      <Card className="mb-6 grid gap-4 p-5 sm:grid-cols-2">
        <Upload kind="PO_SUPPLIER_INVOICE" label="Supplier invoice" required={d.settings.requiredUploads.includes("PO_SUPPLIER_INVOICE")} value={attachmentIds} onChange={setAttachmentIds} />
        <Field label="Notes"><Textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
      </Card>

      {costs && items.length > 0 && (
        <section className="mb-6">
          <div className="mb-3 flex items-center justify-between"><h2 className="text-lg font-semibold">True cost & pricing</h2>
            <label className="flex items-center gap-2 text-sm">Markup <Input className="!w-20" type="number" min="0" step="any" value={markup} onChange={(e) => setMarkup(num(e.target.value))} /> %</label></div>
          <LandedPanel items={itemsWithRate} surcharges={surWithNgn} rate={num(rate)} currency={currency} symbol={sign} markupPct={markup} currentPrices={currentPrices} rateOf={rateOf} />
        </section>
      )}
      <SupplierQuick open={newSupplier} onClose={() => setNewSupplier(false)} currencies={currencies} onCreated={(sp) => { setExtra((x) => ({ ...x, suppliers: [...x.suppliers, sp] })); setSupplierId(sp.id); setSupplierName(sp.name); setCurrency(sp.currency); setRateId(""); const r = defaultRate(sp.currency); if (r) setRate(String(r)); }} />
      <ProductQuick open={newProduct} onClose={() => setNewProduct(false)} onCreated={(p) => addProductLine({ id: p.id, sku: p.sku, name: p.name })} />
      <InvoiceImport open={importOpen} onClose={() => setImportOpen(false)} suppliers={suppliers} currencies={pickable} rateOf={(c) => rateOf(c)} poCurrency={currency} onApply={applyImport} onSupplierCreated={(sp) => setExtra((x) => ({ ...x, suppliers: [...x.suppliers, sp] }))} />
      <RouteQuick open={newRoute} onClose={() => setNewRoute(false)} onCreated={(r) => { setExtra((x) => ({ ...x, routes: [...x.routes, r] })); setRouteId(r.id); }} />
      <div className="flex justify-end gap-2 pb-8"><Button variant="ghost" onClick={() => router.back()}>Cancel</Button><Button loading={saving} onClick={() => save()}>Save draft</Button></div>
    </>
  );
}

export default function Page() { return <Suspense fallback={<Spinner />}><Editor /></Suspense>; }
