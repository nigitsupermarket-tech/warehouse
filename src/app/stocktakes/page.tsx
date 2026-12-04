"use client";
import Link from "next/link";
import { useState } from "react";
import { get, post, wh, MASTER_TTL } from "@/lib/api";
import { useLoad } from "@/lib/useLoad";
import { friendlyError } from "@/lib/errors";
import { useAuth } from "@/store/auth";
import { toast } from "@/store/toast";
import { fmtDateTime } from "@/lib/format";
import { Location, Stocktake } from "@/lib/types";
import { Button, Card, ErrorBox, Field, Input, Modal, PageHeader, Select, Spinner, StatusBadge } from "@/components/ui";
import { useRouter } from "next/navigation";
import { ShelvingOnly, BinSelect } from "@/components/Stockbits";

export default function Stocktakes() {
  const me = useAuth((s) => s.me)!; const router = useRouter();
  const { data, loading, error, reload } = useLoad(async () => ({ rows: await get<Stocktake[]>(wh("/stocktakes")), locations: (await get<Location[]>(wh("/locations"), undefined, { ttl: MASTER_TTL })).filter((l) => l.isActive), people: me.policy.canStocktake ? await get<{ id: string; name: string; role: string }[]>(wh("/access/users")).catch(() => []) : [] }));
  const [dlg, setDlg] = useState(false); const [f, setF] = useState({ locationId: "", binId: "", blind: true, note: "", assigned: [] as string[] }); const [busy, setBusy] = useState(false);
  const start = async () => {
    setBusy(true);
    try { const r = await post<Stocktake>(wh("/stocktakes"), { locationId: f.locationId, binIds: f.binId ? [f.binId] : undefined, blind: f.blind, note: f.note || undefined, assignedTo: f.assigned }); toast.ok(`Count started: ${r.lineCount} lines`); router.push(`/stocktakes/view/?id=${r.id}`); }
    catch (e) { toast.err(friendlyError(e)); } finally { setBusy(false); }
  };
  return (
    <>
      <PageHeader crumb="Warehouse & Stock" title="Stocktakes" sub="Count what is really on the shelves, compare it with the books, and let the owner approve any correction. Counting never changes stock by itself." actions={me.policy.canStocktake ? <Button onClick={() => { setF({ locationId: data?.locations[0]?.id ?? "", binId: "", blind: true, note: "", assigned: [] }); setDlg(true); }}>Start a stocktake</Button> : undefined} />
      <Card>
        {loading && !data ? <Spinner /> : error ? <div className="p-4"><ErrorBox text={error} retry={reload} /></div> : !data?.rows.length ? <p className="py-12 text-center text-sm text-outline">No stocktakes yet.</p> : (
          <ul className="divide-y divide-line/30">{data.rows.map((s) => (
            <li key={s.id}><Link href={`/stocktakes/view/?id=${s.id}`} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 hover:bg-surface-low">
              <div><div className="flex items-center gap-2"><b>{s.number}</b><StatusBadge s={s.status} /></div><p className="text-sm">{s.locationName}{s.note ? ` · ${s.note}` : ""}</p>
                <p className="text-xs text-outline">Started by {s.createdByName} · {fmtDateTime(s.startedAt)}{s.assignedToNames?.length ? ` · counting: ${s.assignedToNames.join(", ")}` : ""}</p></div></Link></li>))}</ul>)}
      </Card>
      <Modal open={dlg} onClose={() => setDlg(false)} title="Start a stocktake" footer={<><Button variant="ghost" onClick={() => setDlg(false)}>Cancel</Button><Button loading={busy} onClick={start}>Start counting</Button></>}>
        <div className="space-y-4">
          <Field label="Location"><Select value={f.locationId} onChange={(e) => setF({ ...f, locationId: e.target.value, binId: "" })}>{data?.locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</Select></Field>
          <ShelvingOnly><Field label="Only this shelf / line (optional)"><BinSelect locationId={f.locationId} value={f.binId} onChange={(v) => setF({ ...f, binId: v })} /></Field></ShelvingOnly>
          <Field label="Who counts?" hint="Pick people assigned to this count. Leave empty to count yourself."><div className="flex flex-wrap gap-2">{data?.people.map((p) => <label key={p.id} className="flex items-center gap-1.5 rounded-lg border border-line/50 px-2 py-1 text-sm"><input type="checkbox" checked={f.assigned.includes(p.id)} onChange={() => setF({ ...f, assigned: f.assigned.includes(p.id) ? f.assigned.filter((x) => x !== p.id) : [...f.assigned, p.id] })} />{p.name}</label>)}</div></Field>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.blind} onChange={(e) => setF({ ...f, blind: e.target.checked })} />Blind count — hide the system quantity until counting is handed in</label>
          <Field label="Note"><Input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder="e.g. Month-end count" /></Field>
        </div>
      </Modal>
    </>
  );
}
