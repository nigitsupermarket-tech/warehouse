"use client";
import { Paged } from "@/components/Pagination";
import { useState } from "react";
import { get, post, wh } from "@/lib/api";
import { useLoad } from "@/lib/useLoad";
import { friendlyError } from "@/lib/errors";
import { useAuth } from "@/store/auth";
import { toast } from "@/store/toast";
import { fmtDateTime, qty } from "@/lib/format";
import { Grn } from "@/lib/types";
import { Badge, Button, Card, ErrorBox, Field, Input, Modal, PageHeader, Select, Spinner, StatusBadge } from "@/components/ui";

/** Deliveries (goods received notes). A manager checks what actually arrived; the owner then authorizes it. */
export default function Deliveries() {
  const me = useAuth((s) => s.me)!;
  const [status, setStatus] = useState("PENDING");
  const { data, loading, error, reload } = useLoad(() => get<Grn[]>(wh("/grns"), status ? { status } : undefined), [status]);
  const [g, setG] = useState<Grn | null>(null); const [counts, setCounts] = useState<string[]>([]); const [note, setNote] = useState(""); const [busy, setBusy] = useState(false);
  const open = (x: Grn) => { setG(x); setCounts(x.lines.map((l) => String(l.pieces))); setNote(""); };
  const diff = g ? Math.abs(g.lines.reduce((s, l) => s + l.pieces, 0) - counts.reduce((s, c) => s + (Number(c) || 0), 0)) : 0;
  const verify = async () => {
    if (!g) return; setBusy(true);
    try { await post(wh(`/grns/${g.id}/verify`), { counts: counts.map(Number), note }); toast.ok("Checked — sent to the owner for approval"); setG(null); reload(); }
    catch (e) { toast.err(friendlyError(e)); } finally { setBusy(false); }
  };
  return (
    <>
      <PageHeader crumb="To the Store" title="Deliveries" sub="One delivery note per physical delivery. When checking is switched on, a manager counts what arrived before the owner is asked to approve it." />
      <Card>
        <div className="flex items-center gap-3 border-b border-line/40 px-5 py-3"><span className="label">Show</span>
          <Select className="!w-auto" value={status} onChange={(e) => setStatus(e.target.value)}><option value="PENDING">Waiting to be checked</option><option value="VERIFIED">Checked, awaiting owner</option><option value="RECEIVED">Received</option><option value="REJECTED">Rejected</option><option value="CANCELLED">Cancelled</option><option value="">All</option></Select></div>
        {loading && !data ? <Spinner /> : error ? <div className="p-4"><ErrorBox text={error} retry={reload} /></div> : !data?.length ? <p className="py-12 text-center text-sm text-outline">No deliveries here.</p> : (
          <Paged rows={data} resetKey={status}>{(rows) => <ul className="divide-y divide-line/30">{rows.map((x) => (
            <li key={x.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
              <div><div className="flex items-center gap-2"><b>{x.grnNo}</b><StatusBadge s={x.status} />{x.discrepancyPieces > 0 && <Badge tone="amber">count differed by {x.discrepancyPieces}</Badge>}</div>
                <p className="text-sm">{x.poNumber} · {x.deliveryRef || "no supplier note"} · {qty(x.lines.reduce((s, l) => s + l.pieces, 0))} pieces into {x.locationName}</p>
                <p className="text-xs text-outline">Recorded by {x.createdByName} · {fmtDateTime(x.createdAt)}{x.verifiedByName ? ` · checked by ${x.verifiedByName}` : ""}</p></div>
              {x.status === "PENDING" && me.policy.canVerify && x.createdByName !== me.name && <Button size="sm" onClick={() => open(x)}>Check delivery</Button>}
            </li>))}</ul>}</Paged>)}
      </Card>
      <Modal open={!!g} onClose={() => setG(null)} title={g ? `Check ${g.grnNo}` : ""} footer={<><Button variant="ghost" onClick={() => setG(null)}>Back</Button><Button loading={busy} onClick={verify}>Confirm count</Button></>}>
        {g && <div className="space-y-3"><p className="text-sm">Count what is physically on the pallet and enter it beside what was recorded.</p>
          {g.lines.map((l, i) => <div key={i} className="grid grid-cols-3 items-end gap-3"><div className="col-span-2 text-sm"><b>Line {l.itemIndex + 1}</b> · batch {l.batchNo}<br /><span className="text-outline">Recorded {qty(l.pieces)}</span></div><Field label="Counted"><Input type="number" min="0" value={counts[i]} onChange={(e) => setCounts((c) => c.map((x, k) => (k === i ? e.target.value : x)))} /></Field></div>)}
          {diff > 0 && <p className="rounded-lg bg-amber-soft px-3 py-2 text-xs text-amber-ink">Your count differs from the delivery note by {diff} pieces. Say why below.</p>}
          <Field label={diff > 0 ? "Why does it differ? (required)" : "Note (optional)"}><Input value={note} onChange={(e) => setNote(e.target.value)} /></Field>
          <p className="text-xs text-outline">Your check is recorded on the request, but only the owner can authorize it.</p></div>}
      </Modal>
    </>
  );
}
