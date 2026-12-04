"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { ImagePlus, Pencil, Plus, Search, X } from "lucide-react";
import { get, getPage, post, put, upload, wh, MASTER_TTL } from "@/lib/api";
import { useLoad } from "@/lib/useLoad";
import { useStored } from "@/lib/useStored";
import { useAuth } from "@/store/auth";
import { toast } from "@/store/toast";
import { friendlyError } from "@/lib/errors";
import { outcome, qsOf } from "@/lib/outcome";
import { qty } from "@/lib/format";
import { Badge, Button, Card, ErrorBox, Field, Input, Modal, PageHeader, Select, Spinner, Table, Td, Textarea } from "@/components/ui";

interface Item { id: string; name: string; sku: string; barcode?: string; categoryId?: string; status: string; warehouseStock: number; images: string[] }
interface Lookups { categories: { id: string; name: string }[]; brands: { id: string; name: string }[] }
const BLANK: Record<string, any> = { name: "", categoryId: "", brandId: "", sku: "", barcode: "", shortDescription: "", description: "", netWeight: "", packageSize: "", origin: "", unitsPerCarton: "", packUnitName: "", shelfLifeDays: "", storageInstructions: "", naifdaNumber: "", images: [], requiresRefrigeration: false, requiresFreezing: false };
const EDITABLE = Object.keys(BLANK);

