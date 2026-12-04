"use client";
import MasterPage from "@/components/Master";
import { Badge } from "@/components/ui";
export default function Page() {
  return <MasterPage cfg={{
    crumb: "Setup", title: "Outlets & Customers", sub: "Who stock invoices are made out to — the supermarket, a restaurant, or any other customer.", path: "/outlets", noun: "Customer",
    can: (p) => p.canManageOutlets,
    note: "Only a supermarket outlet adds stock to the store when its invoice is approved. Restaurants and other customers are recorded as stock leaving the warehouse.",
    columns: [
      { head: "Name", render: (r) => <span className="font-semibold">{r.name}</span> },
      { head: "Type", render: (r) => <Badge tone={r.type === "SUPERMARKET" ? "green" : r.type === "RESTAURANT" ? "amber" : "gray"}>{r.type}</Badge> },
      { head: "Contact", render: (r) => [r.contact, r.phone, r.email].filter(Boolean).join(" · ") || "—" },
    ],
    fields: [
      { key: "name", label: "Name", type: "text", required: true },
      { key: "type", label: "Type", type: "select", options: [{ value: "SUPERMARKET", label: "Supermarket" }, { value: "RESTAURANT", label: "Restaurant" }, { value: "OTHER", label: "Other customer" }] },
      { key: "contact", label: "Contact person", type: "text" }, { key: "phone", label: "Phone", type: "text" },
      { key: "email", label: "Email", type: "text" }, { key: "address", label: "Address", type: "textarea" },
    ],
    blank: { type: "OTHER" },
    kind: "outlet",
  }} />;
}
