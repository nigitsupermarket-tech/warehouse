"use client";
import MasterPage from "@/components/Master";
import { Badge } from "@/components/ui";
import { naira } from "@/lib/format";
const METHODS = [["WEIGHT", "By weight"], ["VALUE", "By value (pro-rata)"], ["VOLUME", "By volume"], ["PER_UNIT", "Per piece"], ["PER_PACK", "Per carton/pack"], ["EQUAL", "Split equally"]];
export default function Page() {
  return <MasterPage cfg={{
    crumb: "Purchases & Costs", title: "Surcharge Rules Master", sub: "Freight, customs, storage and local logistics. Each rule decides how its cost is spread across the lines of a purchase order.", path: "/surcharge-rules", noun: "Surcharge rule",
    columns: [
      { head: "Rule", render: (r) => <span className="font-semibold">{r.name}</span> }, { head: "Category", render: (r) => r.category },
      { head: "Allocation", render: (r) => METHODS.find((m) => m[0] === r.method)?.[1] ?? r.method },
      { head: "Default amount", right: true, render: (r) => (r.defaultAmount ? (r.currency === "NGN" ? naira(r.defaultAmount) : `${r.currency} ${r.defaultAmount}`) : "—") },
      { head: "Receipt", render: (r) => (r.requiresDocument ? <Badge tone="amber">Document required</Badge> : "—") },
    ],
    fields: [
      { key: "name", label: "Name", type: "text", required: true },
      { key: "category", label: "Category", type: "select", options: ["FREIGHT", "CUSTOMS", "STORAGE", "LOGISTICS", "OTHER"].map((v) => ({ value: v, label: v })) },
      { key: "method", label: "Spread across lines", type: "select", options: METHODS.map(([value, label]) => ({ value, label })) },
      { key: "defaultAmount", label: "Default amount", type: "number" }, { key: "currency", label: "Currency", hint: "Currencies from Exchange Rates", type: "select", from: { path: "/rates", blank: undefined as any, value: (r: any) => r.currency, always: [{ value: "NGN", label: "NGN · Naira" }], label: (r: any) => `${r.currency}${r.currencyName ? " · " + r.currencyName : ""}` } },
      { key: "requiresDocument", label: "A receipt must be attached when this is used", type: "check" }, { key: "description", label: "Notes", type: "textarea" },
    ],
    blank: { category: "FREIGHT", method: "VALUE", currency: "NGN" },
    kind: "surcharge-rule",
  }} />;
}