export default function Products() {
  const pol = useAuth((s) => s.me!.policy);
  const [f, setF] = useStored("product-filters", { q: "", categoryId: "", status: "", page: 1 });
  const key = qsOf(f);
  const look = useLoad(() => get<Lookups>(wh("/catalog/lookups"), undefined, { ttl: MASTER_TTL }));
  const list = useLoad(() => getPage<Item[]>(wh(`/catalog/products?${key}&limit=30`)), [key]);
  const [form, setForm] = useState<Record<string, any> | null>(null); const [editId, setEditId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false); const [up, setUp] = useState(false); const file = useRef<HTMLInputElement>(null);
  const unitsQ = useLoad(() => get<{ id: string; name: string; piecesPer: number; isActive: boolean }[]>(wh("/units"), undefined, { ttl: MASTER_TTL }));
  const units = (unitsQ.data ?? []).filter((u) => u.isActive && u.piecesPer > 1);
  const cats = look.data?.categories ?? []; const catName = (id?: string) => cats.find((c) => c.id === id)?.name ?? "—";

  const open = async (id?: string) => {
    if (!id) { setEditId(null); setForm({ ...BLANK }); return; }
    try {
      const p: any = await get(wh(`/catalog/products/${id}`));
      setEditId(id); setForm(Object.fromEntries(EDITABLE.map((k) => [k, p[k] ?? BLANK[k]])));
    } catch (e) { toast.err(friendlyError(e)); }
  };
  const addImage = async (files: FileList | null) => {
    if (!files?.length || !form) return;
    setUp(true);
    try {
      const urls: string[] = [];
      for (const fl of Array.from(files)) { const fd = new FormData(); fd.append("file", fl); urls.push((await upload<{ url: string }>(wh("/catalog/images"), fd)).url); }
      setForm((x) => ({ ...x!, images: [...(x!.images ?? []), ...urls] }));
    } catch (e) { toast.err(friendlyError(e)); } finally { setUp(false); if (file.current) file.current.value = ""; }
  };
  const save = async () => {
    if (!form) return;
    if (!String(form.name).trim()) return toast.err("Name is required");
    if (!form.categoryId) return toast.err("Choose a category");
    setBusy(true);
    try {
      const body: Record<string, any> = {};
      for (const k of EDITABLE) { const v = form[k]; if (v === "" && !editId) continue; body[k] = v; }
      const r = editId ? await put(wh(`/catalog/products/${editId}`), body) : await post(wh("/catalog/products"), body);
      const o = outcome(r, editId ? "Product updated" : "Product added as a draft", editId ? "Change sent to an admin" : "New product sent to an admin");
      toast.ok(o.text); setForm(null); list.reload();
    } catch (e) { toast.err(friendlyError(e)); } finally { setBusy(false); }
  };
  const set = (k: string, v: any) => setForm((x) => ({ ...x!, [k]: v }));
  const meta = list.data?.meta; const rows = list.data?.data ?? [];

  return (
    <>
      <PageHeader crumb="Warehouse & Stock" title="Products" sub="The warehouse's own product list, separate from the store's. Create products here; the store and the restaurant app can pick them as suggestions when they add their own."
        actions={<>{pol.canImport && <Link href="/import/" className="inline-flex items-center rounded-xl border border-gray-200 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">Import opening stock</Link>}{pol.canEditProducts && <Button onClick={() => open()}><Plus className="h-4 w-4" />Add product</Button>}</>} />
      <p className="mb-3 rounded-xl bg-brand-50 px-4 py-2.5 text-sm text-brand-800">These products belong to the <b>warehouse</b>. They never appear in the store or POS; when someone adds a product there, they can pick one of these as a suggestion to fill in the details. Stock arrives by receiving a purchase order, and prices come from <b>Pricing &amp; Store Sync</b>.</p>
      <Card>
        <div className="grid gap-2 border-b border-gray-100 p-3 sm:grid-cols-4">
          <div className="relative sm:col-span-2"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" /><Input className="pl-9" placeholder="Search name, SKU or barcode" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value, page: 1 })} /></div>
          <Select value={f.categoryId} onChange={(e) => setF({ ...f, categoryId: e.target.value, page: 1 })}><option value="">All categories</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
          <Select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value, page: 1 })}><option value="">Any status</option><option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option></Select>
        </div>
        {list.loading && !list.data ? <Spinner /> : list.error ? <div className="p-4"><ErrorBox text={list.error} retry={list.reload} /></div> : (
          <Table head={["", "Product", "Category", "Status", { t: "Warehouse stock", right: true }, ""]} empty={!rows.length}>
            {rows.map((p) => (
              <tr key={p.id}>
                <Td className="w-12">{p.images?.[0] ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={p.images[0]} alt="" className="h-10 w-10 rounded-lg object-cover" /> : <div className="h-10 w-10 rounded-lg bg-gray-100" />}</Td>
                <Td><span className="font-medium">{p.name}</span><span className="block text-xs text-outline">{p.sku}{p.barcode ? ` · ${p.barcode}` : ""}</span></Td>
                <Td>{catName(p.categoryId)}</Td>
                <Td><Badge tone={p.status === "ACTIVE" ? "green" : "gray"}>{p.status === "ACTIVE" ? "Active" : "Inactive"}</Badge></Td>
                <Td right className="font-semibold">{qty(p.warehouseStock)}</Td>
                <Td className="text-right">{pol.canEditProducts && <button aria-label="Edit" className="rounded p-1.5 hover:bg-gray-100" onClick={() => open(p.id)}><Pencil className="h-4 w-4" /></button>}</Td>
              </tr>
            ))}
          </Table>
        )}
        {meta && <div className="flex items-center justify-between border-t border-gray-100 px-4 py-3 text-sm text-gray-600"><span>{meta.total.toLocaleString()} products</span>
          <span className="flex items-center gap-2"><Button size="sm" variant="ghost" disabled={f.page <= 1} onClick={() => setF({ ...f, page: f.page - 1 })}>Previous</Button>Page {meta.page} of {meta.pages}<Button size="sm" variant="ghost" disabled={f.page >= meta.pages} onClick={() => setF({ ...f, page: f.page + 1 })}>Next</Button></span></div>}
      </Card>

      <Modal wide open={!!form} onClose={() => setForm(null)} title={editId ? "Edit product" : "New product"} footer={<><Button variant="ghost" onClick={() => setForm(null)}>Cancel</Button><Button loading={busy} onClick={save}>{pol.canApprove ? "Save" : "Save (admin approves)"}</Button></>}>
        {form && <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2"><Field label="Product name"><Input value={form.name} onChange={(e) => set("name", e.target.value)} /></Field></div>
          <Field label="Category"><Select value={form.categoryId} onChange={(e) => set("categoryId", e.target.value)}><option value="">Choose…</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
          <Field label="Brand"><Select value={form.brandId ?? ""} onChange={(e) => set("brandId", e.target.value)}><option value="">None</option>{look.data?.brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select></Field>
          <Field label="SKU" hint={editId ? undefined : "Leave blank to generate one"}><Input value={form.sku} onChange={(e) => set("sku", e.target.value)} /></Field>
          <Field label="Barcode"><Input value={form.barcode} onChange={(e) => set("barcode", e.target.value)} /></Field>
          <Field label="Net weight / size"><Input placeholder="500g" value={form.netWeight} onChange={(e) => set("netWeight", e.target.value)} /></Field>
          <Field label="Package size"><Input placeholder="Carton of 12" value={form.packageSize} onChange={(e) => set("packageSize", e.target.value)} /></Field>
          <Field label="Packed in" hint="From your Unit Types (Setup → Unit Types)"><Select value={form.packUnitName ?? ""} onChange={(e) => { const u = units.find((x) => x.name === e.target.value); setForm((x) => ({ ...x!, packUnitName: e.target.value, ...(u && !x!.unitsPerCarton ? { unitsPerCarton: String(u.piecesPer) } : {}) })); }}><option value="">Carton (default)</option>{units.map((u) => <option key={u.id} value={u.name}>{u.name}</option>)}{form.packUnitName && !units.some((u) => u.name === form.packUnitName) && <option value={form.packUnitName}>{form.packUnitName}</option>}</Select></Field>
          <Field label={`Pieces per ${(form.packUnitName || "carton").toLowerCase()}`}><Input type="number" min={1} value={form.unitsPerCarton} onChange={(e) => set("unitsPerCarton", e.target.value)} /></Field>
          <Field label="Shelf life (days)"><Input type="number" min={0} value={form.shelfLifeDays} onChange={(e) => set("shelfLifeDays", e.target.value)} /></Field>
          <Field label="Origin"><Input value={form.origin} onChange={(e) => set("origin", e.target.value)} /></Field>
          <Field label="NAFDAC number"><Input value={form.naifdaNumber} onChange={(e) => set("naifdaNumber", e.target.value)} /></Field>
          <div className="sm:col-span-2"><Field label="Short description"><Input value={form.shortDescription} onChange={(e) => set("shortDescription", e.target.value)} /></Field></div>
          <div className="sm:col-span-2"><Field label="Description"><Textarea rows={3} value={form.description} onChange={(e) => set("description", e.target.value)} /></Field></div>
          <div className="sm:col-span-2"><Field label="Storage instructions"><Input value={form.storageInstructions} onChange={(e) => set("storageInstructions", e.target.value)} /></Field></div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-brand-600" checked={!!form.requiresRefrigeration} onChange={(e) => set("requiresRefrigeration", e.target.checked)} />Keep refrigerated</label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-brand-600" checked={!!form.requiresFreezing} onChange={(e) => set("requiresFreezing", e.target.checked)} />Keep frozen</label>
          <div className="sm:col-span-2"><span className="label mb-1 block">Images</span>
            <div className="flex flex-wrap gap-2">
              {(form.images as string[]).map((u, i) => <div key={u} className="relative">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={u} alt="" className="h-16 w-16 rounded-lg object-cover" />
                <button aria-label="Remove image" className="absolute -right-1.5 -top-1.5 rounded-full bg-white p-0.5 shadow" onClick={() => set("images", (form.images as string[]).filter((_, n) => n !== i))}><X className="h-3.5 w-3.5" /></button></div>)}
              <button type="button" disabled={up} onClick={() => file.current?.click()} className="flex h-16 w-16 items-center justify-center rounded-lg border-2 border-dashed border-gray-300 text-gray-400 hover:border-brand-500 hover:text-brand-600"><ImagePlus className="h-5 w-5" /></button>
              <input ref={file} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => addImage(e.target.files)} />
            </div>
          </div>
          {!pol.canApprove && <p className="rounded-xl bg-amber-soft px-3 py-2 text-xs text-amber-ink sm:col-span-2">An admin approves product changes before they go live. They are emailed automatically, and can also approve from the Approvals page.</p>}
        </div>}
      </Modal>
    </>
  );
}
