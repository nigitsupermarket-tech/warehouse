"use client";
import { Paged } from "@/components/Pagination";
import { useState } from "react";
import { Check, X } from "lucide-react";
import { get, post, wh } from "@/lib/api";
import { useLoad } from "@/lib/useLoad";
import { useStored } from "@/lib/useStored";
import { friendlyError } from "@/lib/errors";
import { useAuth } from "@/store/auth";
import { toast } from "@/store/toast";
import { fmtDateTime } from "@/lib/format";
import { Approval } from "@/lib/types";
import { DetailsView } from "@/components/ApprovalDetails";
import { Badge, Button, Card, ErrorBox, Field, Modal, PageHeader, Select, Spinner, StatusBadge, Textarea } from "@/components/ui";

const ACTIONS: Record<string, string> = { PO_SUBMIT: "Purchase order", PO_RECEIVE: "Goods receipt", TRANSFER: "Transfer", ADJUSTMENT: "Adjustment", STORE_INVOICE: "Stock invoice", RELOCATE: "Shelf move", PRODUCT_SAVE: "Product", PRICE_SYNC: "Price sync to store", IMPORT: "Import", DELETE_RECORD: "Delete a record", PO_CANCEL: "Cancel purchase order", STOCKTAKE_ADJUST: "Stocktake adjustment", REVERSAL: "Reverse a movement" };

export default function Approvals() {
  const me = useAuth((s) => s.me)!; const pol = me.policy;
  // Admins decide everything. Managers decide deletions only (in the app; the emailed one-click link is for admins).
  const canDecide = (a: Approval) => pol.canApprove || (a.action === "DELETE_RECORD" && me.role === "MANAGER");
  const [status, setStatus] = useStored("approval-status", { v: "PENDING" }).slice(0, 2) as [{ v: string }, (v: { v: string }) => void];
  const { data, loading, error, reload } = useLoad(() => get<Approval[]>(wh("/approvals"), status.v ? { status: status.v } : undefined), [status.v]);
  const [view, setView] = useState<Approval | null>(null);
  const [dlg, setDlg] = useState<{ a: Approval; approve: boolean } | null>(null); const [note, setNote] = useState(""); const [busy, setBusy] = useState(false);
  const decide = async () => {
    if (!dlg) return; setBusy(true);
    try { await post(wh(`/approvals/${dlg.a.id}/${dlg.approve ? "approve" : "reject"}`), { note }); toast.ok(dlg.approve ? "Approved and applied" : "Rejected"); setDlg(null); setNote(""); reload(); }
    catch (e) { toast.err(friendlyError(e)); } finally { setBusy(false); }
  };
  return (
    <>
      <PageHeader crumb="To the Store" title="Approvals" sub={pol.canApprove ? "Requests from managers and warehouse staff. Admins are emailed for each one, so you can decide here or from the link in the email." : me.role === "MANAGER" ? "Your requests, and delete requests from staff that you can approve." : "Your requests and where they stand."} />
      <Card>
        <div className="flex items-center gap-3 border-b border-line/40 px-5 py-3"><span className="label">Show</span>
          <Select className="!w-auto" value={status.v} onChange={(e) => setStatus({ v: e.target.value })}><option value="PENDING">Waiting / failed</option><option value="APPROVED">Approved & applied</option><option value="REJECTED">Rejected</option><option value="">All</option></Select></div>
        {loading && !data ? <Spinner /> : error ? <div className="p-4"><ErrorBox text={error} retry={reload} /></div> : !data?.length ? <p className="py-12 text-center text-sm text-outline">Nothing here.</p> : (
          <Paged rows={data} resetKey={status.v}>{(rows) => <ul className="divide-y divide-line/30">{rows.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
              <div className="min-w-0"><div className="flex items-center gap-2"><Badge tone="blue">{ACTIONS[a.action] ?? a.action}</Badge><StatusBadge s={a.status} /></div>
                <p className="mt-1 font-medium">{a.summary}</p>
                {a.status === "FAILED" && <p className="text-xs text-error">Could not be applied: {a.failureReason ?? "unknown reason"}</p>}
                {a.verifiedByName && <p className="text-xs text-blue-700">Checked by {a.verifiedByName}{a.verifyNote ? ` — ${a.verifyNote}` : ""}</p>}
                <p className="text-xs text-outline">{a.requestedByName} ({a.requestedByRole}) · {fmtDateTime(a.createdAt)}{a.reviewedByName ? ` · ${a.status.toLowerCase()} by ${a.reviewedByName}` : ""}{a.reviewNote ? ` — “${a.reviewNote}”` : ""}</p></div>
              <div className="flex flex-wrap gap-2"><Button variant="ghost" size="sm" onClick={() => setView(a)}>Details</Button>{["PENDING", "FAILED"].includes(a.status) && canDecide(a) && <><Button variant="ghost" size="sm" onClick={() => setDlg({ a, approve: false })}><X className="h-4 w-4" />Reject</Button><Button size="sm" onClick={() => setDlg({ a, approve: true })}><Check className="h-4 w-4" />{a.status === "FAILED" ? "Retry" : "Approve"}</Button></>}</div>
            </li>))}</ul>}</Paged>
        )}
      </Card>
      <Modal wide open={!!view} onClose={() => setView(null)} title="Request details" footer={<Button variant="ghost" onClick={() => setView(null)}>Close</Button>}>
        {view && <div className="space-y-3"><p className="text-xs text-outline">{ACTIONS[view.action] ?? view.action} · requested by {view.requestedByName} ({view.requestedByRole}) · {fmtDateTime(view.createdAt)}{view.attempts ? ` · ${view.attempts} attempt(s)` : ""}</p>
          <DetailsView d={view.details} evidence={view.evidenceIds?.length} verifiedBy={view.verifiedByName} verifyNote={view.verifyNote} failure={view.failureReason} /></div>}
      </Modal>
      <Modal open={!!dlg} onClose={() => setDlg(null)} title={dlg?.approve ? "Approve request" : "Reject request"}
        footer={<><Button variant="ghost" onClick={() => setDlg(null)}>Back</Button><Button variant={dlg?.approve ? "primary" : "danger"} loading={busy} onClick={decide}>{dlg?.approve ? "Approve & apply" : "Reject"}</Button></>}>
        {dlg && <div className="space-y-3"><p className="text-sm">{dlg.a.summary}</p><Field label={dlg.approve ? "Note (optional)" : "Reason (shown to requester)"}><Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} /></Field></div>}
      </Modal>
    </>
  );
}
