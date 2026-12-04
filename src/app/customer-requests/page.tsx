"use client";
import { get, wh } from "@/lib/api";
import { useLoad } from "@/lib/useLoad";
import { useStored } from "@/lib/useStored";
import { fmtDateTime, qty } from "@/lib/format";
import { Badge, Card, ErrorBox, PageHeader, Select, Spinner, StatusBadge, Table, Td } from "@/components/ui";

interface Req { id: string; productName: string; sku?: string; kind: string; requestedQty: number; availableQty: number; unit?: string; name: string; phone?: string; email?: string; note?: string; status: string; storeStock: number | null; warehouseStock: number | null; createdAt: string }

export default function CustomerRequests() {
  const [f, setF] = useStored("request-filter", { status: "PENDING" });
  const { data, loading, error, reload } = useLoad(() => get<Req[]>(wh("/customer-requests"), f.status ? { status: f.status } : undefined), [f.status]);
  return (
    <>
      <PageHeader crumb="To the Store" title="Store Requests" sub="Customers asked the online shop for more than it has in stock. The warehouse column shows what you could send to cover it." />
      <Card>
        <div className="flex items-center gap-3 border-b border-gray-100 px-5 py-3"><span className="label">Show</span>
          <Select className="!w-auto" value={f.status} onChange={(e) => setF({ status: e.target.value })}><option value="PENDING">Waiting</option><option value="FULFILLED">Fulfilled</option><option value="DECLINED">Declined</option><option value="">All</option></Select></div>
        {loading && !data ? <Spinner /> : error ? <div className="p-4"><ErrorBox text={error} retry={reload} /></div> : (
          <Table head={["Product", "Request", { t: "Asked", right: true }, { t: "Shop had", right: true }, { t: "In warehouse", right: true }, "Customer", "Status", "When"]} empty={!data?.length}>
            {(data ?? []).map((r) => {
              const enough = r.warehouseStock != null && r.warehouseStock >= r.requestedQty - r.availableQty;
              return (
                <tr key={r.id}>
                  <Td><span className="font-medium">{r.productName}</span><span className="block text-xs text-outline">{r.sku}</span></Td>
                  <Td><Badge tone={r.kind === "OUT_OF_STOCK" ? "red" : "amber"}>{r.kind === "OUT_OF_STOCK" ? "Out of stock" : "More than in stock"}</Badge></Td>
                  <Td right className="font-semibold">{qty(r.requestedQty)}{r.unit ? ` ${r.unit}` : ""}</Td><Td right>{qty(r.availableQty)}</Td>
                  <Td right className={enough ? "font-semibold text-brand-700" : "text-outline"}>{r.warehouseStock == null ? "—" : qty(r.warehouseStock)}</Td>
                  <Td className="text-xs">{r.name}<span className="block text-outline">{[r.phone, r.email].filter(Boolean).join(" · ")}</span>{r.note && <span className="block italic">“{r.note}”</span>}</Td>
                  <Td><StatusBadge s={r.status} /></Td><Td className="whitespace-nowrap text-xs">{fmtDateTime(r.createdAt)}</Td>
                </tr>
              );
            })}
          </Table>
        )}
      </Card>
    </>
  );
}
