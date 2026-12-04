"use client";
import { Search } from "lucide-react";
import { get, wh } from "@/lib/api";
import { useLoad } from "@/lib/useLoad";
import { useStored } from "@/lib/useStored";
import { qsOf } from "@/lib/outcome";
import { fmtDateTime } from "@/lib/format";
import { Badge, Button, Card, ErrorBox, Input, PageHeader, Select, Spinner } from "@/components/ui";
import type { Activity } from "@/lib/types";

const TONE: Record<string, "green" | "blue" | "amber" | "red" | "gray"> = { CREATE: "green", RESTORE: "green", APPROVE: "green", UPDATE: "blue", SUBMIT: "blue", RECEIVE: "blue", TRANSFER: "blue", EXPORT: "gray", LOGIN: "gray", LOGOUT: "gray", DEACTIVATE: "amber", CANCEL: "amber", REJECT: "amber", DELETE: "red", DENIED: "red" };
const ACTIONS = ["CREATE", "UPDATE", "DEACTIVATE", "DELETE", "RESTORE", "SUBMIT", "RECEIVE", "CANCEL", "APPROVE", "REJECT", "EXPORT", "LOGIN", "LOGOUT", "DENIED"];

export default function ActivityLog() {
  const [f, setF] = useStored("activity-filters", { q: "", action: "", from: "", to: "", page: 1 });
  const key = qsOf({ ...f, limit: 50 });
  const { data, loading, error, reload } = useLoad(() => get<{ rows: Activity[]; total: number; pages: number }>(wh(`/activity?${key}`)), [key]);
  const set = (p: Partial<typeof f>) => setF({ ...f, page: 1, ...p });
  const res = data; const rows: Activity[] = res?.rows ?? []; const pages = res?.pages ?? 1;
  return (
    <>
      <PageHeader crumb="Insight" title="Activity Log" sub="Who did what, when. Changes, approvals, deletions, downloads, sign-ins and refused attempts. Reading pages is not recorded." />
      <Card>
        <div className="grid gap-2 border-b border-gray-100 p-3 sm:grid-cols-5">
          <div className="relative sm:col-span-2"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" /><Input className="pl-9" placeholder="Search a person, product or number" value={f.q} onChange={(e) => set({ q: e.target.value })} /></div>
          <Select value={f.action} onChange={(e) => set({ action: e.target.value })}><option value="">Any action</option>{ACTIONS.map((a) => <option key={a} value={a}>{a.charAt(0) + a.slice(1).toLowerCase()}</option>)}</Select>
          <Input type="date" aria-label="From" value={f.from} onChange={(e) => set({ from: e.target.value })} />
          <Input type="date" aria-label="To" value={f.to} onChange={(e) => set({ to: e.target.value })} />
        </div>
        {loading && !data ? <Spinner /> : error ? <div className="p-4"><ErrorBox text={error} retry={reload} /></div> : !rows.length ? <p className="py-12 text-center text-sm text-outline">No activity matches.</p> : (
          <ul className="divide-y divide-line/30">
            {rows.map((a) => (
              <li key={a.id} className="flex flex-wrap items-start justify-between gap-3 px-5 py-3">
                <div className="min-w-0"><div className="flex items-center gap-2"><Badge tone={TONE[a.action] ?? "gray"}>{a.action}</Badge>{a.via === "email-link" && <Badge tone="gray">via email link</Badge>}</div>
                  <p className="mt-1 text-sm font-medium">{a.summary}</p>
                  <p className="text-xs text-outline">{a.userName}{a.userRole ? ` (${a.userRole})` : ""}</p></div>
                <span className="whitespace-nowrap text-xs text-outline">{fmtDateTime(a.createdAt)}</span>
              </li>
            ))}
          </ul>
        )}
        <div className="flex items-center justify-between border-t border-gray-100 px-4 py-3 text-sm text-gray-600"><span>{(res?.total ?? 0).toLocaleString()} entries</span>
          <span className="flex items-center gap-2"><Button size="sm" variant="ghost" disabled={f.page <= 1} onClick={() => setF({ ...f, page: f.page - 1 })}>Previous</Button>Page {f.page} of {pages}<Button size="sm" variant="ghost" disabled={f.page >= pages} onClick={() => setF({ ...f, page: f.page + 1 })}>Next</Button></span></div>
      </Card>
    </>
  );
}
