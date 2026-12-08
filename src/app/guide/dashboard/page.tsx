"use client";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { useAuth } from "@/store/auth";
import { Card, PageHeader } from "@/components/ui";

type Kind = "tiles" | "bars" | "stack" | "list" | "donut";
interface Block { key: string; n: number; title: string; kind: Kind; wide?: boolean; show?: (p: Record<string, boolean | undefined>) => boolean; what: string; read: string; act: string }
// Mirrors app/dashboard/page.tsx. When a block is added, renamed or removed there, change it here too.
const BLOCKS: Block[] = [
  { key: "attention", n: 1, title: "Needs attention", kind: "list", wide: true, what: "Coloured lines at the very top when something needs action: expired or expiring stock, low stock, approvals waiting.", read: "Red is urgent, amber is soon, green is for information. When nothing needs action, this strip is not shown.", act: "Click a line to open the page where you can deal with it." },
  { key: "tiles", n: 2, title: "Headline numbers", kind: "tiles", wide: true, what: "Pieces in the warehouse, the landed value of that stock, how much is expiring soon, and how many requests wait for approval.", read: "Landed value includes freight, duty and other costs, not just the supplier price, and is hidden from people who may not see costs. The expiring tile turns red when stock is about to expire or already has.", act: "Open Batch & Expiry for the lots behind the expiring tile, and Approvals for the queue." },
  { key: "move", n: 3, title: "Stock movement, last 30 days", kind: "bars", wide: true, what: "Goods in and goods out per day.", read: "Tall out-bars with short in-bars mean stock is being drawn down. Gaps are quiet days.", act: "Open Stock Movements to see every line behind a bar." },
  { key: "expiry", n: 4, title: "Expiry outlook", kind: "stack", what: "How much stock expires in the next weeks, split by how soon.", read: "The nearest band is what to sell, send out or write off first (oldest expiry always leaves first).", act: "Open Batch & Expiry to see the exact lots." },
  { key: "loc", n: 5, title: "By location", kind: "bars", what: "Stock (or its value) held in each warehouse location.", read: "A location with a very large share is a risk if something happens there.", act: "Open Locations or Stock on hand filtered to a location." },
  { key: "cat", n: 6, title: "By category", kind: "donut", what: "The same stock grouped by product category.", read: "Shows where your money is tied up.", act: "Open Products and filter by that category." },
  { key: "top", n: 7, title: "Top products", kind: "list", what: "The products with the most stock or value.", read: "A top product that barely moves is stock you may have over-bought.", act: "Click a product to see its lots and history." },
  { key: "sent", n: 8, title: "Sent to outlets, last 6 months", kind: "bars", wide: true, what: "What left the warehouse for the store and the restaurant, month by month.", read: "Restaurant goods count when dispatch is confirmed, not when the invoice is approved.", act: "Open Stock Invoices or Restaurant Transfers." },
  { key: "outlets", n: 9, title: "Top outlets", kind: "list", what: "Which outlets received the most.", read: "Compare with what each outlet actually sells.", act: "Open Outlets." },
  { key: "po", n: 10, title: "Purchase orders", kind: "list", what: "Orders to suppliers by stage: draft, ordered, partly received, received.", read: "Orders stuck at “ordered” are late deliveries.", act: "Open Purchase Orders." },
  { key: "approvals", n: 11, title: "Waiting for approval", kind: "list", what: "Requests that need the owner: price changes, stock corrections, invoices and more, newest first.", read: "The red number on the bell in the top bar is the same count.", act: "Owner: approve or decline. Everyone else: see where your own request stands." },
  { key: "activity", n: 12, title: "Recent activity", kind: "list", show: (p) => !!p.canViewActivity, what: "The latest things people did: who, what and when.", read: "Every change to stock or prices is recorded here and in the Activity Log.", act: "Open the Activity Log for the full history." },
];

