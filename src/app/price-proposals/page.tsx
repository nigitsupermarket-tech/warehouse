"use client";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { get, post, wh, MASTER_TTL } from "@/lib/api";
import { useLoad } from "@/lib/useLoad";
import { useAuth } from "@/store/auth";
import { useSymbols } from "@/lib/useSymbols";
import { toast } from "@/store/toast";
import { friendlyError } from "@/lib/errors";
import { fmtDate, naira } from "@/lib/format";
import type { PO, Outlet } from "@/lib/types";
import { Badge, Button, Card, Empty, ErrorBox, Field, Input, PageHeader, Select, Spinner, StatusBadge, Table, Td, Textarea } from "@/components/ui";

interface Line { productId: string; sku: string; name: string; landedCostNgn: number; ruleId?: string | null; ruleName: string; method: string; value: number; roundTo: number; price: number; marginPct: number; currentPrice?: number | null }
interface Rule { id: string; name: string; method: string; value: number; roundTo: number; isDefault?: boolean }
interface Proposal { id: string; number: string; poNumber: string; poId: string; channel: string; outletName?: string | null; status: string; lines: Line[]; note?: string; createdByName: string; createdAt: string; rejectNote?: string }
type Ov = { ruleId?: string; method?: string; value?: number };
const METHOD: Record<string, string> = { MARKUP_PERCENT: "Markup %", MARGIN_PERCENT: "Margin %", FIXED_AMOUNT: "Fixed ₦" };

