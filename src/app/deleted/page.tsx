"use client";
import { useState } from "react";
import { RotateCcw } from "lucide-react";
import { get, post, wh } from "@/lib/api";
import { useLoad } from "@/lib/useLoad";
import { friendlyError } from "@/lib/errors";
import { toast } from "@/store/toast";
import { fmtDateTime } from "@/lib/format";
import { Badge, Button, Card, ErrorBox, PageHeader, Spinner, Table, Td } from "@/components/ui";
import type { Snapshot } from "@/lib/types";

const KIND: Record<string, string> = { unit: "Unit type", location: "Location", supplier: "Supplier", "surcharge-rule": "Surcharge rule", route: "Route", outlet: "Outlet", "pricing-rule": "Pricing rule", rate: "Exchange rate", bin: "Shelf / line" };

export default function Deleted() {
  const { data, loading, error, reload } = useLoad(() => get<Snapshot[]>(wh("/records/deleted")));
  const [busy, setBusy] = useState<string | null>(null);
  const restore = async (s: Snapshot) => {
    if (!confirm(`Restore ${s.label}?`)) return;
    setBusy(s.id);
    try { await post(wh(`/records/restore/${s.id}`)); toast.ok(`${s.label} restored`); reload(); } catch (e) { toast.err(friendlyError(e)); } finally { setBusy(null); }
  };
  return (
    <>
      <PageHeader crumb="Setup" title="Deleted Records" sub="Everything deleted from the set-up lists is kept here with who deleted it and who approved it. Restore puts it back exactly as it was." />
      <Card>
        {loading && !data ? <Spinner /> : error ? <div className="p-4"><ErrorBox text={error} retry={reload} /></div> : (
          <Table head={["Record", "Kind", "Deleted by", "Approved by", "When", "Reason", ""]} empty={!data?.length}>
            {(data ?? []).map((s) => (
              <tr key={s.id} className={s.restoredAt ? "opacity-60" : ""}>
                <Td className="font-semibold">{s.label}</Td><Td>{KIND[s.kind] ?? s.kind}</Td><Td>{s.deletedByName}</Td><Td>{s.approvedByName ?? "—"}</Td><Td className="whitespace-nowrap">{fmtDateTime(s.deletedAt)}</Td><Td className="max-w-56 truncate text-ink-variant">{s.reason ?? "—"}</Td>
                <Td className="text-right whitespace-nowrap">{s.restoredAt ? <Badge tone="green">Restored by {s.restoredByName}</Badge> : <Button size="sm" variant="ghost" loading={busy === s.id} onClick={() => restore(s)}><RotateCcw className="h-3.5 w-3.5" />Restore</Button>}</Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
    </>
  );
}
