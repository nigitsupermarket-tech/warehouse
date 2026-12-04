"use client";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Download, FileSpreadsheet, Upload as UploadIcon } from "lucide-react";
import { download, get, put, post, del, upload, wh, MASTER_TTL } from "@/lib/api";
import { useLoad } from "@/lib/useLoad";
import { useAuth } from "@/store/auth";
import { useSettings } from "@/lib/useSettings";
import { toast } from "@/store/toast";
import { friendlyError } from "@/lib/errors";
import { fmtDate } from "@/lib/format";
import type { Location } from "@/lib/types";
import { Badge, Button, Card, Empty, ErrorBox, Field, Input, PageHeader, Select, Spinner, StatusBadge, Table, Td, Textarea } from "@/components/ui";

const SOURCES: Record<string, string> = { FIRST_IMPORT: "First import (opening stock)", ADDITIONAL: "Additional import", CATALOG_SYNC: "Catalogue sync" };
interface Head { id: string; number: string; kind: "STOCK" | "PRODUCTS"; sourceType: string; status: string; fileName?: string; reason?: string; locationId?: string; createdAt: string; rejectNote?: string }
interface Detail extends Head { rows: any[]; groups?: { group: string; rows: number; suggestion: { categoryId: string; share: number } | null; confident: boolean }[]; plan: { totals: Record<string, number>; problems: string[]; skipped: { rowNo: number; name: string; reason: string }[] }; stats: Record<string, any>; options: any }
const TOTAL_LABEL: Record<string, string> = { selected: "Rows selected", matched: "Matched to products", toCreate: "New draft products", toUpdate: "Products updated", skipped: "Skipped", pieces: "Pieces to receive" };

function Exports() {
  const pol = useAuth((s) => s.me!.policy);
  const get1 = (path: string, params: any, name: string) => download(wh(path), params, name).catch((e) => toast.err(friendlyError(e)));
  return (
    <Card className="mb-6 p-5">
      <h2 className="mb-1 font-semibold">Export</h2>
      <p className="mb-3 text-sm text-gray-500">The product export uses the same 41 columns as the store&apos;s own product export, so a file from either app opens in the other.</p>
      <div className="flex flex-wrap gap-2">
        <Button variant="ghost" onClick={() => get1("/export/products", { format: "xlsx" }, "products.xlsx")}><Download className="h-4 w-4" />Products (Excel)</Button>
        <Button variant="ghost" onClick={() => get1("/export/products", { format: "csv" }, "products.csv")}>Products (CSV)</Button>
        <Button variant="ghost" onClick={() => get1("/export/stock", { format: "xlsx" }, "stock-on-hand.xlsx")}><Download className="h-4 w-4" />Stock on hand</Button>
        <Button variant="ghost" onClick={() => get1("/export/movements", { format: "xlsx" }, "stock-movements.xlsx")}><Download className="h-4 w-4" />Stock movements</Button>
        {pol.canImport && <><Button variant="soft" onClick={() => get1("/imports/template/stock", { format: "xlsx" }, "opening-stock-template.xlsx")}>Opening-stock template</Button>
          <Button variant="soft" onClick={() => get1("/imports/template/products", { format: "xlsx" }, "products-template.xlsx")}>Products template</Button></>}
      </div>
    </Card>
  );
}

