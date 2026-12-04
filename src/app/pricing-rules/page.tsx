"use client";
import MasterPage from "@/components/Master";
import { Badge } from "@/components/ui";
const METHOD: Record<string, string> = { MARKUP_PERCENT: "Markup on cost (%)", MARGIN_PERCENT: "Profit margin on price (%)", FIXED_AMOUNT: "Fixed profit per piece (₦)" };
export default function Page() {
  return <MasterPage cfg={{
    crumb: "Setup", title: "Pricing Rules", sub: "How a selling price is worked out from landed cost. Only an admin can change these.", path: "/pricing/rules", noun: "Rule",
    can: (p) => p.canManagePricing,
    note: "Landed cost already includes the surcharges you set on the purchase order. A rule adds your profit on top: a % markup, a % margin, or a fixed naira amount per piece.",
    columns: [
      { head: "Rule", render: (r) => <span className="font-semibold">{r.name}{r.isDefault && <Badge tone="green"> default</Badge>}</span> },
      { head: "Method", render: (r) => METHOD[r.method] ?? r.method },
      { head: "Value", right: true, render: (r) => (r.method === "FIXED_AMOUNT" ? `₦${Number(r.value).toLocaleString()}` : `${r.value}%`) },
      { head: "Round to", right: true, render: (r) => (r.roundTo ? `₦${r.roundTo}` : "none") },
      { head: "Applies to", render: (r) => r.outletName ?? <span className="text-outline">{String(r.channel).toLowerCase()} (any)</span> },
    ],
    fields: [
      { key: "name", label: "Rule name", type: "text", required: true },
      { key: "method", label: "Method", type: "select", options: Object.entries(METHOD).map(([value, label]) => ({ value, label })) },
      { key: "value", label: "Value", type: "number", required: true, hint: "Percent, or naira for a fixed amount" },
      { key: "roundTo", label: "Round price up to nearest (₦)", type: "number", hint: "10 gives prices like ₦1,240. 0 keeps exact kobo." },
      { key: "outletId", label: "Applies to", type: "select", required: true, from: { path: "/outlets", blank: "Choose an outlet…", label: (o) => `${o.name} (${String(o.type).toLowerCase()})` }, hint: "From Outlets & Customers" },
      { key: "isDefault", label: "Use as the default for this outlet", type: "check" },
      { key: "note", label: "Note", type: "textarea" },
    ],
    blank: { method: "MARKUP_PERCENT", roundTo: 10, outletId: "", value: 25 },
    kind: "pricing-rule",
  }} />;
}
