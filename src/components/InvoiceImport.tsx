"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { FileUp, Plus } from "lucide-react";
import Link from "next/link";
import { get, post, upload, wh, MASTER_TTL } from "@/lib/api";
import { friendlyError } from "@/lib/errors";
import { toast } from "@/store/toast";
import { Badge, Button, Field, Input, Modal, Select } from "@/components/ui";
import { ProductPicker } from "@/components/ProductPicker";
import { money, naira } from "@/lib/format";
import type { InvoiceDraft, InvoiceLine, POItem, Supplier } from "@/lib/types";

/** What the editor gets back once the person confirms the import. */
export interface ImportResult { supplier: { id: string; name: string; currency: string } | null; currency: string | null; items: POItem[]; fileName: string; invoiceNo: string | null }

interface Row {
  key: number; include: boolean; description: string; supplierCode: string; unitQty: number; unitTypeId: string; unitName: string; piecesPerUnit: number; unitPrice: number;
  currency: string; productId: string; productName: string; productSku: string; categoryId: string; barcode: string; warnings: string[]; status: InvoiceLine["status"]; alternatives: InvoiceLine["alternatives"]; error?: string;
}
const num = (v: any) => (v === "" || v == null || !Number.isFinite(Number(v)) ? 0 : Number(v));

const toRow = (l: InvoiceLine, i: number, fallbackCur: string): Row => ({
  key: i, include: true, description: l.description, supplierCode: l.supplierCode ?? "", unitQty: l.unitQty, unitTypeId: l.unitTypeId ?? "", unitName: l.unitTypeName, piecesPerUnit: l.piecesPerUnit,
  unitPrice: Number.isFinite(l.unitPrice) ? l.unitPrice : 0, currency: l.currency ?? fallbackCur, productId: l.match?.productId ?? "", productName: l.match?.name ?? "", productSku: l.match?.sku ?? "",
  categoryId: "", barcode: l.barcode ?? "", warnings: l.warnings, status: l.status, alternatives: l.alternatives,
});

