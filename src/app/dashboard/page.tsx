"use client";
import Link from "next/link";
import { AlertTriangle, Info } from "lucide-react";
import { get, wh } from "@/lib/api";
import { useLoad } from "@/lib/useLoad";
import { useAuth } from "@/store/auth";
import { naira, qty, fmtDateTime } from "@/lib/format";
import { Activity } from "@/lib/types";
import { Badge, Card, ErrorBox, PageHeader, Spinner, Stat } from "@/components/ui";
import { BarList, Columns, LineChart, short, SERIES } from "@/components/Charts";

interface D {
  totalPieces: number; stockValue?: number | null; skuCount: number; locationCount: number; expiringSoon: number; expired: number; expiredValue?: number | null;
  openPOs: number; pendingInvoices: number; pendingApprovals: number; openRequests: number; expiryAlertDays: number;
  movementTrend: { date: string; inbound: number; outbound: number }[];
  expiryBuckets: { label: string; pieces: number; value?: number | null }[];
  stockByLocation: { name: string; pieces: number; value?: number | null }[];
  topProducts: { name: string; sku: string; pieces: number; value?: number | null }[];
  stockByCategory: { name: string; pieces: number; value?: number | null }[];
  dispatchesByMonth: { month: string; value?: number | null; invoices: number }[];
  topOutlets: { name: string; value?: number | null; invoices: number }[];
  poPipeline: { status: string; count: number }[];
  pendingByAction: { action: string; count: number }[];
  attention: { level: "danger" | "warn" | "info"; text: string; href: string }[];
  recentActivity?: Activity[];
}
const EXPIRY_COLOR = ["#ec4647", "#f47230", "#f2a600", "#257de0", "#257de0", "#9ca3af"]; // expired → no date
const monthLabel = (m: string) => new Date(m + "-01T00:00:00Z").toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" });
const dayLabel = (d: string) => new Date(d + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

export default function Dashboard() {
  const me = useAuth((s) => s.me)!;
  const d = useLoad(() => get<D>(wh("/dashboard")), [], "dashboard");
  if (d.loading && !d.data) return <Spinner />;
  if (d.error || !d.data) return <ErrorBox text={d.error ?? "Could not load"} retry={d.reload} />;
  const x = d.data; const costs = x.stockValue != null;
  const by = (r: { pieces: number; value?: number | null }) => (costs ? r.value ?? 0 : r.pieces);
  const unit = costs ? naira : qty;
  const fmt = costs ? (n: number) => `₦${short(n)}` : short;

  return (
    <>
      <PageHeader crumb="Overview" title={`Hello, ${me.name.split(" ")[0]}`} sub="Where stock stands right now, what moved, and what needs a decision." />

      {x.attention.length > 0 && (
        <ul data-guide="block:attention" className="mb-5 space-y-2">
          {x.attention.map((a, i) => (
            <li key={i}><Link href={a.href} className={`flex items-center gap-3 rounded-xl px-4 py-2.5 text-sm ${a.level === "danger" ? "bg-error-soft text-error" : a.level === "warn" ? "bg-amber-soft text-amber-ink" : "bg-brand-50 text-brand-800"}`}>
              {a.level === "info" ? <Info className="h-4 w-4 shrink-0" /> : <AlertTriangle className="h-4 w-4 shrink-0" />}<span className="flex-1">{a.text}</span><span className="text-xs font-semibold underline">Open</span></Link></li>
          ))}
        </ul>
      )}

      <div data-guide="block:tiles" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Pieces in warehouse" value={qty(x.totalPieces)} sub={`${x.skuCount} products · ${x.locationCount} location${x.locationCount === 1 ? "" : "s"}`} />
        {costs && <Stat label="Stock value (landed)" value={naira(x.stockValue!)} tone="green" />}
        <Stat label={`Expiring in ${x.expiryAlertDays} days`} value={x.expiringSoon} tone={x.expiringSoon ? "red" : undefined} sub={x.expired ? `${x.expired} expired${costs ? ` · ${naira(x.expiredValue!)} at risk` : ""}` : "Nothing expired"} />
        <Stat label="Waiting for approval" value={x.pendingApprovals} sub={`${x.openPOs} open POs · ${x.pendingInvoices} invoices`} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card guide="block:move" className="p-5 lg:col-span-2">
          <h2 className="mb-1 font-semibold">Stock movement, last 30 days</h2>
          <p className="mb-3 text-xs text-ink-variant">Pieces received (in) and sent or written off (out), per day.</p>
          <LineChart x={x.movementTrend.map((p) => dayLabel(p.date))} series={[{ name: "In", values: x.movementTrend.map((p) => p.inbound) }, { name: "Out", values: x.movementTrend.map((p) => p.outbound) }]} />
        </Card>
        <Card guide="block:expiry" className="p-5">
          <h2 className="mb-1 font-semibold">Expiry outlook</h2>
          <p className="mb-3 text-xs text-ink-variant">Pieces by time left on the shelf.</p>
          <Columns height={200} rows={x.expiryBuckets.map((b) => ({ label: b.label.replace(" days", "d").replace("Over ", ">").replace("No expiry date", "No date"), value: b.pieces, sub: costs ? naira(b.value!) : undefined }))} colors={EXPIRY_COLOR} fmt={short} />
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card guide="block:loc" className="p-5"><h2 className="mb-3 font-semibold">{costs ? "Stock value" : "Stock"} by location</h2><BarList fmt={fmt} rows={x.stockByLocation.map((r) => ({ label: r.name, value: by(r), sub: `${qty(r.pieces)} pieces` }))} /></Card>
        <Card guide="block:cat" className="p-5"><h2 className="mb-3 font-semibold">{costs ? "Stock value" : "Stock"} by category</h2><BarList fmt={fmt} color={SERIES[2]} rows={x.stockByCategory.map((r) => ({ label: r.name, value: by(r), sub: `${qty(r.pieces)} pieces` }))} /></Card>
        <Card guide="block:top" className="p-5"><h2 className="mb-3 font-semibold">Top products</h2><BarList fmt={fmt} color={SERIES[3]} rows={x.topProducts.map((r) => ({ label: r.name, value: by(r), sub: `${r.sku} · ${qty(r.pieces)} pieces` }))} /></Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card guide="block:sent" className="p-5 lg:col-span-2">
          <h2 className="mb-1 font-semibold">Sent to outlets, last 6 months</h2>
          <p className="mb-3 text-xs text-ink-variant">{costs ? "Value of approved stock invoices." : "Number of approved stock invoices."}</p>
          <Columns height={190} fmt={costs ? fmt : short} rows={x.dispatchesByMonth.map((m) => ({ label: monthLabel(m.month), value: costs ? m.value ?? 0 : m.invoices, sub: `${m.invoices} invoice(s)` }))} />
        </Card>
        <Card guide="block:outlets" className="p-5"><h2 className="mb-3 font-semibold">Top outlets</h2><BarList fmt={costs ? fmt : short} rows={x.topOutlets.map((o) => ({ label: o.name, value: costs ? o.value ?? 0 : o.invoices, sub: `${o.invoices} invoice(s)` }))} empty="No invoices approved yet." /></Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card guide="block:po" className="p-5"><h2 className="mb-3 font-semibold">Purchase orders</h2>
          {x.poPipeline.length ? <BarList color={SERIES[1]} rows={x.poPipeline.map((p) => ({ label: p.status.replace(/_/g, " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase()), value: p.count }))} /> : <p className="py-6 text-center text-sm text-gray-400">No purchase orders yet.</p>}</Card>
        <Card guide="block:approvals" className="p-5"><h2 className="mb-3 font-semibold">Waiting for approval</h2>
          <BarList color={SERIES[1]} empty="Nothing waiting." rows={x.pendingByAction.map((p) => ({ label: p.action.replace(/_/g, " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase()), value: p.count }))} /></Card>
        {me.policy.canViewActivity && (
          <Card guide="block:activity" className="p-5"><div className="mb-3 flex items-center justify-between"><h2 className="font-semibold">Recent activity</h2><Link href="/activity/" className="text-sm font-semibold text-primary hover:underline">All</Link></div>
            {x.recentActivity?.length ? <ul className="space-y-3">{x.recentActivity.map((a) => <li key={a.id} className="text-sm"><p>{a.summary}</p><p className="text-xs text-outline">{a.userName} · {fmtDateTime(a.createdAt)}</p></li>)}</ul> : <p className="py-6 text-center text-sm text-gray-400">No activity yet.</p>}</Card>
        )}
      </div>
    </>
  );
}
