"use client";
import MasterPage from "@/components/Master";
import { qty } from "@/lib/format";
export default function Page() {
  return <MasterPage cfg={{
    crumb: "Setup", title: "Warehouse Locations", sub: "Depots, transit bays and quarantine zones. Every batch of stock lives in exactly one location.", path: "/locations", noun: "Location",
    columns: [
      { head: "Code", render: (r) => <span className="font-semibold num">{r.code}</span> },
      { head: "Name", render: (r) => r.name },
      { head: "Kind", render: (r) => r.kind },
      { head: "Condition", render: (r) => r.condition || "—" },
      { head: "Capacity (pcs)", right: true, render: (r) => (r.capacity ? qty(r.capacity) : "—") },
      { head: "Site lead", render: (r) => r.siteLead || "—" },
    ],
    fields: [
      { key: "code", label: "Code", type: "text", required: true, hint: "e.g. WH01" }, { key: "name", label: "Name", type: "text", required: true },
      { key: "kind", label: "Kind", type: "select", options: ["WAREHOUSE", "TRANSIT", "QUARANTINE", "DAMAGED"].map((v) => ({ value: v, label: v })) },
      { key: "condition", label: "Storage condition", type: "text", hint: "Ambient, 18°C controlled…" },
      { key: "capacity", label: "Capacity (pieces)", type: "number" }, { key: "siteLead", label: "Site lead", type: "text" },
      { key: "address", label: "Address", type: "textarea" },
    ],
    blank: { kind: "WAREHOUSE" },
    kind: "location",
  }} />;
}