export function InvoiceImport({ open, onClose, suppliers, currencies, rateOf, poCurrency, onApply, onSupplierCreated }: {
  open: boolean; onClose: () => void; suppliers: Supplier[]; currencies: string[]; rateOf: (cur: string) => number | undefined; poCurrency: string;
  onApply: (r: ImportResult) => void; onSupplierCreated: (s: Supplier) => void;
}) {
  const [draft, setDraft] = useState<InvoiceDraft | null>(null); const [rows, setRows] = useState<Row[]>([]); const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const [supplierId, setSupplierId] = useState(""); const [cats, setCats] = useState<{ id: string; name: string }[]>([]); const [bulkCat, setBulkCat] = useState(""); const [find, setFind] = useState<number | null>(null);
  const file = useRef<HTMLInputElement>(null);

  useEffect(() => { if (open) { setDraft(null); setRows([]); setErr(""); setSupplierId(""); setBulkCat(""); setFind(null); get<any>(wh("/catalog/lookups"), undefined, { ttl: MASTER_TTL }).then((l) => setCats(l.categories)).catch(() => {}); } }, [open]);

  const read = async (f: File) => {
    setBusy(true); setErr("");
    try {
      const fd = new FormData(); fd.append("file", f);
      const d = await upload<InvoiceDraft>(wh("/purchase-orders/import-invoice"), fd);
      setDraft(d); setSupplierId(d.supplier?.id ?? "");
      setRows(d.lines.map((l, i) => toRow(l, i, d.currency ?? poCurrency)));
    } catch (e) { setErr(friendlyError(e)); } finally { setBusy(false); if (file.current) file.current.value = ""; }
  };
  const patch = (k: number, p: Partial<Row>) => setRows((a) => a.map((r) => (r.key === k ? { ...r, ...p, error: undefined } : r)));
  const chosen = (r: Row) => (r.productId ? "use" : "new");

  const addSeller = async () => {
    if (!draft?.seller) return;
    setBusy(true);
    try {
      const cur = draft.currency && currencies.includes(draft.currency) ? draft.currency : "NGN";
      const s = await post<Supplier>(wh("/suppliers"), { name: draft.seller.replace(/\s+/g, " ").trim(), currency: cur });
      onSupplierCreated(s); setSupplierId(s.id); toast.ok("Supplier added");
    } catch (e) { toast.err(friendlyError(e)); } finally { setBusy(false); }
  };

  const used = useMemo(() => [...new Set(rows.filter((r) => r.include).map((r) => r.currency))], [rows]);
  const noRate = used.filter((c) => c !== "NGN" && !rateOf(c));
  const total = rows.filter((r) => r.include).reduce((s, r) => s + r.unitQty * r.unitPrice, 0);
  const totalNgn = rows.filter((r) => r.include).reduce((s, r) => s + r.unitQty * r.unitPrice * (r.currency === "NGN" ? 1 : rateOf(r.currency) ?? 0), 0);
  const newRows = rows.filter((r) => r.include && !r.productId);
  const sameCur = used.length === 1 ? used[0] : null;
  const diff = draft?.printedTotal != null && sameCur && sameCur === draft.currency ? Math.round((total - draft.printedTotal) * 100) / 100 : null;

  const confirm = async () => {
    const take = rows.filter((r) => r.include);
    if (!take.length) return setErr("Tick at least one line");
    if (noRate.length) return setErr(`No exchange rate for ${noRate.join(", ")}. Add it under Exchange Rates, then try again.`);
    if (take.some((r) => !(r.unitQty > 0) || !(r.piecesPerUnit > 0) || !(r.unitPrice >= 0))) return setErr("Every ticked line needs a quantity, pieces per unit and a price");
    if (take.some((r) => !r.productId && !r.categoryId)) return setErr("Choose a category for each new product");
    setBusy(true); setErr("");
    const made = new Map<number, { id: string; sku: string; name: string }>();
    try {
      for (const r of take.filter((x) => !x.productId)) {
        try {
          const p = await post<{ id: string; sku: string; name: string }>(wh("/catalog/products/quick"), { name: r.description, categoryId: r.categoryId, barcode: r.barcode || undefined, unitsPerCarton: r.piecesPerUnit > 1 ? r.piecesPerUnit : undefined, packUnitName: r.piecesPerUnit > 1 ? "Carton" : undefined });
          made.set(r.key, p);
        } catch (e) {
          // Stop at the first problem, keep what was made so far attached to its rows so a retry doesn't duplicate it.
          setRows((a) => a.map((x) => (made.has(x.key) ? { ...x, productId: made.get(x.key)!.id, productName: made.get(x.key)!.name, productSku: made.get(x.key)!.sku } : x.key === r.key ? { ...x, error: friendlyError(e) } : x)));
          setErr(`"${r.description}": ${friendlyError(e)}`); return;
        }
      }
      const items: POItem[] = take.map((r) => {
        const m = made.get(r.key);
        const piece = Math.round((r.unitPrice / (r.piecesPerUnit || 1)) * 10000) / 10000;
        return { productId: m?.id ?? r.productId, sku: m?.sku ?? r.productSku, name: m?.name ?? r.productName, unitTypeId: r.unitTypeId || null, unitName: r.unitName, piecesPerUnit: r.piecesPerUnit, unitQty: r.unitQty, unitCost: piece, currency: r.currency, supplierCode: r.supplierCode || null, weightKg: null, volumeCbm: null };
      });
      const sup = suppliers.find((s) => s.id === supplierId) ?? null;
      onApply({ supplier: sup ? { id: sup.id, name: sup.name, currency: sup.currency } : null, currency: draft?.currency ?? null, items, fileName: draft?.fileName ?? "", invoiceNo: draft?.invoiceNo ?? null });
      toast.ok(`${items.length} line(s) added${made.size ? `, ${made.size} new product(s) created` : ""}`); onClose();
    } finally { setBusy(false); }
  };

  const tone = (s: Row["status"], hasProduct: boolean) => (!hasProduct ? "amber" : s === "POSSIBLE" ? "amber" : "green");
  return (
    <Modal open={open} onClose={onClose} wide title="Import invoice or spreadsheet"
      footer={draft ? <><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={confirm}>Add {rows.filter((r) => r.include).length} line(s) to the order</Button></> : <Button variant="ghost" onClick={onClose}>Close</Button>}>
      {!draft ? (
        <div className="space-y-3">
          <p className="text-sm text-ink-variant">Upload a supplier invoice (PDF with real text, not a scan) or any spreadsheet (.xlsx, .xls, .csv) with a Description column and a Quantity or Price column. Nothing is saved until you confirm the lines.</p>
          <input ref={file} type="file" accept=".pdf,.xlsx,.xls,.csv,application/pdf" className="hidden" onChange={(e) => e.target.files?.[0] && read(e.target.files[0])} />
          <Button loading={busy} onClick={() => file.current?.click()}><FileUp className="h-4 w-4" />Choose file</Button>
          {err && <p className="rounded-lg bg-error-soft p-3 text-sm text-error">{err}</p>}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Supplier" hint={draft.seller ? `Invoice is from: ${draft.seller}` : undefined}>
              <div className="flex gap-2"><Select value={supplierId} onChange={(e) => setSupplierId(e.target.value)}><option value="">Select…</option>{suppliers.map((s) => <option key={s.id} value={s.id}>{s.name} · {s.currency}</option>)}</Select>
                {!supplierId && draft.seller && <Button variant="soft" className="shrink-0" loading={busy} onClick={addSeller}><Plus className="h-4 w-4" />Add</Button>}</div></Field>
            <div className="text-sm"><p className="label">Document</p><p className="mt-1">{draft.invoiceNo ?? draft.fileName}{draft.invoiceDate ? ` · ${draft.invoiceDate}` : ""}</p><p className="text-xs text-outline">{draft.source === "PDF" ? "Read from PDF" : "Read from spreadsheet"} · {draft.lines.length} line(s)</p></div>
            <div className="text-sm"><p className="label">Total as read</p><p className="mt-1 num">{sameCur ? money(total, sameCur) : "Mixed currencies"}{totalNgn > 0 && sameCur !== "NGN" ? ` ≈ ${naira(totalNgn)}` : ""}</p>
              <p className="text-xs text-outline">{diff == null ? (draft.printedTotal != null ? `Document total ${draft.printedTotal.toLocaleString()}` : "No document total found") : diff === 0 ? "Matches the document total" : `Differs from the document total by ${diff.toLocaleString()}`}</p></div>
          </div>
          {draft.warnings.map((w, i) => <p key={i} className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">{w}</p>)}
          {noRate.length > 0 && <p className="rounded-lg bg-error-soft p-3 text-sm text-error">No exchange rate for {noRate.join(", ")}. <Link className="font-medium underline" href="/rates/" target="_blank">Add it under Exchange Rates</Link>, reopen this import, or change those lines to a currency that has one.</p>}
          {newRows.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 rounded-lg bg-surface-low p-3 text-sm"><span>{newRows.length} new product(s) will be created with an automatic SKU. Category for all:</span>
              <Select className="!w-auto" value={bulkCat} onChange={(e) => { setBulkCat(e.target.value); setRows((a) => a.map((r) => (!r.productId && e.target.value ? { ...r, categoryId: e.target.value } : r))); }}><option value="">Choose…</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></div>
          )}
          <div className="space-y-3">
            {rows.map((r) => (
              <div key={r.key} className={`rounded-lg border p-3 ${r.include ? "border-line/50" : "border-line/30 opacity-60"}`}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <label className="flex items-start gap-2"><input type="checkbox" className="mt-1" checked={r.include} onChange={(e) => patch(r.key, { include: e.target.checked })} />
                    <span><span className="font-medium">{r.description}</span>{r.supplierCode && <span className="ml-2 text-xs text-outline">Supplier code {r.supplierCode}</span>}</span></label>
                  <Badge tone={tone(r.status, !!r.productId)}>{r.productId ? (r.status === "POSSIBLE" ? "Check match" : "Existing product") : "New product"}</Badge>
                </div>
                <div className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="sm:col-span-2"><Field label="Product">
                    <Select value={r.productId} onChange={(e) => { const a = r.alternatives.find((x) => x.productId === e.target.value); patch(r.key, { productId: e.target.value, productName: a?.name ?? r.productName, productSku: a?.sku ?? r.productSku }); }}>
                      <option value="">Create a new product from this line</option>
                      {r.productId && !r.alternatives.some((a) => a.productId === r.productId) && <option value={r.productId}>{r.productName} ({r.productSku})</option>}
                      {r.alternatives.map((a) => <option key={a.productId} value={a.productId}>{a.name} ({a.sku}) · {Math.round(a.score * 100)}%</option>)}
                    </Select>
                    <button type="button" className="mt-1 text-xs font-medium text-brand-700 hover:underline" onClick={() => setFind(find === r.key ? null : r.key)}>{find === r.key ? "Hide search" : "Search the catalogue"}</button>
                    {find === r.key && <div className="mt-1"><ProductPicker onPick={(p) => { patch(r.key, { productId: p.id, productName: p.name, productSku: p.sku }); setFind(null); }} /></div>}
                  </Field></div>
                  {!r.productId && <Field label="Category (new product)"><Select value={r.categoryId} onChange={(e) => patch(r.key, { categoryId: e.target.value })}><option value="">Choose…</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>}
                  {!r.productId && <Field label="Name for the new product"><Input value={r.description} onChange={(e) => patch(r.key, { description: e.target.value })} /></Field>}
                  <Field label={`Qty (${r.unitName})`}><Input type="number" min="0" step="any" value={r.unitQty} onChange={(e) => patch(r.key, { unitQty: num(e.target.value) })} /></Field>
                  <Field label="Pieces / unit"><Input type="number" min="0" step="any" value={r.piecesPerUnit} onChange={(e) => patch(r.key, { piecesPerUnit: num(e.target.value) })} /></Field>
                  <Field label={`Price / ${r.unitName.toLowerCase()}`}><Input type="number" min="0" step="any" value={r.unitPrice} onChange={(e) => patch(r.key, { unitPrice: num(e.target.value) })} /></Field>
                  <Field label="Currency"><Select value={r.currency} onChange={(e) => patch(r.key, { currency: e.target.value })}>{[...new Set([...currencies, r.currency])].map((c) => <option key={c}>{c}</option>)}</Select></Field>
                  <div className="text-xs text-ink-variant sm:col-span-2 lg:col-span-1"><p className="label">Per piece</p><p className="mt-1 num">{money(r.piecesPerUnit ? r.unitPrice / r.piecesPerUnit : 0, r.currency)}{r.currency !== "NGN" && rateOf(r.currency) ? ` ≈ ${naira((r.unitPrice / (r.piecesPerUnit || 1)) * (rateOf(r.currency) ?? 0))}` : ""}</p></div>
                </div>
                {r.warnings.map((w, i) => <p key={i} className="mt-2 text-xs text-amber-700">{w}</p>)}
                {r.error && <p className="mt-2 text-xs text-error">{r.error}</p>}
              </div>
            ))}
          </div>
          {err && <p className="rounded-lg bg-error-soft p-3 text-sm text-error">{err}</p>}
        </div>
      )}
    </Modal>
  );
}
