"use client";
import { Paged } from "@/components/Pagination";
import { useState } from "react";
import { Download } from "lucide-react";
import { download, get, wh } from "@/lib/api";
import { useStored } from "@/lib/useStored";
import { qsOf } from "@/lib/outcome";
import { toast } from "@/store/toast";
import { friendlyError } from "@/lib/errors";
import { useLoad } from "@/lib/useLoad";
import { fmtDateTime, qty } from "@/lib/format";
import { Movement } from "@/lib/types";
import { post } from "@/lib/api";
import { useAuth } from "@/store/auth";
import { outcome } from "@/lib/outcome";
import { Field, Modal, Textarea } from "@/components/ui";
import { Badge, Button, Card, ErrorBox, Input, PageHeader, Select, Spinner, Table, Td } from "@/components/ui";

const TYPES: Record<string, { label: string; tone: "green" | "red" | "blue" | "amber" | "gray" }> = {
  PURCHASE_RECEIPT: { label: "Received", tone: "green" }, INTERNAL_TRANSFER: { label: "Transfer", tone: "blue" }, BIN_RELOCATION: { label: "Shelf move", tone: "blue" }, OPENING_BALANCE: { label: "Opening", tone: "green" }, STORE_DISPATCH: { label: "To store", tone: "amber" },
  DAMAGE_WRITEOFF: { label: "Damage", tone: "red" }, EXPIRY_WRITEOFF: { label: "Expired", tone: "red" }, ADJUSTMENT: { label: "Adjustment", tone: "gray" }, STOCKTAKE_VARIANCE: { label: "Stocktake", tone: "amber" }, OPENING_BALANCE_CORRECTION: { label: "Opening correction", tone: "gray" }, OTHER_AUTHORIZED_ADJUSTMENT: { label: "Authorized adj.", tone: "gray" }, REVERSAL: { label: "Reversal", tone: "amber" },
};

