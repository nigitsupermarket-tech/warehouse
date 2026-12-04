"use client";
import MasterPage from "@/components/Master";
import { qty } from "@/lib/format";
export default function Page() {
  return <MasterPage cfg={{
    crumb: "Setup", title: "Unit Types", sub: "Carton, pack, pallet, piece… Shown on purchase orders and invoices — item by item or grouped by unit.", path: "/units", noun: "Unit type",
    columns: [
      { head: "Name", render: (r) => <span className="font-semibold">{r.name}</span> }, { head: "Code", render: (r) => <span className="num">{r.code}</span> },
      { head: "Default pieces per unit", right: true, render: (r) => qty(r.piecesPer) },
    ],
    fields: [
      { key: "name", label: "Name", type: "text", required: true, hint: "Carton" }, { key: "code", label: "Code", type: "text", required: true, hint: "CTN" },
      { key: "piecesPer", label: "Default pieces per unit", type: "number", hint: "24 for a carton of 24" },
    ],
    blank: { piecesPer: 1 },
    kind: "unit",
  }} />;
}
