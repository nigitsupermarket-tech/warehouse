"use client";
import { useState } from "react";
import { RefreshCw, Plus, Star } from "lucide-react";
import { get, patch, post, wh } from "@/lib/api";
import DeleteRecord, { useCanDelete } from "@/components/DeleteRecord";
import { useLoad } from "@/lib/useLoad";
import { friendlyError } from "@/lib/errors";
import { toast } from "@/store/toast";
import { fmtDateTime, naira } from "@/lib/format";
import { Rate, Settings } from "@/lib/types";
import { CURRENCIES, currencyInfo, symbolFor } from "@/lib/currencies";
import { Badge, Button, Card, ErrorBox, Field, Input, Modal, PageHeader, Spinner, Table, Td } from "@/components/ui";

export default function Rates() {
  const canDelete = useCanDelete("rate");
  const rates = useLoad(() => get<Rate[]>(wh("/rates")));
  const settings = useLoad(() => get<Settings>(wh("/settings")));
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ currency: "EUR", symbol: "€", currencyName: "Euro", rateNgn: "", note: "" });
  const [symTouched, setSymTouched] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  const run = async (id: string, fn: () => Promise<any>, ok: string) => {
    setBusy(id);
    try { await fn(); toast.ok(ok); rates.reload(); } catch (e) { toast.err(friendlyError(e)); } finally { setBusy(null); }
  };
  const isApi = settings.data?.exchangeRateMode === "API";
  const defaults = (rates.data ?? []).filter((r) => r.isDefault);
  const currencies = [...new Set((rates.data ?? []).map((r) => r.currency))];

  return (
    <>
      <PageHeader crumb="Purchases & Costs" title="Exchange Rates" sub={isApi ? "API mode: refreshing pulls the latest market rate and makes it the default for new purchase orders." : "Manual mode: the rate you mark as default is what new purchase orders use. A PO keeps the rate it was created with."}
        actions={<><Button variant="ghost" onClick={() => { setSymTouched(false); setOpen(true); }}><Plus className="h-4 w-4" />Add currency / set rate</Button></>} />
      {rates.loading && !rates.data ? <Spinner /> : rates.error ? <ErrorBox text={rates.error} retry={rates.reload} /> : (
        <>
          <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {defaults.map((d) => (
              <Card key={d.id} className="p-5">
                <div className="flex items-center justify-between"><p className="label">1 {d.currency}{d.currencyName ? ` · ${d.currencyName}` : ""} =</p><Badge tone={d.source === "API" ? "blue" : "gray"}>{d.source}</Badge></div>
                <p className="mt-2 text-2xl font-bold num"><span className="mr-1 text-lg font-semibold text-ink-variant">{symbolFor(d.currency, d.symbol)}1 =</span>{naira(d.rateNgn)}</p>
                <p className="mt-1 text-xs text-ink-variant">Updated {fmtDateTime(d.effectiveAt)}{d.setByName ? ` by ${d.setByName}` : ""}</p>
                {isApi && <Button size="sm" variant="soft" className="mt-3" loading={busy === d.id} onClick={() => run(d.id, () => post(wh("/rates/refresh"), { currency: d.currency }), `${d.currency} refreshed`)}><RefreshCw className="h-3.5 w-3.5" />Refresh now</Button>}
              </Card>
            ))}
            {!defaults.length && <Card className="p-5 text-sm text-ink-variant sm:col-span-2">No default rates yet. Use “Set rate” to add the first one (for example EUR).</Card>}
          </div>
          <Card>
            <div className="border-b border-line/40 px-5 py-3 font-semibold">History</div>
            <Table head={["Currency", "Sign", { t: "Rate (₦)", right: true }, "Source", "Set by", "When", "Default", ""]} empty={!rates.data?.length}>
              {(rates.data ?? []).map((r) => (
                <tr key={r.id}>
                  <Td className="font-semibold">{r.currency}{r.currencyName && <span className="block text-xs font-normal text-outline">{r.currencyName}</span>}</Td><Td>{symbolFor(r.currency, r.symbol)}</Td><Td right>{naira(r.rateNgn)}</Td><Td>{r.source}</Td><Td>{r.setByName ?? "—"}</Td><Td>{fmtDateTime(r.effectiveAt)}</Td>
                  <Td>{r.isDefault ? <Badge tone="green">Default</Badge> : <button className="text-xs font-semibold text-primary hover:underline" onClick={() => run(r.id, () => patch(wh(`/rates/${r.id}/default`)), "Default changed")}><Star className="mr-1 inline h-3 w-3" />Make default</button>}</Td>
                  <Td className="text-right">{!r.isDefault && canDelete && <DeleteRecord kind="rate" id={r.id} label={`${r.currency} @ ${naira(r.rateNgn)}`} noun="Rate entry" onDone={rates.reload} />}</Td>
                </tr>
              ))}
            </Table>
          </Card>
        </>
      )}
      <Modal open={open} onClose={() => setOpen(false)} title="Add currency / set exchange rate"
        footer={<><Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button><Button loading={busy === "new"} onClick={() => run("new", async () => { await post(wh("/rates"), { currency: f.currency, rateNgn: Number(f.rateNgn), symbol: f.symbol || undefined, currencyName: f.currencyName || undefined }); setOpen(false); }, "Rate saved")}>Save as default</Button></>}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Currency" hint={currencies.length ? `On file: ${currencies.join(", ")}` : "3-letter code, or pick a common one"}>
            <Input list="common-currencies" value={f.currency} maxLength={3} onChange={(e) => {
              const code = e.target.value.toUpperCase(); const known = currencyInfo(code); const onFile = (rates.data ?? []).find((r) => r.currency === code);
              setF({ ...f, currency: code, currencyName: onFile?.currencyName ?? known?.name ?? f.currencyName, symbol: symTouched ? f.symbol : onFile?.symbol ?? known?.symbol ?? f.symbol });
            }} />
            <datalist id="common-currencies">{CURRENCIES.filter((c) => c.code !== "NGN").map((c) => <option key={c.code} value={c.code}>{c.name} ({c.symbol})</option>)}</datalist>
          </Field>
          <Field label="Sign" hint="Shown beside amounts, e.g. € $ £"><Input value={f.symbol} maxLength={6} onChange={(e) => { setSymTouched(true); setF({ ...f, symbol: e.target.value }); }} /></Field>
          <Field label="Name"><Input value={f.currencyName} onChange={(e) => setF({ ...f, currencyName: e.target.value })} /></Field>
          <Field label={`₦ per 1 ${f.currency || "unit"}`}><Input type="number" step="any" min="0" value={f.rateNgn} onChange={(e) => setF({ ...f, rateNgn: e.target.value })} /></Field>
        </div>
      </Modal>
    </>
  );
}
