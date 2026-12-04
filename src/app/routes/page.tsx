"use client";
import MasterPage from "@/components/Master";
export default function Page() {
  return <MasterPage cfg={{
    crumb: "Setup", title: "Routes & Consignments", sub: "How goods travel to you. Pick a route on a purchase order and its consignment note travels with it.", path: "/routes", noun: "Route",
    can: (p) => p.canEditPOs,
    columns: [
      { head: "Route", render: (r) => <span className="font-semibold">{r.name}</span> },
      { head: "From → To", render: (r) => [r.origin, r.destination].filter(Boolean).join(" → ") || "—" },
      { head: "Mode", render: (r) => r.mode },
      { head: "Transit", render: (r) => (r.transitDays != null ? `${r.transitDays} days` : "—") },
      { head: "Consignment note", render: (r) => <span className="line-clamp-2 max-w-xs text-ink-variant">{r.consignmentNote || "—"}</span> },
    ],
    fields: [
      { key: "name", label: "Route name", type: "text", required: true, hint: "e.g. Shenzhen → Lagos (sea)" },
      { key: "mode", label: "Mode", type: "select", options: [{ value: "SEA", label: "Sea" }, { value: "AIR", label: "Air" }, { value: "ROAD", label: "Road" }, { value: "RAIL", label: "Rail" }] },
      { key: "origin", label: "Origin", type: "text" }, { key: "destination", label: "Destination", type: "text" },
      { key: "transitDays", label: "Transit days", type: "number" },
      { key: "consignmentNote", label: "Consignment note", type: "textarea", hint: "Shipping line, reference, port, anything the receiving team needs." },
    ],
    blank: { mode: "SEA" },
    kind: "route",
  }} />;
}
