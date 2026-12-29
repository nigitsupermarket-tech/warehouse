"use client";
import MasterPage from "@/components/Master";
export default function Page() {
  return <MasterPage cfg={{
    crumb: "Setup", title: "Suppliers", sub: "Who you buy from, and the currency they invoice in.", path: "/suppliers", noun: "Supplier",
    columns: [
      { head: "Name", render: (r) => <span className="font-semibold">{r.name}</span> }, { head: "Country", render: (r) => r.country || "—" },
      { head: "Currency", render: (r) => r.currency }, { head: "Contact", render: (r) => [r.contact, r.phone, r.email].filter(Boolean).join(" · ") || "—" },
    ],
    fields: [
      { key: "name", label: "Name", type: "text", required: true }, { key: "country", label: "Country", type: "text" },
      { key: "currency", label: "Invoice currency", hint: "Currencies from Exchange Rates", type: "select", from: { path: "/rates", blank: undefined as any, value: (r: any) => r.currency, always: [{ value: "NGN", label: "NGN · Naira" }], label: (r: any) => `${r.currency}${r.currencyName ? " · " + r.currencyName : ""}` } }, { key: "contact", label: "Contact person", type: "text" },
      { key: "phone", label: "Phone", type: "text" }, { key: "email", label: "Email", type: "text" }, { key: "address", label: "Address", type: "textarea" },
    ],
    blank: { currency: "NGN" },
    kind: "supplier",
  }} />;
}
