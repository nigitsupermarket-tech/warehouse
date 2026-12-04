"use client";
import { Credit } from "@/components/Credit";
import Link from "next/link";
import { Suspense, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { Printer, Pencil, Send, XCircle } from "lucide-react";
import { get, post, wh } from "@/lib/api";
import { useLoad } from "@/lib/useLoad";
import { friendlyError } from "@/lib/errors";
import { useAuth } from "@/store/auth";
import { toast } from "@/store/toast";
import { fmtDate, naira, qty } from "@/lib/format";
import { Invoice } from "@/lib/types";
import { DocHeader, DocLines } from "@/components/DocView";
import { Upload } from "@/components/Upload";
import { Button, Card, ErrorBox, Modal, PageHeader, Spinner, StatusBadge } from "@/components/ui";
import { Truck } from "lucide-react";

function View() {
  const id = useSearchParams().get("id") ?? ""; const router = useRouter(); const pol = useAuth((s) => s.me)!.policy;
  const { data: inv, loading, error, reload } = useLoad(() => get<Invoice>(wh(`/invoices/${id}`)), [id]);
  const [busy, setBusy] = useState(false); const [dlg, setDlg] = useState(false); const [note, setNote] = useState("");
  const isRest = inv?.toType === "RESTAURANT";
  const tr = useLoad(() => (isRest ? get<any>(wh(`/transfers/${id}`)) : Promise.resolve(null)), [id, isRest, inv?.status]);
  if (loading && !inv) return <Spinner />;
  if (error || !inv) return <ErrorBox text={error ?? "Not found"} retry={reload} />;
  const act = async (fn: () => Promise<any>, ok: (r: any) => string) => { setBusy(true); try { const r = await fn(); toast.ok(ok(r)); reload(); } catch (e) { toast.err(friendlyError(e)); } finally { setBusy(false); } };
  const editable = ["DRAFT", "REJECTED"].includes(inv.status) && pol.canMoveStock;
  const cols = [
    { head: "Product", cell: (l: any) => <><span className="font-medium">{l.name}</span><span className="block text-xs text-outline">{l.sku}</span></> },
    { head: "Unit", cell: (l: any) => l.unitName },
    { head: "Qty", right: true, cell: (l: any) => qty(l.unitQty), total: (r: any[]) => qty(r.reduce((s, x) => s + x.unitQty, 0)) },
    { head: "Pieces", right: true, cell: (l: any) => qty(l.pieces), total: (r: any[]) => qty(r.reduce((s, x) => s + x.pieces, 0)) },
    { head: "Price / pc", right: true, cell: (l: any) => naira(l.unitPrice) },
    { head: "Amount", right: true, cell: (l: any) => naira(l.lineTotal), total: (r: any[]) => naira(r.reduce((s, x) => s + x.lineTotal, 0)) },
  ];
  return (
    <>
      <PageHeader crumb="To the Store" title={inv.invoiceNo} sub={`${inv.fromName} → ${inv.toName}`} actions={<>
        <StatusBadge s={inv.status} /><Button variant="ghost" onClick={() => window.print()}><Printer className="h-4 w-4" />Print</Button>
        {editable && <Link href={`/invoices/edit/?id=${inv.id}`}><Button variant="ghost"><Pencil className="h-4 w-4" />Edit</Button></Link>}
        {editable && <Button loading={busy} onClick={() => act(() => post(wh(`/invoices/${inv.id}/submit`)), (r) => (r.status === "APPLIED" ? "Approved: stock moved to the store" : "Sent to an admin for approval"))}><Send className="h-4 w-4" />Submit for approval</Button>}
        {editable && <Button variant="ghost" onClick={() => confirm("Cancel this invoice?") && act(() => post(wh(`/invoices/${inv.id}/cancel`)), () => "Cancelled").then(() => router.push("/invoices/"))}><XCircle className="h-4 w-4" />Cancel</Button>}
        {isRest && inv.status === "APPROVED" && pol.canMoveStock && <Button onClick={() => setDlg(true)}><Truck className="h-4 w-4" />Confirm dispatch</Button>}
        {inv.status === "PENDING_APPROVAL" && pol.canApprove && <Link href="/approvals/"><Button>Review approval</Button></Link>}
      </>} />
      {inv.status === "REJECTED" && <p className="mb-4 rounded-lg bg-error-soft px-4 py-3 text-sm text-error-ink no-print"><b>Rejected.</b> {inv.rejectNote || "No reason given."} Edit and resubmit.</p>}
      <Card className="print-doc p-6">
        <DocHeader title="Delivery Invoice" number={inv.invoiceNo} status={<StatusBadge s={inv.status} />} meta={[["From", inv.fromName], ["To", inv.toName], ["Date", fmtDate(inv.createdAt)], ["Prepared by", inv.createdByName]]} />
        <DocLines lines={inv.items as any} mode={inv.unitDisplay} columns={cols} />
        <p className="mt-4 text-right text-lg font-bold">Total <span className="num">{naira(inv.totalNgn)}</span></p>
        {inv.notes && <p className="mt-3 text-sm text-ink-variant"><span className="label mr-2">Notes</span>{inv.notes}</p>}
        <div className="mt-10 grid grid-cols-3 gap-8 text-xs text-outline"><div className="border-t border-ink pt-1">Released by (warehouse)</div><div className="border-t border-ink pt-1">Received by (store)</div><div className="border-t border-ink pt-1">Approved by {inv.approvedByName ?? "—"}{inv.approvedAt ? ` · ${fmtDate(inv.approvedAt)}` : ""}</div></div>
      </Card>
      <Credit />
      {isRest && tr.data && <Card className="mt-6 p-5 no-print"><h2 className="mb-3 font-bold">Transfer progress</h2>
        <p className="mb-3 text-sm text-ink-variant">Stock leaves the warehouse when dispatch is confirmed, and reaches the restaurant only when the restaurant counts it in. The two stock records stay separate.</p>
        {tr.data.approvals.length > 0 && <div className="mb-3"><p className="label mb-1">Approval</p><ul className="space-y-0.5 text-sm">{tr.data.approvals.map((a: any) => <li key={a.id}>{a.status} · asked by {a.requestedByName}{a.reviewedByName ? ` · decided by ${a.reviewedByName}` : ""}{a.reviewNote ? ` · “${a.reviewNote}”` : ""}</li>)}</ul></div>}
        {inv.dispatchedAt && <p className="mb-3 text-sm">Dispatched {fmtDate(inv.dispatchedAt)} by {inv.dispatchedByName}.</p>}
        <p className="label mb-1">Receipts from the restaurant</p>
        {tr.data.receipts.length ? <ul className="space-y-1 text-sm">{tr.data.receipts.map((r: any) => <li key={r.id}>{fmtDate(r.receivedAt)} · {r.receivedByName} · {r.lines.map((l: any) => `${l.name}: ${qty(l.good)} good${l.damaged ? `, ${qty(l.damaged)} damaged` : ""}${l.wrong ? `, ${qty(l.wrong)} wrong item` : ""}`).join("; ")}{r.isFinal ? " · final" : ""}</li>)}</ul> : <p className="text-sm text-outline">Nothing received yet.</p>}
        {tr.data.discrepancies.length > 0 && <div className="mt-3"><p className="label mb-1">Differences</p><ul className="space-y-0.5 text-sm">{tr.data.discrepancies.map((d: any) => <li key={d.id}>{String(d.type).replace(/_/g, " ").toLowerCase()} · {d.itemName} · {qty(d.qty)} · {d.status === "OPEN" ? "open" : String(d.resolution ?? "resolved").replace(/_/g, " ").toLowerCase()}</li>)}</ul></div>}
      </Card>}
      <Modal open={dlg} onClose={() => setDlg(false)} title="Confirm dispatch" footer={<><Button variant="ghost" onClick={() => setDlg(false)}>Not yet</Button><Button loading={busy} onClick={() => act(() => post(wh(`/invoices/${inv.id}/dispatch`), { note: note || undefined }), () => "Dispatched: warehouse stock reduced").then(() => setDlg(false))}>Goods have left</Button></>}>
        <p className="mb-3 text-sm text-ink-variant">This takes the invoiced quantities out of warehouse stock and cannot be edited afterwards. Do this when the goods physically leave.</p>
        <label className="label">Note (optional)</label><input className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Driver, vehicle, seal number…" />
      </Modal>
      {!!inv.attachmentIds?.length && <Card className="mt-6 p-5 no-print"><Upload kind="DISPATCH_PROOF" label="Dispatch proof" value={inv.attachmentIds} onChange={() => {}} disabled /></Card>}
    </>
  );
}
export default function Page() { return <Suspense fallback={<Spinner />}><View /></Suspense>; }
