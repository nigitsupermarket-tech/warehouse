"use client";
import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Printer, Pencil, Send, PackageCheck, Tag, XCircle } from "lucide-react";
import { get, post, wh, MASTER_TTL } from "@/lib/api";
import { outcome } from "@/lib/outcome";
import { BinSelect, ShelvingOnly } from "@/components/Stockbits";
import { useLoad } from "@/lib/useLoad";
import { useSymbols } from "@/lib/useSymbols";
import { friendlyError } from "@/lib/errors";
import { useAuth } from "@/store/auth";
import { toast } from "@/store/toast";
import { fmtDate, money, naira, qty } from "@/lib/format";
import { Grn, Location, PO, Settings } from "@/lib/types";
import { DocHeader, DocLines } from "@/components/DocView";
import { LandedPanel } from "@/components/LandedPanel";
import { Upload } from "@/components/Upload";
import { Button, Card, ErrorBox, Field, Input, Modal, PageHeader, Select, Spinner, StatusBadge } from "@/components/ui";

interface RecvLine { itemIndex: number; pieces: string; batchNo: string; expiryDate: string; binId: string }

function View() {
  const signOf = useSymbols();
  const id = useSearchParams().get("id") ?? "";
  const router = useRouter();
  const me = useAuth((s) => s.me)!; const pol = me.policy;
  const { data, loading, error, reload } = useLoad(async () => ({
    po: await get<PO>(wh(`/purchase-orders/${id}`)), locations: (await get<Location[]>(wh("/locations"), undefined, { ttl: MASTER_TTL })).filter((l) => l.isActive), grns: await get<Grn[]>(wh(`/grns?poId=${id}`)).catch(() => [] as Grn[]), settings: await get<Settings>(wh("/settings"), undefined, { ttl: MASTER_TTL }),
  }), [id]);
  const [recv, setRecv] = useState(false); const [loc, setLoc] = useState(""); const [lines, setLines] = useState<RecvLine[]>([]); const [grn, setGrn] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [ref, setRef] = useState(""); const [reqKey, setReqKey] = useState(""); const [pend, setPend] = useState<Record<number, number>>({});
  const [closeDlg, setCloseDlg] = useState(false); const [closeReason, setCloseReason] = useState("");

  const po = data?.po;
  useEffect(() => { if (po && data) setLoc(po.destinationId ?? data.locations[0]?.id ?? ""); }, [po?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (loading && !data) return <Spinner />;
  if (error || !po || !data) return <ErrorBox text={error ?? "Not found"} retry={reload} />;

  const costs = pol.canSeeCosts;
  const act = async (fn: () => Promise<any>, ok: (r: any) => string) => {
    setBusy(true);
    try { const r = await fn(); toast.ok(ok(r)); reload(); return r; } catch (e) { toast.err(friendlyError(e)); } finally { setBusy(false); }
  };
  const submit = () => act(() => post(wh(`/purchase-orders/${po.id}/submit`)), (r) => outcome(r, "Purchase order approved", "Sent to an admin for approval").text);
  const openReceive = () => {
    setLines(po.items.map((i, idx) => ({ itemIndex: idx, pieces: String(Math.max(0, i.unitQty * i.piecesPerUnit - (i.receivedPieces ?? 0))), batchNo: `${po.poNumber}-${idx + 1}`, expiryDate: "", binId: "" })));
    setGrn([]); setRef(""); setReqKey(crypto.randomUUID?.() ?? String(Date.now()) + Math.random()); setRecv(true);
    // Pieces already recorded in other delivery notes (waiting to be checked or approved) are not free to receive again.
    get<{ itemIndex: number; pending: number; available: number }[]>(wh(`/purchase-orders/${po.id}/outstanding`)).then((rows) => {
      setPend(Object.fromEntries(rows.map((r) => [r.itemIndex, r.pending])));
      setLines((ls) => ls.map((l) => ({ ...l, pieces: String(Math.min(Number(l.pieces), rows[l.itemIndex]?.available ?? Number(l.pieces))) })));
    }).catch(() => {});
  };
  const receive = async () => {
    const payload = lines.filter((l) => Number(l.pieces) > 0).map((l) => ({ itemIndex: l.itemIndex, pieces: Number(l.pieces), batchNo: l.batchNo.trim(), expiryDate: l.expiryDate || undefined, binId: l.binId || undefined }));
    if (!payload.length) return toast.err("Enter how many pieces arrived");
    if (payload.some((l) => !l.batchNo)) return toast.err("Every line needs a batch number");
    const r = await act(() => post(wh(`/purchase-orders/${po.id}/receive`), { locationId: loc, lines: payload, attachmentIds: grn, deliveryRef: ref.trim() || undefined, requestKey: reqKey }), (x) => x?.status === "AWAITING_VERIFICATION" ? `Delivery ${x.grnNo} recorded — a manager must check it before it goes to the owner` : outcome(x, "Stock received", "Receipt sent to an admin for approval").text);
    if (r) setRecv(false);
  };

  const showCostCols = costs && po.items.every((i) => i.unitCost != null);
  // Each line can be in its own currency; it was converted at its own locked rate when the order was saved.
  const lineCur = (l: any): string => l.currency || po.currency;
  const lineRate = (l: any): number => (l.rateNgn ?? (lineCur(l) === po.currency ? po.exchangeRate : 1)) || 1;
  const mixed = po.items.some((i) => (i.currency || po.currency) !== po.currency);
  const cols = [
    { head: "Product", cell: (l: any) => <><span className="font-medium">{l.name}</span><span className="block text-xs text-outline">{l.sku}</span></> },
    { head: "Unit", cell: (l: any) => l.unitName },
    { head: "Qty", right: true, cell: (l: any) => qty(l.unitQty), total: (r: any[]) => qty(r.reduce((s, x) => s + x.unitQty, 0)) },
    { head: "Pieces/unit", right: true, cell: (l: any) => qty(l.piecesPerUnit) },
    { head: "Pieces", right: true, cell: (l: any) => qty(l.unitQty * l.piecesPerUnit), total: (r: any[]) => qty(r.reduce((s, x) => s + x.unitQty * x.piecesPerUnit, 0)) },
    ...(showCostCols ? [
      { head: "Cost / pc", right: true, cell: (l: any) => { const c = lineCur(l); return money(l.unitCost, c, signOf(c)); } },
      { head: "Line total", right: true, cell: (l: any) => { const c = lineCur(l); return money(l.unitQty * l.piecesPerUnit * l.unitCost, c, signOf(c)); }, total: (r: any[]) => mixed ? "" : money(r.reduce((s, x) => s + x.unitQty * x.piecesPerUnit * x.unitCost, 0), po.currency, signOf(po.currency)) },
      ...(mixed ? [{ head: "In naira", right: true, cell: (l: any) => naira(l.unitQty * l.piecesPerUnit * l.unitCost * lineRate(l)), total: (r: any[]) => naira(r.reduce((s, x) => s + x.unitQty * x.piecesPerUnit * x.unitCost * lineRate(x), 0)) }] : []),
    ] : []),
  ];
  const fob = po.items.reduce((s, i) => s + i.unitQty * i.piecesPerUnit * (i.unitCost ?? 0), 0);
  const fobNgn = po.items.reduce((s, i) => s + i.unitQty * i.piecesPerUnit * (i.unitCost ?? 0) * lineRate(i), 0);
  const editable = po.status === "DRAFT" && pol.canEditPOs;
  const canReceive = pol.canMoveStock && ["APPROVED", "PARTIALLY_RECEIVED"].includes(po.status);

  return (
    <>
      <PageHeader crumb="Purchases & Costs" title={po.poNumber} sub={`${po.supplierName} · created ${fmtDate(po.createdAt)} by ${po.createdByName}`}
        actions={<>
          <StatusBadge s={po.status} />
          <Button variant="ghost" onClick={() => window.print()}><Printer className="h-4 w-4" />Print</Button>
          {editable && <Link href={`/purchase-orders/edit/?id=${po.id}`}><Button variant="ghost"><Pencil className="h-4 w-4" />Edit</Button></Link>}
          {editable && <Button loading={busy} onClick={submit}><Send className="h-4 w-4" />Submit</Button>}
          {po.status === "PENDING_APPROVAL" && pol.canApprove && <Link href="/approvals/"><Button>Review approval</Button></Link>}
          {canReceive && <Button onClick={openReceive}><PackageCheck className="h-4 w-4" />Receive goods</Button>}
          {pol.canViewPricing && costs && ["APPROVED", "PARTIALLY_RECEIVED", "RECEIVED"].includes(po.status) && (
            <Link href={`/price-proposals/?po=${po.id}`}><Button variant="soft"><Tag className="h-4 w-4" />Price &amp; sync to store</Button></Link>
          )}
          {!editable && ["PENDING_APPROVAL", "APPROVED", "PARTIALLY_RECEIVED"].includes(po.status) && (me.role === "ADMIN" || me.role === "MANAGER") && <Button variant="ghost" onClick={() => { setCloseReason(""); setCloseDlg(true); }}><XCircle className="h-4 w-4" />{po.status === "PARTIALLY_RECEIVED" ? "Close short" : "Cancel order"}</Button>}
          {editable && <Button variant="ghost" onClick={() => confirm("Cancel this purchase order?") && act(() => post(wh(`/purchase-orders/${po.id}/cancel`)), () => "Cancelled").then(() => router.push("/purchase-orders/"))}><XCircle className="h-4 w-4" />Cancel</Button>}
        </>} />

      <Card className="print-doc p-6">
        <DocHeader title="Purchase Order" number={po.poNumber} status={<StatusBadge s={po.status} />} meta={[
          ["Supplier", po.supplierName], ["Deliver to", po.destinationName ?? "—"], ["Expected", fmtDate(po.expectedDate)], ["Route", po.originNote || "—"],
          ...(costs ? [["Currency", po.currency === "NGN" ? "NGN" : `${po.currency} (${signOf(po.currency)}1 = ₦${po.exchangeRate.toLocaleString()})`] as [string, string]] : []),
        ]} />
        <DocLines lines={po.items as any} mode={po.unitDisplay} columns={cols} />
        {showCostCols && <p className="mt-3 text-right text-sm font-semibold">Order total: {mixed ? <span className="num">{naira(fobNgn)}</span> : <><span className="num">{money(fob, po.currency, signOf(po.currency))}</span>{po.currency !== "NGN" && <span className="ml-2 font-normal text-outline">≈ {naira(fobNgn)}</span>}</>}</p>}
        {showCostCols && mixed && <p className="mt-1 text-right text-xs text-outline">{[...new Set(po.items.map(lineCur))].map((c) => `${c} 1 = ₦${(po.items.find((i) => lineCur(i) === c)?.rateNgn ?? po.exchangeRate).toLocaleString()}`).join(" · ")}</p>}
        {po.notes && <p className="mt-4 text-sm text-ink-variant"><span className="label mr-2">Notes</span>{po.notes}</p>}
        <div className="mt-8 grid grid-cols-2 gap-8 text-xs text-outline"><div className="border-t border-ink pt-1">Prepared by {po.createdByName}</div><div className="border-t border-ink pt-1">Approved by {po.approvedByName ?? "—"}{po.approvedAt ? ` · ${fmtDate(po.approvedAt)}` : ""}</div></div>
      </Card>

      {costs && po.landed && (
        <section className="mt-8 no-print"><h2 className="mb-3 text-lg font-semibold">True cost & pricing</h2>
          <LandedPanel items={po.items} surcharges={po.surcharges} rate={po.exchangeRate} currency={po.currency} symbol={signOf(po.currency)} markupPct={data.settings.defaultMarkupPct} /></section>
      )}
      {!!po.attachmentIds?.length && <Card className="mt-6 p-5 no-print"><Upload kind="PO_SUPPLIER_INVOICE" label="Supplier invoice" value={po.attachmentIds} onChange={() => {}} disabled /></Card>}

      {!!data.grns.length && <Card className="mt-6 p-5 no-print"><h2 className="mb-2 font-semibold">Delivery notes</h2><ul className="divide-y divide-line/30 text-sm">{data.grns.map((g) => <li key={g.id} className="flex flex-wrap items-center justify-between gap-2 py-2"><span><b>{g.grnNo}</b> · {g.deliveryRef || "no supplier note"} · {g.lines.reduce((a, l) => a + l.pieces, 0)} pieces into {g.locationName}{g.discrepancyPieces ? ` · count differed by ${g.discrepancyPieces}` : ""}</span><StatusBadge s={g.status} /></li>)}</ul></Card>}
      <Modal open={closeDlg} onClose={() => setCloseDlg(false)} title={po.status === "PARTIALLY_RECEIVED" ? "Close order short" : "Cancel purchase order"}
        footer={<><Button variant="ghost" onClick={() => setCloseDlg(false)}>Back</Button><Button variant="danger" loading={busy} onClick={async () => { const r = await act(() => post(wh(`/purchase-orders/${po.id}/cancel`), { reason: closeReason }), (x) => outcome(x, "Order closed", "Request sent — only the owner can authorize cancelling an approved order").text); if (r) setCloseDlg(false); }}>{pol.canApprove ? "Confirm" : "Send request"}</Button></>}>
        <div className="space-y-3"><p className="text-sm">{po.status === "PARTIALLY_RECEIVED" ? "What has already arrived stays in stock. The rest can no longer be received." : "Nothing can be received against this order afterwards."} {!pol.canApprove && "The owner must authorize this."}</p>
          <Field label="Reason (required)"><Input value={closeReason} onChange={(e) => setCloseReason(e.target.value)} /></Field></div>
      </Modal>
      <Modal wide open={recv} onClose={() => setRecv(false)} title={`Receive goods · ${po.poNumber}`}
        footer={<><Button variant="ghost" onClick={() => setRecv(false)}>Cancel</Button><Button loading={busy} onClick={receive}>Confirm receipt</Button></>}>
        <div className="space-y-4">
          <Field label="Supplier delivery note no." hint="One per physical delivery. The same number cannot be recorded twice for this order."><Input value={ref} onChange={(e) => setRef(e.target.value)} placeholder="e.g. DN-48213" /></Field>
          <Field label="Receiving location"><Select value={loc} onChange={(e) => { setLoc(e.target.value); setLines((a) => a.map((x) => ({ ...x, binId: "" }))); }}>{data.locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</Select></Field>
          {po.items.map((i, idx) => {
            const left = i.unitQty * i.piecesPerUnit - (i.receivedPieces ?? 0) - (pend[idx] ?? 0); const l = lines[idx]; if (!l) return null;
            return (
              <div key={idx} className={left <= 0 ? "opacity-50" : ""}>
                <p className="text-sm font-medium">{i.name} <span className="text-xs font-normal text-outline">· {qty(Math.max(0, left))} pieces still free to receive{pend[idx] ? ` (${qty(pend[idx])} already in other delivery notes)` : ""}</span></p>
                <div className="mt-1 grid gap-3 sm:grid-cols-3">
                  <Field label="Pieces received"><Input type="number" min="0" max={Math.max(0, left)} disabled={left <= 0} value={l.pieces} onChange={(e) => setLines((a) => a.map((x, k) => (k === idx ? { ...x, pieces: e.target.value } : x)))} /></Field>
                  <Field label="Batch / lot no."><Input value={l.batchNo} onChange={(e) => setLines((a) => a.map((x, k) => (k === idx ? { ...x, batchNo: e.target.value } : x)))} /></Field>
                  <Field label="Expiry date"><Input type="date" value={l.expiryDate} onChange={(e) => setLines((a) => a.map((x, k) => (k === idx ? { ...x, expiryDate: e.target.value } : x)))} /></Field>
                  <ShelvingOnly><div className="sm:col-span-3"><Field label="Put away on shelf / line (optional)"><BinSelect locationId={loc} value={l.binId} onChange={(v) => setLines((a) => a.map((x, k) => (k === idx ? { ...x, binId: v } : x)))} /></Field></div></ShelvingOnly>
                </div>
              </div>
            );
          })}
          <Upload kind="GOODS_RECEIPT" label="Goods received note" required={data.settings.requiredUploads.includes("GOODS_RECEIPT")} value={grn} onChange={setGrn} />
          {!pol.canApprove && <p className="rounded-lg bg-amber-soft px-3 py-2 text-xs text-amber-ink">An admin must approve this receipt before the stock is added.</p>}
        </div>
      </Modal>
    </>
  );
}

export default function Page() { return <Suspense fallback={<Spinner />}><View /></Suspense>; }
