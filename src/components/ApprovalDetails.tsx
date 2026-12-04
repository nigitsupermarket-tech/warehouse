"use client";
import { ApprovalDetails } from "@/lib/types";

/** The facts and line items of a request, shown the same way in the Approvals page and in the emailed link. */
export function DetailsView({ d, evidence, verifiedBy, verifyNote, failure }: { d?: ApprovalDetails | null; evidence?: number; verifiedBy?: string | null; verifyNote?: string | null; failure?: string | null }) {
  if (!d) return <p className="text-sm text-outline">No further details were recorded for this request.</p>;
  const cols = d.lines?.length ? Object.keys(d.lines[0]) : [];
  return (
    <div className="space-y-3">
      <p className="font-semibold">{d.title}</p>
      <dl className="divide-y divide-line/30 rounded-xl border border-line/40">
        {d.facts.map(([k, v]) => <div key={k} className="flex justify-between gap-4 px-3 py-2 text-sm"><dt className="shrink-0 text-outline">{k}</dt><dd className="text-right font-medium break-words">{v}</dd></div>)}
        {!!evidence && <div className="flex justify-between gap-4 px-3 py-2 text-sm"><dt className="text-outline">Evidence</dt><dd className="font-medium">{evidence} file(s) attached</dd></div>}
        {verifiedBy && <div className="flex justify-between gap-4 px-3 py-2 text-sm"><dt className="text-outline">Checked by manager</dt><dd className="text-right font-medium">{verifiedBy}{verifyNote ? ` — ${verifyNote}` : ""}</dd></div>}
      </dl>
      {failure && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">Last attempt failed: {failure}. You can retry or reject it.</p>}
      {!!cols.length && (
        <div className="overflow-x-auto rounded-xl border border-line/40"><table className="w-full text-xs"><thead className="bg-surface-low text-outline"><tr>{cols.map((c) => <th key={c} className="px-3 py-2 text-left font-medium capitalize">{c}</th>)}</tr></thead>
          <tbody className="divide-y divide-line/30">{d.lines!.slice(0, 60).map((l, i) => <tr key={i}>{cols.map((c) => <td key={c} className="px-3 py-2">{l[c] == null ? "—" : String(l[c])}</td>)}</tr>)}</tbody></table></div>
      )}
    </div>
  );
}
