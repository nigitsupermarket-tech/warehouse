"use client";
import { Paged } from "@/components/Pagination";
import Link from "next/link";
import { useState } from "react";
import { Plus } from "lucide-react";
import { get, wh } from "@/lib/api";
import { useLoad } from "@/lib/useLoad";
import { useAuth } from "@/store/auth";
import { fmtDate, naira } from "@/lib/format";
import { Invoice } from "@/lib/types";
import { Button, Card, ErrorBox, PageHeader, Select, Spinner, StatusBadge, Table, Td } from "@/components/ui";

export default function Invoices() {
  const pol = useAuth((s) => s.me)!.policy;
  const [status, setStatus] = useState("");
  const { data, loading, error, reload } = useLoad(() => get<Invoice[]>(wh("/invoices"), status ? { status } : undefined), [status]);
  return (
    <>
      <PageHeader crumb="To the Store" title="Warehouse → Store Invoices" sub="Goods leave the warehouse and reach the shop floor only through an approved invoice. Approval deducts the oldest-expiry batches and adds to store stock."
        actions={pol.canMoveStock && <Link href="/invoices/edit/"><Button><Plus className="h-4 w-4" />New invoice</Button></Link>} />
      <Card>
        <div className="flex items-center gap-3 border-b border-line/40 px-5 py-3"><span className="label">Status</span>
          <Select className="!w-auto" value={status} onChange={(e) => setStatus(e.target.value)}>{["", "DRAFT", "PENDING_APPROVAL", "APPROVED", "DISPATCHED", "PARTIALLY_RECEIVED", "RECEIVED", "CLOSED", "REJECTED", "CANCELLED"].map((s) => <option key={s} value={s}>{s ? s.replace(/_/g, " ") : "All"}</option>)}</Select></div>
        {loading && !data ? <Spinner /> : error ? <div className="p-4"><ErrorBox text={error} retry={reload} /></div> : (
          <Paged rows={data ?? []} resetKey={status}>{(rows) => <Table head={["Invoice", "From", "To", { t: "Lines", right: true }, { t: "Total", right: true }, "Status"]} empty={!data?.length}>
            {rows.map((i) => (
              <tr key={i.id} className="hover:bg-surface-low">
                <Td><Link className="font-semibold text-primary hover:underline" href={`/invoices/view/?id=${i.id}`}>{i.invoiceNo}</Link><span className="block text-xs text-outline">{fmtDate(i.createdAt)} · {i.createdByName}</span></Td>
                <Td>{i.fromName}</Td><Td>{i.toName}</Td><Td right>{i.items.length}</Td><Td right className="font-semibold">{naira(i.totalNgn)}</Td><Td><StatusBadge s={i.status} /></Td>
              </tr>
            ))}
          </Table>}</Paged>
        )}
      </Card>
    </>
  );
}
