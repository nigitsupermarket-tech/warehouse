"use client";
import { Paged } from "@/components/Pagination";
import Link from "next/link";
import { useState } from "react";
import { Plus } from "lucide-react";
import { get, wh } from "@/lib/api";
import { useLoad } from "@/lib/useLoad";
import { useAuth } from "@/store/auth";
import { fmtDate, qty } from "@/lib/format";
import { PO } from "@/lib/types";
import { Button, Card, ErrorBox, PageHeader, Select, Spinner, StatusBadge, Table, Td } from "@/components/ui";

const STATUSES = ["", "DRAFT", "PENDING_APPROVAL", "APPROVED", "PARTIALLY_RECEIVED", "RECEIVED", "CANCELLED"];

export default function POList() {
  const me = useAuth((s) => s.me)!;
  const [status, setStatus] = useState("");
  const { data, loading, error, reload } = useLoad(() => get<PO[]>(wh("/purchase-orders"), status ? { status } : undefined), [status]);
  return (
    <>
      <PageHeader crumb="Purchases & Costs" title="Purchase Orders" sub="Order from suppliers, add freight and customs, and see the true landed cost of every product."
        actions={me.policy.canEditPOs && <Link href="/purchase-orders/edit/"><Button><Plus className="h-4 w-4" />New purchase order</Button></Link>} />
      <Card>
        <div className="flex items-center gap-3 border-b border-line/40 px-5 py-3">
          <span className="label">Status</span>
          <Select className="!w-auto" value={status} onChange={(e) => setStatus(e.target.value)}>{STATUSES.map((s) => <option key={s} value={s}>{s ? s.replace(/_/g, " ") : "All"}</option>)}</Select>
        </div>
        {loading && !data ? <Spinner /> : error ? <div className="p-4"><ErrorBox text={error} retry={reload} /></div> : (
          <Paged rows={data ?? []} resetKey={status}>{(rows) => <Table head={["PO", "Supplier", "Destination", { t: "Lines", right: true }, { t: "Pieces", right: true }, "Expected", "Status"]} empty={!data?.length}>
            {rows.map((p) => (
              <tr key={p.id} className="hover:bg-surface-low">
                <Td><Link className="font-semibold text-primary hover:underline" href={`/purchase-orders/view/?id=${p.id}`}>{p.poNumber}</Link><span className="block text-xs text-outline">{fmtDate(p.createdAt)} · {p.createdByName}</span></Td>
                <Td>{p.supplierName}<span className="block text-xs text-outline">{p.currency}</span></Td><Td>{p.destinationName ?? "—"}</Td>
                <Td right>{p.itemCount}</Td><Td right>{qty(p.pieces)}</Td><Td>{fmtDate(p.expectedDate)}</Td><Td><StatusBadge s={p.status} /></Td>
              </tr>
            ))}
          </Table>}</Paged>
        )}
      </Card>
    </>
  );
}