function Home() {
  const pol = useAuth((s) => s.me!.policy);
  const list = useLoad(() => get<Head[]>(wh("/imports")).catch(() => [] as Head[]));
  const locs = useLoad(() => get<Location[]>(wh("/locations"), undefined, { ttl: MASTER_TTL }).then((l) => l.filter((x) => x.isActive)));
  const file = useRef<HTMLInputElement>(null);
  const [src, setSrc] = useState("FIRST_IMPORT"); const [reason, setReason] = useState(""); const [loc, setLoc] = useState(""); const [busy, setBusy] = useState(false);
  const go = async () => {
    const f = file.current?.files?.[0];
    if (!f) return toast.err("Choose a spreadsheet (.xlsx or .csv)");
    if (!reason.trim()) return toast.err("Say why you are importing this file");
    setBusy(true);
    try {
      const fd = new FormData(); fd.append("file", f); fd.append("sourceType", src); fd.append("reason", reason.trim()); if (loc) fd.append("locationId", loc);
      const r = await upload<{ id: string }>(wh("/imports/preview"), fd);
      location.href = `/import/?id=${r.id}`;
    } catch (e) { toast.err(friendlyError(e)); setBusy(false); }
  };
  return (
    <>
      <PageHeader crumb="Setup" title="Import & Export" sub="Bring in the old warehouse stock sheet or a product list, and take data out. Nothing is changed until you review the preview and an admin approves it." />
      <Exports />
      {pol.canImport && (
        <Card className="mb-6 p-5">
          <h2 className="mb-3 font-semibold">Import a spreadsheet</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Spreadsheet" hint="A warehouse stock sheet (Itemcode, Description, Qty…), or a product list in the template format"><input ref={file} type="file" accept=".xlsx,.xls,.csv" className="block w-full text-sm file:mr-3 file:rounded-xl file:border-0 file:bg-brand-50 file:px-4 file:py-2.5 file:font-semibold file:text-brand-700" /></Field>
            <Field label="Source type"><Select value={src} onChange={(e) => setSrc(e.target.value)}>{Object.entries(SOURCES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
            <Field label="Receive opening stock into" hint="Only used for a stock sheet"><Select value={loc} onChange={(e) => setLoc(e.target.value)}><option value="">Choose in the preview</option>{locs.data?.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</Select></Field>
            <Field label="Reason (shown to the approver)"><Textarea rows={2} placeholder="e.g. Opening balance from the December 2026 stock count" value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
          </div>
          <div className="mt-4"><Button loading={busy} onClick={go}><UploadIcon className="h-4 w-4" />Read file &amp; preview</Button></div>
        </Card>
      )}
      <Card>
        <div className="border-b border-gray-100 px-5 py-3 font-semibold">Import history</div>
        {list.loading && !list.data ? <Spinner /> : !list.data?.length ? <Empty text="No imports yet" /> : (
          <Table head={["Import", "Source", "File", "Status", "Date", ""]}>
            {list.data.map((i) => <tr key={i.id}><Td className="font-semibold num">{i.number}</Td><Td>{SOURCES[i.sourceType] ?? i.sourceType}<span className="block text-xs text-outline">{i.kind === "STOCK" ? "Opening stock" : "Products"}</span></Td><Td className="max-w-48 truncate text-xs">{i.fileName}</Td><Td><StatusBadge s={i.status} /></Td><Td className="text-xs">{fmtDate(i.createdAt)}</Td><Td className="text-right"><Link className="font-medium text-brand-700 hover:underline" href={`/import/?id=${i.id}`}>Open</Link></Td></tr>)}
          </Table>
        )}
      </Card>
    </>
  );
}

function Review({ id }: { id: string }) {
  const { shelving } = useSettings();
  const pol = useAuth((s) => s.me!.policy);
  const { data, loading, error, reload } = useLoad(() => get<Detail>(wh(`/imports/${id}`)), [id]);
  const locs = useLoad(() => get<Location[]>(wh("/locations"), undefined, { ttl: MASTER_TTL }).then((l) => l.filter((x) => x.isActive)));
  const look = useLoad(() => get<{ categories: { id: string; name: string }[] }>(wh("/catalog/lookups"), undefined, { ttl: MASTER_TTL }));
  const [d, setD] = useState<Detail | null>(null); const [sel, setSel] = useState<Set<number>>(new Set()); const [opts, setOpts] = useState<any>({}); const [reason, setReason] = useState(""); const [loc, setLoc] = useState(""); const [src, setSrc] = useState("");
  const [q, setQ] = useState(""); const [only, setOnly] = useState(""); const [page, setPage] = useState(0); const [busy, setBusy] = useState(false); const [dirty, setDirty] = useState(false);
  useEffect(() => { if (data) { setD(data); setSel(new Set<number>(data.options?.selected ?? [])); setOpts(data.options ?? {}); setReason(data.reason ?? ""); setLoc(data.locationId ?? ""); setSrc(data.sourceType); setDirty(false); } }, [data]);
  const editable = !!d && ["PREVIEW", "REJECTED"].includes(d.status) && pol.canImport;
  const cats = look.data?.categories ?? [];
  const rows = useMemo(() => (d?.rows ?? []).filter((r: any) => (!q || `${r.code} ${r.name} ${r.group ?? ""}`.toLowerCase().includes(q.toLowerCase())) && (!only || (only === "unmatched" ? !r.matchedProductId && !r.ambiguous : only === "ambiguous" ? r.ambiguous : only === "matched" ? !!r.matchedProductId : only === "selected" ? sel.has(r.rowNo) : r.flags?.includes(only) || !!r.error))), [d, q, only, sel]);
  const PAGE = 100; const pages = Math.max(1, Math.ceil(rows.length / PAGE)); const shown = rows.slice(page * PAGE, page * PAGE + PAGE);
  useEffect(() => setPage(0), [q, only]);

  if (loading && !d) return <Spinner />;
  if (error || !d) return <ErrorBox text={error ?? "Not found"} retry={reload} />;
  const stock = d.kind === "STOCK";
  const toggle = (n: number) => { const s = new Set(sel); s.has(n) ? s.delete(n) : s.add(n); setSel(s); setDirty(true); };
  const body = () => ({ reason, sourceType: src, locationId: loc || null, options: { ...opts, selected: [...sel] } });
  const refresh = (r: any) => { setD((x) => ({ ...x!, ...r, rows: r.rows ?? x!.rows })); setOpts(r.options ?? opts); setDirty(false); };
  const save = async () => { setBusy(true); try { refresh(await put(wh(`/imports/${id}`), body())); toast.ok("Selection saved"); } catch (e) { toast.err(friendlyError(e)); } finally { setBusy(false); } };
  const submit = async () => {
    if (!reason.trim()) return toast.err("Add the reason for this import");
    if (stock && !loc) return toast.err("Choose where the opening stock goes");
    setBusy(true);
    try { await put(wh(`/imports/${id}`), body()); await post(wh(`/imports/${id}/submit`)); toast.ok("Sent for approval. Admins are emailed and can approve from the Approvals page."); reload(); }
    catch (e) { toast.err(friendlyError(e)); } finally { setBusy(false); }
  };
  const discard = async () => { if (!confirm("Discard this import?")) return; try { await del(wh(`/imports/${id}`)); location.href = "/import/"; } catch (e) { toast.err(friendlyError(e)); } };

  return (
    <>
      <PageHeader crumb="Import & Export" title={d.number} sub={`${stock ? "Opening stock" : "Products"} · ${d.fileName ?? ""} · ${SOURCES[d.sourceType] ?? d.sourceType}`}
        actions={<><StatusBadge s={d.status} /><Link href="/import/"><Button variant="ghost">Back</Button></Link>
          {editable && <><Button variant="ghost" onClick={discard}>Discard</Button><Button variant="soft" loading={busy} disabled={!dirty} onClick={save}>Save selection</Button><Button loading={busy} onClick={submit}>Submit for approval</Button></>}
          {d.status === "PENDING_APPROVAL" && pol.canApprove && <Link href="/approvals/"><Button>Review approval</Button></Link>}</>} />
      {d.rejectNote && <p className="mb-4 rounded-xl bg-error-soft px-4 py-3 text-sm text-error-ink">Rejected: {d.rejectNote}</p>}
      {d.status === "PENDING_APPROVAL" && <p className="mb-4 rounded-xl bg-amber-soft px-4 py-3 text-sm text-amber-ink">Waiting for an admin. Nothing has been changed yet.</p>}
      <div className="mb-4 grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {Object.entries(d.plan.totals).map(([k, v]) => <Card key={k} className="p-3"><p className="label">{TOTAL_LABEL[k] ?? k}</p><p className="mt-1 text-xl font-bold num">{Number(v).toLocaleString()}</p></Card>)}
      </div>
      {stock && <p className="mb-4 text-sm text-gray-600">Of {d.stats.total} rows in the file: <b>{d.stats.matched}</b> matched an existing product (barcode, SKU or name), <b>{d.stats.ambiguous}</b> match more than one, <b>{d.stats.unmatched}</b> match none{d.stats.nonStock ? <>, and <b>{d.stats.nonStock}</b> look like services or paperwork and are left out by default</> : null}.</p>}
      {d.plan.problems?.length > 0 && <div className="mb-4 rounded-xl bg-amber-soft px-4 py-3 text-sm text-amber-ink"><p className="font-semibold">Check before submitting</p><ul className="list-disc pl-5">{d.plan.problems.slice(0, 8).map((p, i) => <li key={i}>{p}</li>)}</ul></div>}

      {editable && (
        <Card className="mb-4 grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Source type"><Select value={src} onChange={(e) => { setSrc(e.target.value); setDirty(true); }}>{Object.entries(SOURCES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
          {stock && <Field label="Receive into"><Select value={loc} onChange={(e) => { setLoc(e.target.value); setDirty(true); }}><option value="">Choose…</option>{locs.data?.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</Select></Field>}
          {stock ? <>
            <Field label="Items not yet in the warehouse list"><Select value={opts.createMissing ? "yes" : "no"} onChange={(e) => { setOpts({ ...opts, createMissing: e.target.value === "yes" }); setDirty(true); }}><option value="yes">Create as draft products</option><option value="no">Skip them</option></Select></Field>
            <Field label="Default category for new products"><Select value={opts.defaultCategoryId ?? ""} onChange={(e) => { setOpts({ ...opts, defaultCategoryId: e.target.value || null }); setDirty(true); }}><option value="">Use group mapping below</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
          </> : <Field label="When a product already exists"><Select value={opts.mode ?? "FILL_BLANKS"} onChange={(e) => { setOpts({ ...opts, mode: e.target.value }); setDirty(true); }}><option value="FILL_BLANKS">Fill empty fields only</option><option value="OVERWRITE">Overwrite details</option><option value="CREATE_ONLY">Only add new products</option></Select></Field>}
          <div className="sm:col-span-2 lg:col-span-4"><Field label="Reason"><Textarea rows={2} value={reason} onChange={(e) => { setReason(e.target.value); setDirty(true); }} /></Field></div>
        </Card>
      )}
      {!editable && d.reason && <p className="mb-4 text-sm text-gray-600">Reason: {d.reason}</p>}
      {stock && editable && !!d.groups?.length && (
        <Card className="mb-4">
          <div className="border-b border-gray-100 px-4 py-3 text-sm"><b>Categories for new products.</b> Each group in the sheet maps to a store category. Groups the store already agrees on are filled in.</div>
          <Table head={["Sheet group", { t: "Rows", right: true }, "Category"]}>
            {d.groups.map((g) => (
              <tr key={g.group}><Td className="font-medium">{g.group || "(blank)"}</Td><Td right>{g.rows}</Td>
                <Td><Select className="!w-64" value={opts.categoryMap?.[g.group] ?? ""} onChange={(e) => { setOpts({ ...opts, categoryMap: { ...(opts.categoryMap ?? {}), [g.group]: e.target.value } }); setDirty(true); }}><option value="">{g.suggestion ? "Suggested: " + (cats.find((c) => c.id === g.suggestion!.categoryId)?.name ?? "?") : "Not set"}</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Td></tr>
            ))}
          </Table>
        </Card>
      )}
      {d.status !== "APPLIED" && (
        <Card>
          <div className="flex flex-wrap items-center gap-2 border-b border-gray-100 p-3">
            <Input className="!w-64" placeholder="Search code, name or group" value={q} onChange={(e) => setQ(e.target.value)} />
            <Select className="!w-auto" value={only} onChange={(e) => setOnly(e.target.value)}><option value="">All rows</option><option value="selected">Selected</option>{stock && <><option value="matched">Matched</option><option value="unmatched">Not in the store</option><option value="ambiguous">Matches several</option><option value="NON_STOCK">Services / paperwork</option><option value="ZERO_QTY">Zero quantity</option></>}{!stock && <option value="error">With errors</option>}</Select>
            {editable && <><Button size="sm" variant="ghost" onClick={() => { setSel(new Set([...sel, ...rows.filter((r: any) => !r.error).map((r: any) => r.rowNo)])); setDirty(true); }}>Select all shown</Button><Button size="sm" variant="ghost" onClick={() => { const s = new Set(sel); rows.forEach((r: any) => s.delete(r.rowNo)); setSel(s); setDirty(true); }}>Clear shown</Button></>}
            <span className="ml-auto text-xs text-gray-500">{sel.size} selected · {rows.length} shown</span>
          </div>
          <Table head={[...(editable ? [""] : []), "Row", "Code", "Name", ...(stock ? ["Group", { t: "Qty", right: true }, "Match", ...(shelving ? ["Shelf"] : [])] : ["Notes"])]} empty={!shown.length}>
            {shown.map((r: any) => (
              <tr key={r.rowNo} className={r.error ? "bg-red-50/40" : ""}>
                {editable && <Td className="w-8"><input type="checkbox" className="h-4 w-4 accent-brand-600" checked={sel.has(r.rowNo)} disabled={!!r.error} onChange={() => toggle(r.rowNo)} /></Td>}
                <Td className="text-xs text-outline">{r.rowNo}</Td><Td className="num text-xs">{r.code || "—"}</Td><Td className="font-medium">{r.name}</Td>
                {stock ? <>
                  <Td className="text-xs">{r.group || "—"}</Td><Td right>{r.qty}</Td>
                  <Td>{r.matchedProductId ? <Badge tone="green">{r.matchBy}</Badge> : r.ambiguous ? <Badge tone="amber">{r.ambiguous} matches</Badge> : <Badge tone="gray">New</Badge>}{r.flags?.includes("NON_STOCK") && <> <Badge tone="red">Not goods</Badge></>}</Td>
                  {shelving && <Td className="text-xs">{r.shelf ? `${r.shelf}${r.line ? `-${r.line}` : ""}` : "—"}</Td>}
                </> : <Td className="text-xs text-error">{r.error ?? ""}</Td>}
              </tr>
            ))}
          </Table>
          <div className="flex items-center justify-between border-t border-gray-100 px-4 py-2 text-sm text-gray-600"><span>Page {page + 1} of {pages}</span><span className="flex gap-2"><Button size="sm" variant="ghost" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</Button><Button size="sm" variant="ghost" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>Next</Button></span></div>
        </Card>
      )}
      {d.plan.skipped?.length > 0 && <Card className="mt-4 p-4"><p className="mb-2 text-sm font-semibold">Skipped rows</p><ul className="max-h-48 overflow-auto text-xs text-gray-600">{d.plan.skipped.map((s) => <li key={s.rowNo}>Row {s.rowNo} · {s.name}: {s.reason}</li>)}</ul></Card>}
    </>
  );
}

function Router() { const id = useSearchParams().get("id"); return id ? <Review id={id} /> : <Home />; }
export default function Page() { return <Suspense fallback={<Spinner />}><Router /></Suspense>; }
