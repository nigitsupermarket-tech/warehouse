"use client";
import { useMemo, useState } from "react";
import { ArrowRightLeft, ClipboardMinus } from "lucide-react";
import { get, post, wh, MASTER_TTL } from "@/lib/api";
import { useLoad } from "@/lib/useLoad";
import { friendlyError } from "@/lib/errors";
import { useAuth } from "@/store/auth";
import { toast } from "@/store/toast";
import { daysLeft, elapsedPct, expiryBand, ExpiryBand, fmtDate, naira, qty } from "@/lib/format";
import { Batch, Location, Settings } from "@/lib/types";
import { Upload } from "@/components/Upload";
import { useSettings } from "@/lib/useSettings";
import { BinSelect, ShelvingOnly } from "@/components/Stockbits";
import { outcome } from "@/lib/outcome";
import { Badge, Button, Card, ErrorBox, Field, Input, Modal, PageHeader, Select, Spinner, Table, Td, Textarea, cx } from "@/components/ui";

const BAND: Record<ExpiryBand, { label: string; bar: string; tone: "red" | "amber" | "green" | "gray" }> = {
  expired: { label: "Expired", bar: "bg-error", tone: "red" }, critical: { label: "Critical < 30 days", bar: "bg-error", tone: "red" },
  soon: { label: "30–90 days", bar: "bg-[#c79100]", tone: "amber" }, moderate: { label: "91–180 days", bar: "bg-[#6e7b6c]", tone: "gray" },
  fresh: { label: "Fresh > 180 days", bar: "bg-primary", tone: "green" }, none: { label: "No expiry", bar: "bg-line", tone: "gray" },
};
const ADJ = [["DAMAGE_WRITEOFF", "Damaged / write-off"], ["EXPIRY_WRITEOFF", "Expired write-off"], ["ADJUSTMENT", "Stock count correction"], ["OPENING_BALANCE_CORRECTION", "Opening balance correction"], ["OTHER_AUTHORIZED_ADJUSTMENT", "Other authorized adjustment"]];