function LinesTable({ lines, ov, setOv, rules, editable }: { lines: Line[]; ov?: Record<string, Ov>; setOv?: (o: Record<string, Ov>) => void; rules: Rule[]; editable: boolean }) {
  const set = (id: string, v: Ov | null) => { if (!ov || !setOv) return; const n = { ...ov }; if (v) n[id] = v; else delete n[id]; setOv(n); };
  return (
    <Table head={["Product", { t: "Landed cost", right: true }, "Costing + profit", { t: "New price", right: true }, { t: "Margin", right: true }, { t: "Store now", right: true }]} empty={!lines.length}>
      {lines.map((l) => {
        const o = ov?.[l.productId];
        const mode = !o ? "auto" : o.ruleId ? o.ruleId : "custom";
        return (
          <tr key={l.productId}>
            <Td><span className="font-medium">{l.name}</span><span className="block text-xs text-outline">{l.sku}</span></Td>
            <Td right>{naira(l.landedCostNgn)}</Td>
            <Td className="min-w-64">{editable ? (
              <div className="flex flex-wrap gap-1.5">
                <Select className="!w-auto" value={mode} onChange={(e) => { const v = e.target.value; if (v === "auto") set(l.productId, null); else if (v === "custom") set(l.productId, { method: "MARKUP_PERCENT", value: 25 }); else set(l.productId, { ruleId: v }); }}>
                  <option value="auto">Automatic · {o ? "" : l.ruleName}</option>{rules.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}<option value="custom">Custom…</option></Select>
                {mode === "custom" && <>
                  <Select className="!w-auto" value={o?.method} onChange={(e) => set(l.productId, { ...o, method: e.target.value })}>{Object.entries(METHOD).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
                  <Input className="!w-24" type="number" min={0} step="any" value={o?.value ?? ""} onChange={(e) => set(l.productId, { ...o, value: Number(e.target.value) })} /></>}
              </div>
            ) : <span>{l.ruleName} <span className="text-outline">· {METHOD[l.method]} {l.value}</span></span>}</Td>
            <Td right className="font-semibold text-brand-700">{naira(l.price)}</Td>
            <Td right>{l.marginPct.toFixed(1)}%</Td>
            <Td right className="text-outline">{l.currentPrice ? naira(l.currentPrice) : "—"}</Td>
          </tr>
        );
      })}
    </Table>
  );
}

function Workspace({ poId }: { poId: string }) {
  const signOf = useSymbols();
  const router = useRouter(); const pol = useAuth((s) => s.me!.policy);
  // "Price for" is an outlet from Outlets & Customers (the supermarket's prices also go to the store after approval).
  const [outlets, setOutlets] = useState<Outlet[]>([]); const [outletId, setOutletId] = useState("");
  useEffect(() => { get<Outlet[]>(wh("/outlets"), undefined, { ttl: MASTER_TTL }).then((o) => { const act = o.filter((x) => x.isActive !== false); setOutlets(act); setOutletId((cur) => cur || (act.find((x) => x.type === "SUPERMARKET") ?? act[0])?.id || ""); }).catch(() => {}); }, []);
  const [ov, setOv] = useState<Record<string, Ov>>({}); const [note, setNote] = useState("");
  const [prev, setPrev] = useState<{ poNumber?: string; poCurrency?: string; poRate?: number; poRates?: { currency: string; rateNgn: number }[]; lines: Line[]; rules: Rule[]; error?: string } | null>(null); const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  useEffect(() => {
    let alive = true; setErr("");
    const t = setTimeout(() => {
      post<any>(wh(`/purchase-orders/${poId}/pricing-preview`), { outletId: outletId || undefined, overrides: ov }).then((r) => alive && setPrev(r)).catch((e) => alive && setErr(friendlyError(e)));
    }, 400);
    return () => { alive = false; clearTimeout(t); };
  }, [poId, outletId, ov]);
  const makeProposal = async () => {
    setBusy(true);
    try { const p = await post<Proposal>(wh(`/purchase-orders/${poId}/price-proposals`), { outletId: outletId || undefined, overrides: ov, note: note || undefined }); toast.ok("Price proposal saved"); router.push(`/price-proposals/?id=${p.id}`); }
    catch (e) { toast.err(friendlyError(e)); } finally { setBusy(false); }
  };
  if (err) return <ErrorBox text={err} />;
  if (!prev) return <Spinner />;
  return (
    <>
      <PageHeader crumb="Purchasing" title={`Price ${prev.poNumber ?? "purchase order"}`} sub="Landed cost already includes the surcharges on the purchase order. Add your profit by percentage or a fixed amount; the new price is worked out for each item."
        actions={<><Link href="/price-proposals/"><Button variant="ghost">Back</Button></Link>{pol.canManagePricing && <Button loading={busy} disabled={!prev.lines.length} onClick={makeProposal}>Save proposal</Button>}</>} />
      <Card className="mb-4 grid gap-4 p-4 sm:grid-cols-3">
        <Field label="Price for" hint={outlets.find((o) => o.id === outletId)?.type === "SUPERMARKET" ? "Approval also updates the price in the store" : "Kept for that outlet only; the store price is not changed"}><Select value={outletId} onChange={(e) => { setOutletId(e.target.value); setOv({}); }}>{outlets.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}{!outlets.length && <option value="">No outlets yet</option>}</Select></Field>
        {pol.canManagePricing && <Field label="Use one rule for every item"><Select value="" onChange={(e) => { if (!e.target.value) return; setOv(Object.fromEntries(prev.lines.map((l) => [l.productId, { ruleId: e.target.value }]))); }}><option value="">Choose a rule…</option>{prev.rules.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</Select></Field>}
        {pol.canManagePricing && <Field label="Note for the approver"><Textarea rows={1} value={note} onChange={(e) => setNote(e.target.value)} /></Field>}
      </Card>
      {prev.poRates && prev.poRates.length > 0 ? <p className="mb-4 rounded-xl bg-surface-container px-4 py-3 text-sm text-ink-variant">This order was costed in {prev.poRates.map((x, i) => <span key={x.currency}>{i ? ", " : ""}<b>{x.currency}</b> ({signOf(x.currency)})</span>)}. Costs below are converted to naira at the rates locked on the order ({prev.poRates.map((x, i) => <span key={x.currency}>{i ? ", " : ""}<b>{signOf(x.currency)}1 = {naira(x.rateNgn)}</b></span>)}), so the prices you set here are naira prices.</p> : prev.poCurrency && prev.poCurrency !== "NGN" && prev.poRate ? <p className="mb-4 rounded-xl bg-surface-container px-4 py-3 text-sm text-ink-variant">This order was costed in <b>{prev.poCurrency}</b> ({signOf(prev.poCurrency)}). Costs below are converted to naira at the rate locked on the order, <b>{signOf(prev.poCurrency)}1 = {naira(prev.poRate)}</b>, so the prices you set here are naira prices.</p> : null}
      {prev.error && <p className="mb-4 rounded-xl bg-amber-soft px-4 py-3 text-sm text-amber-ink">{prev.error}{!prev.rules.length && <> — <Link className="font-semibold underline" href="/pricing-rules/">add a pricing rule</Link></>}</p>}
      <Card><LinesTable lines={prev.lines} ov={ov} setOv={setOv} rules={prev.rules} editable={pol.canManagePricing} /></Card>
      {!pol.canManagePricing && <p className="mt-3 text-sm text-gray-500">You can see how prices are worked out. Only an admin saves and syncs them.</p>}
    </>
  );
}

function Detail({ id }: { id: string }) {
  const router = useRouter(); const pol = useAuth((s) => s.me!.policy); const [busy, setBusy] = useState(false);
  const { data: p, loading, error, reload } = useLoad(() => get<Proposal>(wh(`/pricing/proposals/${id}`)), [id]);
  if (loading && !p) return <Spinner />;
  if (error || !p) return <ErrorBox text={error ?? "Not found"} retry={reload} />;
  const act = async (path: string, ok: string) => { setBusy(true); try { await post(wh(`/pricing/proposals/${p.id}/${path}`)); toast.ok(ok); reload(); } catch (e) { toast.err(friendlyError(e)); } finally { setBusy(false); } };
  const submit = async () => {
    setBusy(true);
    try {
      const r: any = await post(wh(`/pricing/proposals/${p.id}/submit`));
      toast.ok(r.status === "APPLIED" ? "Prices synced to the store" : "Sent for approval. Admins are emailed, and can approve it from the Approvals page.");
      reload();
    } catch (e) { toast.err(friendlyError(e)); } finally { setBusy(false); }
  };
  return (
    <>
      <PageHeader crumb="Purchasing" title={p.number} sub={`${p.poNumber} · ${p.outletName ?? p.channel.toLowerCase()} · prepared by ${p.createdByName} on ${fmtDate(p.createdAt)}`}
        actions={<><StatusBadge s={p.status} /><Button variant="ghost" onClick={() => router.push("/price-proposals/")}>Back</Button>
          {pol.canManagePricing && ["DRAFT", "REJECTED"].includes(p.status) && <><Button variant="ghost" loading={busy} onClick={() => act("cancel", "Proposal cancelled")}>Cancel proposal</Button><Button loading={busy} onClick={submit}>Sync to store (needs approval)</Button></>}
          {p.status === "PENDING_APPROVAL" && pol.canApprove && <Link href="/approvals/"><Button>Review approval</Button></Link>}</>} />
      {p.rejectNote && <p className="mb-4 rounded-xl bg-error-soft px-4 py-3 text-sm text-error-ink">Rejected: {p.rejectNote}</p>}
      {p.note && <p className="mb-4 text-sm text-gray-600">Note: {p.note}</p>}
      <Card><LinesTable lines={p.lines} rules={[]} editable={false} /></Card>
      <p className="mt-3 text-sm text-gray-500">Approving updates the selling price on the store for {p.lines.length} product(s). Store stock and everything else is untouched.</p>
    </>
  );
}

function Home() {
  const pol = useAuth((s) => s.me!.policy);
  const props = useLoad(() => get<Proposal[]>(wh("/pricing/proposals")));
  const pos = useLoad(() => get<PO[]>(wh("/purchase-orders")).then((r) => r.filter((p) => ["APPROVED", "PARTIALLY_RECEIVED", "RECEIVED"].includes(p.status))));
  const router = useRouter();
  return (
    <>
      <PageHeader crumb="Purchasing" title="Pricing & Store Sync" sub="Turn a purchase order's landed cost into selling prices, then send them to the store once an admin approves." />
      <Card className="mb-6 p-4"><Field label="Price a purchase order"><Select value="" onChange={(e) => e.target.value && router.push(`/price-proposals/?po=${e.target.value}`)}>
        <option value="">Choose an approved purchase order…</option>{(pos.data ?? []).map((p) => <option key={p.id} value={p.id}>{p.poNumber} · {p.supplierName}</option>)}</Select></Field></Card>
      <Card>
        {props.loading && !props.data ? <Spinner /> : props.error ? <div className="p-4"><ErrorBox text={props.error} retry={props.reload} /></div> : !props.data?.length ? <Empty text={pol.canManagePricing ? "No price proposals yet. Choose a purchase order above." : "No price proposals yet."} /> : (
          <Table head={["Proposal", "Purchase order", "For", "Items", "Status", "By", ""]}>
            {props.data.map((p) => <tr key={p.id}><Td className="font-semibold num">{p.number}</Td><Td>{p.poNumber}</Td><Td><Badge>{p.outletName ?? p.channel}</Badge></Td><Td>{p.lines.length}</Td><Td><StatusBadge s={p.status} /></Td><Td className="text-xs">{p.createdByName}<span className="block text-outline">{fmtDate(p.createdAt)}</span></Td><Td className="text-right"><Link className="font-medium text-brand-700 hover:underline" href={`/price-proposals/?id=${p.id}`}>Open</Link></Td></tr>)}
          </Table>
        )}
      </Card>
    </>
  );
}

function Router() {
  const q = useSearchParams(); const po = q.get("po"); const id = q.get("id");
  return id ? <Detail id={id} /> : po ? <Workspace poId={po} /> : <Home />;
}
export default function Page() { return <Suspense fallback={<Spinner />}><Router /></Suspense>; }