const Bar = ({ w = "w-full" }: { w?: string }) => <span className={`block h-1.5 rounded-full bg-gray-200 ${w}`} />;
const BODY: Record<Kind, ReactNode> = {
  tiles: <div className="grid grid-cols-3 gap-2">{[0, 1, 2].map((i) => <div key={i} className="rounded-lg bg-surface-low p-2"><Bar w="w-2/3" /><span className="mt-2 block h-4 w-1/2 rounded bg-gray-300" /></div>)}</div>,
  bars: <div className="flex h-12 items-end gap-1">{[35, 60, 45, 75, 50, 90, 65, 40].map((h, i) => <span key={i} className="flex-1 rounded-t bg-primary/70" style={{ height: `${h}%` }} />)}</div>,
  stack: <div className="space-y-2"><div className="flex h-3 overflow-hidden rounded-full"><span className="w-1/5 bg-error/70" /><span className="w-1/4 bg-amber-400" /><span className="w-[55%] bg-primary/60" /></div><Bar w="w-1/2" /></div>,
  list: <div className="space-y-1.5"><Bar /><Bar w="w-5/6" /><Bar w="w-2/3" /></div>,
  donut: <div className="flex items-center gap-3"><span className="h-12 w-12 rounded-full border-[8px] border-primary/70 border-r-amber-400 border-t-error/60" /><div className="flex-1 space-y-1.5"><Bar w="w-2/3" /><Bar w="w-1/2" /></div></div>,
};

export default function DashboardExplained() {
  const pol = useAuth((s) => s.me)!.policy as unknown as Record<string, boolean | undefined>; const [active, setActive] = useState<string | null>(null);
  const list = BLOCKS.filter((b) => !b.show || b.show(pol)); const sel = list.find((b) => b.key === active) ?? null;
  return (<>
    <PageHeader crumb="Help" title="Your dashboard, explained" sub="A sketch of the dashboard. Tap a numbered block to see what it shows, how to read it and what to do next."
      actions={<Link href="/guide/"><span className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"><ArrowLeft className="h-4 w-4" />Guide centre</span></Link>} />
    <div className="grid gap-5 lg:grid-cols-5">
      <Card className="p-3 lg:col-span-3"><div className="grid gap-3 sm:grid-cols-2">
        {list.map((b) => { const on = active === b.key; return (
          <button key={b.key} onClick={() => setActive(on ? null : b.key)} aria-pressed={on} aria-label={`${b.n}. ${b.title}`} className={`relative rounded-xl border bg-white p-3 text-left transition ${b.wide ? "sm:col-span-2" : ""} ${on ? "border-primary ring-2 ring-primary/30" : "border-gray-200 hover:border-gray-300"}`}>
            <span className={`absolute -left-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold text-white shadow ${on ? "bg-primary" : "bg-ink"}`}>{b.n}</span>
            <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-gray-500">{b.title}</p>{BODY[b.kind]}
          </button>); })}
      </div></Card>
      <div className="lg:col-span-2">
        {sel ? <Card className="border-primary/40 bg-primary/5 p-4"><p className="flex items-center gap-2 font-bold"><span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-xs text-white">{sel.n}</span>{sel.title}</p>
          <p className="mt-2 text-sm"><b>What it shows.</b> {sel.what}</p><p className="mt-2 text-sm"><b>How to read it.</b> {sel.read}</p><p className="mt-2 text-sm"><b>What to do.</b> {sel.act}</p></Card>
          : <ol className="space-y-1.5">{list.map((b) => <li key={b.key}><button onClick={() => setActive(b.key)} className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm hover:bg-surface-low"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-ink text-xs font-bold text-white">{b.n}</span>{b.title}</button></li>)}</ol>}
        <Card className="mt-4 p-4 text-sm"><p className="mb-1 font-semibold">The bell</p><p className="text-ink-variant">The number on the bell in the top bar is how many requests are waiting for approval. Owners can also decide straight from the email each request sends.</p></Card>
      </div>
    </div>
  </>);
}