export default function Batches() {
  const me = useAuth((s) => s.me)!; const pol = me.policy;
  const { shelving } = useSettings();
  const { data, loading, error, reload } = useLoad(async () => ({ batches: await get<Batch[]>(wh("/batches")), locations: (await get<Location[]>(wh("/locations"), undefined, { ttl: MASTER_TTL })).filter((l) => l.isActive), settings: await get<Settings>(wh("/settings")) }));
  const [q, setQ] = useState(""); const [locF, setLocF] = useState(""); const [band, setBand] = useState<"" | ExpiryBand>("");
  const [tr, setTr] = useState<Batch | null>(null); const [adj, setAdj] = useState<Batch | null>(null);
  const [f, setF] = useState({ qty: "", to: "", toBin: "", delta: "", type: "DAMAGE_WRITEOFF", reason: "", confirm: false }); const [evidence, setEvidence] = useState<string[]>([]); const [busy, setBusy] = useState(false);

  const rows = useMemo(() => {
    const now = new Date();
    return (data?.batches ?? []).map((b) => { const d = b.expiryDate ? daysLeft(b.expiryDate, now) : null; return { b, d, band: expiryBand(d) }; })
      .filter((r) => (!q || (r.b.productName + r.b.sku + r.b.batchNo).toLowerCase().includes(q.toLowerCase())) && (!locF || r.b.locationId === locF) && (!band || r.band === band))
      .sort((a, z) => (a.d ?? 1e9) - (z.d ?? 1e9));
  }, [data, q, locF, band]);
  const sum = (bs: typeof rows) => ({ n: bs.length, pcs: bs.reduce((s, r) => s + r.b.qty, 0), val: bs.reduce((s, r) => s + r.b.qty * (r.b.costNgn ?? 0), 0) });
  const all = useMemo(() => {
    const now = new Date();
    const g: Record<string, ReturnType<typeof sum>> = {};
    for (const k of ["critical", "soon", "moderate", "fresh"] as const) g[k] = sum((data?.batches ?? []).map((b) => ({ b, d: null, band: (b.expiryDate ? expiryBand(daysLeft(b.expiryDate, now)) : "none") as ExpiryBand })).filter((r) => r.band === k || (k === "critical" && r.band === "expired")));
    return g;
  }, [data]); // eslint-disable-line react-hooks/exhaustive-deps

  const run = async (fn: () => Promise<any>, close: () => void) => {
    setBusy(true);
    try { const r = await fn(); toast.ok(outcome(r, "Done", "Sent to an admin").text); close(); reload(); } catch (e) { toast.err(friendlyError(e)); } finally { setBusy(false); }
  };

  if (loading && !data) return <Spinner />;
  if (error || !data) return <ErrorBox text={error ?? "Could not load"} retry={reload} />;
  const costs = pol.canSeeCosts;

  return (
    <>
      <PageHeader crumb="Warehouse & Stock" title="Batch & Expiry Tracking" sub="Every lot, its shelf life and where it sits. Dispatch always takes the earliest-expiring batch first (FEFO)." />
      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {([["critical", "Critical (< 30 days / expired)", "border-t-error"], ["soon", "Expiring in 30–90 days", "border-t-[#c79100]"], ["moderate", "Moderate (91–180 days)", "border-t-outline"], ["fresh", "Fresh (> 180 days)", "border-t-primary"]] as const).map(([k, t, c]) => (
          <button key={k} onClick={() => setBand(band === (k as ExpiryBand) ? "" : (k as ExpiryBand))} className={cx("rounded-xl border border-line/30 border-t-4 bg-card p-4 text-left shadow-sm transition hover:shadow", c, band === k && "ring-2 ring-primary")}>
            <p className="label">{t}</p><p className="mt-1 text-2xl font-bold num">{all[k].n} <span className="text-sm font-medium text-outline">batches</span></p><p className="text-xs text-ink-variant">{qty(all[k].pcs)} pieces{costs ? ` · ${naira(all[k].val)}` : ""}</p>
          </button>
        ))}
      </div>
      <Card>
        <div className="grid gap-3 border-b border-line/40 p-4 sm:grid-cols-3">
          <Input placeholder="Search lot, SKU or product…" value={q} onChange={(e) => setQ(e.target.value)} />
          <Select value={locF} onChange={(e) => setLocF(e.target.value)}><option value="">All locations</option>{data.locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</Select>
          <p className="self-center text-xs text-outline sm:text-right">Showing {rows.length} of {data.batches.length} batches · earliest expiry first</p>
        </div>
        <Table head={["Lot", "Product", "Expiry", { t: "On hand", right: true }, "Location", ...(costs ? [{ t: "Cost at risk", right: true }] : []), ""]} empty={!rows.length}>
          {rows.map(({ b, d, band: bd }) => (
            <tr key={b.id}>
              <Td><span className="font-semibold num">{b.batchNo}</span><span className="block text-xs text-outline">{b.poNumber ?? ""} {fmtDate(b.receivedAt)}</span></Td>
              <Td><span className="font-medium">{b.productName}</span><span className="block text-xs text-outline">{b.sku}</span>{b.status !== "ACTIVE" && <Badge tone="amber">{b.status}</Badge>}</Td>
              <Td className="min-w-44">{b.expiryDate ? <><span className="font-medium">{fmtDate(b.expiryDate)}</span> <Badge tone={BAND[bd].tone}>{d! < 0 ? "Expired" : `${d} days`}</Badge>
                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-surface-container"><div className={cx("h-full", BAND[bd].bar)} style={{ width: `${elapsedPct(b.expiryDate, b.receivedAt)}%` }} /></div></> : <span className="text-outline">No expiry</span>}</Td>
              <Td right className="font-semibold">{qty(b.qty)}</Td><Td>{b.locationName}{shelving && b.shelf && <span className="block text-xs text-outline">Shelf {b.shelf}-{b.line}</span>}</Td>
              {costs && <Td right>{naira(b.qty * (b.costNgn ?? 0))}<span className="block text-xs text-outline">{naira(b.costNgn)} / pc</span></Td>}
              <Td className="whitespace-nowrap text-right">{pol.canMoveStock && <>
                <Button size="sm" variant="ghost" onClick={() => { setTr(b); setF({ ...f, qty: "", to: "" }); }}><ArrowRightLeft className="h-3.5 w-3.5" />Move</Button>{" "}
                <Button size="sm" variant="ghost" onClick={() => { setAdj(b); setF({ ...f, delta: "", reason: "" }); setEvidence([]); }}><ClipboardMinus className="h-3.5 w-3.5" />Adjust</Button></>}</Td>
            </tr>
          ))}
        </Table>
      </Card>

      <Modal open={!!tr} onClose={() => setTr(null)} title="Transfer stock between locations"
        footer={<><Button variant="ghost" onClick={() => setTr(null)}>Cancel</Button><Button loading={busy} onClick={() => run(() => post(wh("/transfers"), { batchId: tr!.id, qty: Number(f.qty), toLocationId: f.to, toBinId: f.toBin || undefined }), () => setTr(null))}>Transfer</Button></>}>
        {tr && <div className="space-y-4"><p className="text-sm"><b>{tr.productName}</b> · lot {tr.batchNo}<br /><span className="text-outline">{qty(tr.qty)} pieces at {tr.locationName}</span></p>
          <Field label="Move to"><Select value={f.to} onChange={(e) => setF({ ...f, to: e.target.value, toBin: "" })}><option value="">Select location…</option>{data.locations.filter((l) => l.id !== tr.locationId).map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</Select></Field>
          {f.to && <ShelvingOnly><Field label="Shelf / line there (optional)"><BinSelect locationId={f.to} value={f.toBin} onChange={(v) => setF({ ...f, toBin: v })} /></Field></ShelvingOnly>}
          <Field label="Pieces to move"><Input type="number" min="0" max={tr.qty} value={f.qty} onChange={(e) => setF({ ...f, qty: e.target.value })} /></Field></div>}
      </Modal>
      <Modal open={!!adj} onClose={() => setAdj(null)} title="Adjust stock"
        footer={<><Button variant="ghost" onClick={() => setAdj(null)}>Cancel</Button><Button loading={busy} onClick={() => run(() => post(wh("/adjustments"), { batchId: adj!.id, delta: Number(f.delta), type: f.type, reason: f.reason, attachmentIds: evidence, confirmHighValue: !!f.confirm }), () => setAdj(null))}>Submit</Button></>}>
        {adj && <div className="space-y-4"><p className="text-sm"><b>{adj.productName}</b> · lot {adj.batchNo}<br /><span className="text-outline">{qty(adj.qty)} pieces on hand</span></p>
          <Field label="Reason type"><Select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}>{ADJ.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select></Field>
          <Field label="Change in pieces" hint="Use a negative number to remove stock, e.g. -12"><Input type="number" step="any" value={f.delta} onChange={(e) => setF({ ...f, delta: e.target.value })} /></Field>
          <Field label="What happened?"><Textarea rows={2} value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} /></Field>
          <Upload kind="ADJUSTMENT_EVIDENCE" label="Photo / report" required={data.settings.requiredUploads.includes("ADJUSTMENT_EVIDENCE") || (data.settings.evidenceRequired ?? []).includes(f.type)} value={evidence} onChange={setEvidence} />
          {(() => { const limit = data.settings.highValueWriteoffNgn ?? 100000; const worth = Math.abs(Number(f.delta) || 0) * (adj.costNgn ?? 0); return Number(f.delta) < 0 && adj.costNgn != null && worth >= limit
            ? <label className="flex items-start gap-2 rounded-lg bg-amber-soft px-3 py-2 text-xs text-amber-ink"><input type="checkbox" className="mt-0.5" checked={f.confirm} onChange={(e) => setF({ ...f, confirm: e.target.checked })} /><span>High-value correction (about ₦{Math.round(worth).toLocaleString()}). Evidence is required and I confirm I have checked this.</span></label> : null; })()}</div>}
      </Modal>
    </>
  );
}
