"use client";
import { Paged } from "@/components/Pagination";
import Link from "next/link";
import { useState } from "react";
import { get, post, wh } from "@/lib/api";
import { useLoad } from "@/lib/useLoad";
import { friendlyError } from "@/lib/errors";
import { useAuth } from "@/store/auth";
import { toast } from "@/store/toast";
import { fmtDate, naira, qty } from "@/lib/format";
import { Badge, Button, Card, ErrorBox, Modal, PageHeader, Spinner, StatusBadge } from "@/components/ui";

const RES = [["WRITTEN_OFF", "Write off: lost or spoiled in transit"], ["RESEND", "Send the shortfall again"], ["CREDIT_DUE", "Credit is due"], ["RETURNED", "Goods returned to the warehouse"], ["ACCEPTED", "Accepted as is"]];
export default function Transfers() {
  const pol = useAuth((s) => s.me)!.policy; const [tab, setTab] = useState<"all" | "out" | "disc">("out");
  const all = useLoad(() => get<any[]>(wh("/transfers")), []); const out = useLoad(() => get<any[]>(wh("/transfers/outstanding")), []); const disc = useLoad(() => get<any>(wh("/transfers/discrepancies")), []);
  const [r, setR] = useState<any>(null); const [res, setRes] = useState("WRITTEN_OFF"); const [note, setNote] = useState(""); const [busy, setBusy] = useState(false);
  const reload = () => { all.reload(); out.reload(); disc.reload(); };
  const resolve = async () => { setBusy(true); try { await post(wh(`/transfers/discrepancies/${r.id}/resolve`), { resolution: res, note }); toast.ok("Resolved"); setR(null); setNote(""); reload(); } catch (e) { toast.err(friendlyError(e)); } finally { setBusy(false); } };
  const err = all.error || out.error || disc.error;
  const open = (disc.data?.rows ?? []).filter((x: any) => x.status === "OPEN");
  const tabs: [typeof tab, string, number | null][] = [["out", "On the way", out.data?.length ?? null], ["disc", "Differences", open.length], ["all", "All transfers", null]];
  return (<>
    <PageHeader title="Restaurant transfers" sub="Goods sent to the restaurant: what is still out, and what did not match when counted." />
    {err && <ErrorBox text={err} retry={reload} />}
    <div className="mb-4 flex gap-2">{tabs.map(([k, t, n]) => <button key={k} onClick={() => setTab(k)} className={`rounded-xl px-3 py-1.5 text-sm font-medium ${tab === k ? "bg-brand-50 text-brand-700" : "text-gray-600 hover:bg-gray-100"}`}>{t}{n ? ` (${n})` : ""}</button>)}</div>
    {tab === "out" && (out.loading && !out.data ? <Spinner /> : <Card><Paged rows={out.data ?? []} resetKey={tab}>{(rows: any[]) => <table className="w-full text-sm"><thead className="text-left text-xs text-outline"><tr><th className="p-3">Invoice</th><th>To</th><th>Sent</th><th className="text-right">Sent pcs</th><th className="text-right">Still out</th><th className="text-right">Value</th><th className="p-3">Status</th></tr></thead><tbody>
      {rows.map((x) => <tr key={x.id} className="border-t border-gray-100"><td className="p-3 font-semibold"><Link href={`/invoices/view/?id=${x.id}`} className="hover:underline">{x.invoiceNo}</Link></td><td>{x.toName}</td><td>{fmtDate(x.dispatchedAt)} · {x.daysOut}d{x.overdue && <> <Badge tone="red">Overdue</Badge></>}</td><td className="text-right">{qty(x.sentPieces)}</td><td className="text-right font-semibold">{qty(x.outstandingPieces)}</td><td className="text-right">{naira(x.outstandingValue)}</td><td className="p-3"><StatusBadge s={x.status} /></td></tr>)}
      {!out.data?.length && <tr><td colSpan={7} className="p-6 text-center text-outline">Nothing is waiting to be received.</td></tr>}</tbody></table>}</Paged></Card>)}
    {tab === "disc" && (disc.loading && !disc.data ? <Spinner /> : <Card><Paged rows={disc.data?.rows ?? []} resetKey={tab}>{(rows: any[]) => <table className="w-full text-sm"><thead className="text-left text-xs text-outline"><tr><th className="p-3">Transfer</th><th>Item</th><th>What happened</th><th className="text-right">Qty</th><th>Reason</th><th className="p-3">Status</th></tr></thead><tbody>
      {rows.map((x: any) => <tr key={x.id} className="border-t border-gray-100"><td className="p-3 text-xs">{x.transferRef}</td><td className="font-semibold">{x.itemName}</td><td>{String(x.type).replace(/_/g, " ").toLowerCase()}</td><td className="text-right">{qty(x.qty)} {x.unit}</td><td className="text-xs">{x.reason ?? "—"}</td><td className="p-3">{x.status === "OPEN" ? (pol.canApprove ? <Button size="sm" onClick={() => setR(x)}>Resolve</Button> : <Badge tone="red">Open</Badge>) : <Badge tone="green">{String(x.resolution).replace(/_/g, " ").toLowerCase()}</Badge>}</td></tr>)}
      {!disc.data?.rows.length && <tr><td colSpan={6} className="p-6 text-center text-outline">No differences reported.</td></tr>}</tbody></table>}</Paged></Card>)}
    {tab === "all" && (all.loading && !all.data ? <Spinner /> : <Card><Paged rows={all.data ?? []} resetKey={tab}>{(rows: any[]) => <table className="w-full text-sm"><thead className="text-left text-xs text-outline"><tr><th className="p-3">Invoice</th><th>To</th><th>Prepared</th><th>Approved</th><th>Dispatched</th><th className="p-3">Status</th></tr></thead><tbody>
      {rows.map((x) => <tr key={x.id} className="border-t border-gray-100"><td className="p-3 font-semibold"><Link href={`/invoices/view/?id=${x.id}`} className="hover:underline">{x.invoiceNo}</Link></td><td>{x.toName}</td><td>{x.createdByName}</td><td>{x.approvedByName ?? "—"}</td><td>{x.dispatchedByName ?? "—"}</td><td className="p-3"><StatusBadge s={x.status} /></td></tr>)}
      {!all.data?.length && <tr><td colSpan={6} className="p-6 text-center text-outline">No transfers yet.</td></tr>}</tbody></table>}</Paged></Card>)}
    <Modal open={!!r} onClose={() => setR(null)} title="Resolve difference" footer={<><Button variant="ghost" onClick={() => setR(null)}>Cancel</Button><Button loading={busy} disabled={note.trim().length < 3} onClick={resolve}>Resolve</Button></>}>
      <div className="space-y-3 text-sm"><p>{r?.itemName}: {String(r?.type ?? "").replace(/_/g, " ").toLowerCase()} · {qty(r?.qty ?? 0)} {r?.unit}</p>
        <select className="w-full rounded-lg border border-gray-300 px-3 py-2" value={res} onChange={(e) => setRes(e.target.value)}>{RES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        <input className="w-full rounded-lg border border-gray-300 px-3 py-2" placeholder="Note (required)" value={note} onChange={(e) => setNote(e.target.value)} /></div>
    </Modal>
  </>);
}
