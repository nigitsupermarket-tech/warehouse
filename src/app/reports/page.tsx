"use client";
import { useState } from "react";
import { Download } from "lucide-react";
import { download, get, wh } from "@/lib/api";
import { useLoad } from "@/lib/useLoad";
import { useStored } from "@/lib/useStored";
import { qsOf } from "@/lib/outcome";
import { friendlyError } from "@/lib/errors";
import { toast } from "@/store/toast";
import { fmtDate, naira, qty } from "@/lib/format";
import { Button, Card, ErrorBox, Field, Input, PageHeader, Select, Spinner, Table, Td } from "@/components/ui";
import { BarList, short } from "@/components/Charts";

interface Col { key: string; label: string; kind: "text" | "number" | "money" | "date" | "percent" }
interface Report { type: string; title: string; columns: Col[]; rows: Record<string, any>[]; totals?: Record<string, any>; chart?: { label: string; points: { label: string; value: number }[] } }
interface Info { type: string; title: string; description: string }
// Which filters each report understands.
const OPTS: Record<string, { name: string; label: string; choices?: [string, string][]; kind?: "date" | "number" }[]> = {
  "stock-valuation": [{ name: "groupBy", label: "Group by", choices: [["product", "Product"], ["location", "Location"], ["category", "Category"]] }],
  expiry: [{ name: "days", label: "Within (days)", kind: "number" }],
  movements: [{ name: "groupBy", label: "Group by", choices: [["type", "Type"], ["product", "Product"], ["day", "Day"], ["user", "Person"]] }, { name: "from", label: "From", kind: "date" }, { name: "to", label: "To", kind: "date" }],
  purchases: [{ name: "from", label: "From", kind: "date" }, { name: "to", label: "To", kind: "date" }],
  dispatches: [{ name: "groupBy", label: "Group by", choices: [["outlet", "Outlet"], ["product", "Product"], ["month", "Month"]] }, { name: "from", label: "From", kind: "date" }, { name: "to", label: "To", kind: "date" }],
  "slow-moving": [{ name: "days", label: "No movement for (days)", kind: "number" }],
  approvals: [{ name: "from", label: "From", kind: "date" }, { name: "to", label: "To", kind: "date" }],
};
const cell = (c: Col, v: any) => v == null || v === "" ? "—" : c.kind === "money" ? naira(v) : c.kind === "number" ? qty(v) : c.kind === "percent" ? `${v}%` : c.kind === "date" ? fmtDate(v) : String(v);

export default function Reports() {
  const list = useLoad(() => get<Info[]>(wh("/reports")));
  const [sel, setSel] = useStored("report-pick", { type: "stock-valuation", opts: {} as Record<string, string> });
  const type = sel.type; const opts = sel.opts;
  const key = qsOf(opts);
  const rep = useLoad(() => get<Report>(wh(`/reports/${type}${key ? `?${key}` : ""}`)), [type, key]);
  const [busy, setBusy] = useState(false);
  const file = async (fmt: "xlsx" | "csv") => { setBusy(true); try { await download(wh(`/reports/${type}/file`), { ...opts, format: fmt }, `${type}.${fmt}`); } catch (e) { toast.err(friendlyError(e)); } finally { setBusy(false); } };
  const r = rep.data;
  return (
    <>
      <PageHeader crumb="Insight" title="Reports" sub="Pick a report, set the period, and download it as Excel or CSV. Figures you are not allowed to see (costs) are left out."
        actions={<><Button variant="ghost" loading={busy} onClick={() => file("csv")}><Download className="h-4 w-4" />CSV</Button><Button loading={busy} onClick={() => file("xlsx")}><Download className="h-4 w-4" />Excel</Button></>} />
      {list.loading && !list.data ? <Spinner /> : list.error ? <ErrorBox text={list.error} retry={list.reload} /> : (
        <div className="grid gap-6 lg:grid-cols-[16rem_1fr]">
          <nav className="space-y-1">
            {(list.data ?? []).map((i) => (
              <button key={i.type} onClick={() => setSel({ type: i.type, opts: {} })} className={`block w-full rounded-xl px-3 py-2 text-left text-sm ${type === i.type ? "bg-brand-50 font-semibold text-brand-700" : "text-gray-600 hover:bg-gray-50"}`}>
                {i.title}<span className="block text-xs font-normal text-outline">{i.description}</span></button>
            ))}
          </nav>
          <div className="min-w-0">
            {!!OPTS[type]?.length && (
              <Card className="mb-4 grid gap-3 p-4 sm:grid-cols-3">
                {OPTS[type].map((o) => (
                  <Field key={o.name} label={o.label}>
                    {o.choices ? <Select value={opts[o.name] ?? o.choices[0][0]} onChange={(e) => setSel({ type, opts: { ...opts, [o.name]: e.target.value } })}>{o.choices.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select>
                      : <Input type={o.kind === "date" ? "date" : "number"} min={o.kind === "number" ? 1 : undefined} value={opts[o.name] ?? ""} onChange={(e) => setSel({ type, opts: { ...opts, [o.name]: e.target.value } })} />}
                  </Field>
                ))}
              </Card>
            )}
            {rep.loading && !r ? <Spinner /> : rep.error || !r ? <ErrorBox text={rep.error ?? "Could not load"} retry={rep.reload} /> : (
              <>
                {r.chart && r.chart.points.length > 0 && <Card className="mb-4 p-5"><h2 className="mb-3 font-semibold">{r.chart.label}</h2><BarList fmt={short} rows={r.chart.points.slice(0, 10).map((p) => ({ label: p.label, value: p.value }))} /></Card>}
                <Card>
                  <div className="border-b border-line/40 px-5 py-3 font-semibold">{r.title} <span className="text-sm font-normal text-outline">· {r.rows.length.toLocaleString()} row(s)</span></div>
                  <div className="overflow-x-auto">
                    <Table head={r.columns.map((c) => (c.kind === "text" || c.kind === "date" ? c.label : { t: c.label, right: true }))} empty={!r.rows.length}>
                      {r.rows.slice(0, 500).map((row, i) => <tr key={i}>{r.columns.map((c) => <Td key={c.key} right={c.kind !== "text" && c.kind !== "date"}>{cell(c, row[c.key])}</Td>)}</tr>)}
                      {r.totals && <tr className="bg-surface-low font-semibold">{r.columns.map((c, i) => <Td key={c.key} right={c.kind !== "text" && c.kind !== "date"}>{i === 0 && r.totals![c.key] == null ? "Total" : cell(c, r.totals![c.key])}</Td>)}</tr>}
                    </Table>
                  </div>
                  {r.rows.length > 500 && <p className="border-t border-gray-100 px-5 py-3 text-xs text-outline">Showing the first 500 rows. Download for all of them.</p>}
                </Card>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