export default function Movements() {
  const me = useAuth((s) => s.me)!; const [sel, setSel] = useState<Movement | null>(null); const [why, setWhy] = useState(""); const [busy, setBusy] = useState(false);
  const [f, setF] = useStored("movement-filters", { type: "", q: "", location: "", bin: "", from: "", to: "" });
  const type = f.type;
  const key = qsOf(f);
  const { data, loading, error, reload } = useLoad(() => get<Movement[]>(wh(`/movements?${key}`)), [key]);
  const exportIt = () => download(wh("/export/movements"), { ...f, format: "xlsx" }, "stock-movements.xlsx").catch((e) => toast.err(friendlyError(e)));
  return (
    <>
      <PageHeader crumb="Warehouse & Stock" title="Stock Movements" sub="The ledger: every receipt, transfer, shelf move, dispatch and write-off, who did it and when." actions={<Button variant="ghost" onClick={exportIt}><Download className="h-4 w-4" />Excel</Button>} />
      <Card>
        <div className="grid gap-2 border-b border-gray-100 p-3 sm:grid-cols-2 lg:grid-cols-6">
          <Input className="lg:col-span-2" placeholder="Search product, SKU, batch, ref…" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} />
          <Select value={type} onChange={(e) => setF({ ...f, type: e.target.value })}><option value="">All movements</option>{Object.entries(TYPES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Select>
          <Input placeholder="Location" value={f.location} onChange={(e) => setF({ ...f, location: e.target.value })} />
          <Input type="date" aria-label="From date" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} />
          <Input type="date" aria-label="To date" value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} />
        </div>
        {loading && !data ? <Spinner /> : error ? <div className="p-4"><ErrorBox text={error} retry={reload} /></div> : (
          <Paged rows={data ?? []} resetKey={key}>{(rows) => <Table head={["Ref", "When", "Type", "Product", "Lot", "From → To", { t: "Qty", right: true }, "By"]} empty={!data?.length}>
            {rows.map((m) => (
              <tr key={m.id} className="cursor-pointer hover:bg-surface-low" onClick={() => { setSel(m); setWhy(""); }}>
                <Td className="num text-xs">{m.movementNo}</Td><Td className="whitespace-nowrap text-xs">{fmtDateTime(m.createdAt)}</Td>
                <Td><Badge tone={TYPES[m.type]?.tone ?? "gray"}>{TYPES[m.type]?.label ?? m.type}</Badge></Td>
                <Td><span className="font-medium">{m.productName}</span><span className="block text-xs text-outline">{m.sku}</span></Td><Td>{m.batchNo ?? "—"}</Td>
                <Td className="text-xs">{[m.fromName && `${m.fromName}${m.fromBin ? ` (${m.fromBin})` : ""}`, m.toName && `${m.toName}${m.toBin ? ` (${m.toBin})` : ""}`].filter(Boolean).join(" → ") || "—"}{m.note && <span className="block text-outline">{m.note}</span>}</Td>
                <Td right className={m.qty < 0 ? "font-semibold text-error" : "font-semibold text-primary"}>{m.qty > 0 ? "+" : ""}{qty(m.qty)}</Td><Td className="text-xs">{m.performedByName}</Td>
              </tr>
            ))}
          </Table>}</Paged>
        )}
      </Card>
      <Modal open={!!sel} onClose={() => setSel(null)} title={sel ? `Movement ${sel.movementNo}` : ""}
        footer={<><Button variant="ghost" onClick={() => setSel(null)}>Close</Button>{sel && me.policy.canVerify && !["REVERSAL", "STORE_DISPATCH", "INTERNAL_TRANSFER", "BIN_RELOCATION", "PURCHASE_RECEIPT"].includes(sel.type) && why.trim().length >= 5 &&
          <Button variant="danger" loading={busy} onClick={async () => { setBusy(true); try { const r = await post(wh(`/movements/${sel.id}/reverse`), { reason: why }); toast.ok(outcome(r, "Reversal recorded", "Reversal sent to the owner").text); setSel(null); reload(); } catch (e) { toast.err(friendlyError(e)); } finally { setBusy(false); } }}>Reverse this movement</Button>}</>}>
        {sel && <div className="space-y-3 text-sm">
          <dl className="divide-y divide-line/30 rounded-xl border border-line/40">{([["Type", TYPES[sel.type]?.label ?? sel.type], ["Product", `${sel.productName} (${sel.sku})`], ["Batch", sel.batchNo ?? "—"], ["Quantity", `${sel.qty > 0 ? "+" : ""}${qty(sel.qty)}`], ["Balance", sel.qtyBefore != null ? `${qty(sel.qtyBefore)} → ${qty(sel.qtyAfter ?? 0)}` : "—"], ["Requested by", sel.requestedByName ?? sel.performedByName], ["Approved by", sel.approvedByName ?? "—"], ["Carried out by", sel.performedByName], ["When", fmtDateTime(sel.createdAt)], ["Reason / note", sel.note ?? "—"], ["Evidence", sel.evidenceIds?.length ? `${sel.evidenceIds.length} file(s)` : "—"]] as [string, string][]).map(([k, v]) => <div key={k} className="flex justify-between gap-4 px-3 py-2"><dt className="text-outline">{k}</dt><dd className="text-right font-medium">{v}</dd></div>)}</dl>
          {sel.reversalOf && <p className="text-xs text-outline">This reverses an earlier movement. The original stays on the record.</p>}
          {me.policy.canVerify && !["REVERSAL", "STORE_DISPATCH", "INTERNAL_TRANSFER", "BIN_RELOCATION", "PURCHASE_RECEIPT"].includes(sel.type) && <Field label="Reverse this movement — reason" hint="Movements are never edited or deleted. A mistake is answered with a linked reversal."><Textarea rows={2} value={why} onChange={(e) => setWhy(e.target.value)} /></Field>}
        </div>}
      </Modal>
    </>
  );
}
