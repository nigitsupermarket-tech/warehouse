"use client";
import { useEffect, useState } from "react";
import { get, put, wh } from "@/lib/api";
import { useLoad } from "@/lib/useLoad";
import { friendlyError } from "@/lib/errors";
import { toast } from "@/store/toast";
import { Settings } from "@/lib/types";
import { announceSettingsChanged } from "@/lib/useSettings";
import { Button, Card, ErrorBox, Field, Input, PageHeader, Select, Spinner } from "@/components/ui";
import { EmailCard } from "@/components/EmailCard";
import { useAuth } from "@/store/auth";

const UPLOADS: [string, string, string][] = [
  ["PO_SUPPLIER_INVOICE", "Supplier invoice on a purchase order", "Needed before a PO can be submitted for approval"],
  ["SURCHARGE_RECEIPT", "Receipt for each surcharge", "Freight, customs… needed on POs that have surcharges"],
  ["GOODS_RECEIPT", "Goods received note", "Needed when receiving goods into a location"],
  ["DISPATCH_PROOF", "Dispatch proof on store invoices", "Signed delivery note before an invoice goes to approval"],
  ["ADJUSTMENT_EVIDENCE", "Evidence for damage / write-offs", "Photo or report, needed for stock adjustments"],
];

export default function SettingsPage() {
  const role = useAuth((x) => x.me?.role);
  const { data, loading, error, reload } = useLoad(() => get<Settings>(wh("/settings")));
  const [s, setS] = useState<Settings | null>(null); const [saving, setSaving] = useState(false);
  useEffect(() => { if (data) setS(data); }, [data]);
  if (loading && !s) return <Spinner />;
  if (error || !s) return <ErrorBox text={error ?? "Could not load"} retry={reload} />;
  const CATS: [string, string][] = [["DAMAGE_WRITEOFF", "Damage write-off"], ["EXPIRY_WRITEOFF", "Expiry write-off"], ["ADJUSTMENT", "Stock count correction"], ["OPENING_BALANCE_CORRECTION", "Opening balance correction"], ["OTHER_AUTHORIZED_ADJUSTMENT", "Other authorized adjustment"]];
  const toggleCat = (k: string) => setS({ ...s, evidenceRequired: (s.evidenceRequired ?? []).includes(k) ? (s.evidenceRequired ?? []).filter((x) => x !== k) : [...(s.evidenceRequired ?? []), k] });
  const toggle = (k: string) => setS({ ...s, requiredUploads: s.requiredUploads.includes(k) ? s.requiredUploads.filter((x) => x !== k) : [...s.requiredUploads, k] });
  const save = async () => {
    setSaving(true);
    try { await put(wh("/settings"), { exchangeRateMode: s.exchangeRateMode, exchangeRateApiUrl: s.exchangeRateApiUrl ?? "", requiredUploads: s.requiredUploads, expiryAlertDays: s.expiryAlertDays, defaultMarkupPct: s.defaultMarkupPct, invoicePrefix: s.invoicePrefix, useShelves: s.useShelves === true, requireVerification: s.requireVerification === true, locationAccess: s.locationAccess === true, evidenceRequired: s.evidenceRequired ?? [], highValueWriteoffNgn: s.highValueWriteoffNgn ?? null }); toast.ok("Settings saved"); announceSettingsChanged(); reload(); }
    catch (e) { toast.err(friendlyError(e)); } finally { setSaving(false); }
  };
  return (
    <>
      <PageHeader crumb="Setup" title="Warehouse Settings" sub="Rules that apply to everyone in the warehouse app." actions={<Button loading={saving} onClick={save}>Save changes</Button>} />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5 lg:col-span-2">
          <h2 className="font-semibold">Controls &amp; theft prevention</h2>
          <p className="mb-4 text-sm text-ink-variant">Optional rules the owner can switch on. Everything is off until you turn it on, so a single-warehouse setup keeps working as it is.</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-line/50 p-3"><input type="checkbox" className="mt-1" checked={s.requireVerification === true} onChange={(e) => setS({ ...s, requireVerification: e.target.checked })} /><span><b className="text-sm">A manager checks every delivery first</b><span className="block text-xs text-outline">Goods received by warehouse staff wait for a manager to count them before the owner is asked to approve.</span></span></label>
            <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-line/50 p-3"><input type="checkbox" className="mt-1" checked={s.locationAccess === true} onChange={(e) => setS({ ...s, locationAccess: e.target.checked })} /><span><b className="text-sm">Limit people to their own locations</b><span className="block text-xs text-outline">Warehouse staff and managers only work in the locations you assign them (Owner controls → Access). Has no effect with a single location.</span></span></label>
          </div>
          <p className="mb-2 mt-4 text-sm font-medium">Evidence (photo or document) required for</p>
          <div className="flex flex-wrap gap-2">{CATS.map(([k, l]) => <label key={k} className="flex items-center gap-2 rounded-lg border border-line/50 px-3 py-1.5 text-sm"><input type="checkbox" checked={(s.evidenceRequired ?? []).includes(k)} onChange={() => toggleCat(k)} />{l}</label>)}</div>
          <div className="mt-4 max-w-xs"><Field label="High-value limit (₦)" hint="A stock removal worth at least this needs evidence and a confirmation. Default ₦100,000."><Input type="number" min="1" value={s.highValueWriteoffNgn ?? ""} placeholder="100000" onChange={(e) => setS({ ...s, highValueWriteoffNgn: e.target.value === "" ? null : Number(e.target.value) })} /></Field></div>
        </Card>
        <Card className="p-5 lg:col-span-2">
          <h2 className="font-semibold">Required documents</h2>
          <p className="mb-4 text-sm text-ink-variant">Tick the uploads that must be attached before an action can go ahead. Files are stored in Cloudflare R2.</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {UPLOADS.map(([k, t, d]) => (
              <label key={k} className="flex cursor-pointer items-start gap-3 rounded-lg border border-line/50 p-3 hover:bg-surface-low">
                <input type="checkbox" className="mt-1 h-4 w-4 accent-brand-600" checked={s.requiredUploads.includes(k)} onChange={() => toggle(k)} />
                <span><span className="block text-sm font-medium">{t}</span><span className="text-xs text-ink-variant">{d}</span></span>
              </label>
            ))}
          </div>
        </Card>
        <Card className="p-5 lg:col-span-2">
          <h2 className="font-semibold">Shelves &amp; lines</h2>
          <label className="mt-2 flex cursor-pointer items-start gap-3 rounded-lg border border-line/50 p-3 hover:bg-surface-low">
            <input type="checkbox" className="mt-1 h-4 w-4 accent-brand-600" checked={s.useShelves === true} onChange={(e) => setS({ ...s, useShelves: e.target.checked })} />
            <span><span className="block text-sm font-medium">Track the shelf and line each item sits on</span>
              <span className="text-xs text-ink-variant">Off by default. When off, goods are simply &ldquo;in&rdquo; a location: the Shelves &amp; Lines page, shelf fields, shelf moves and the shelf column on imports are all hidden, and any shelf sent is ignored. Switching it on later does not lose anything; stock already on shelves keeps its shelf.</span></span>
          </label>
        </Card>
        <Card className="space-y-4 p-5">
          <h2 className="font-semibold">Exchange rates</h2>
          <Field label="Default rate source" hint="Manual: you set the default. API: refresh pulls the live market rate.">
            <Select value={s.exchangeRateMode} onChange={(e) => setS({ ...s, exchangeRateMode: e.target.value as any })}><option value="MANUAL">Manual (default)</option><option value="API">External API</option></Select>
          </Field>
          {s.exchangeRateMode === "API" && <Field label="API URL" hint="https only. {BASE} is replaced by the currency code. Leave empty for open.er-api.com."><Input value={s.exchangeRateApiUrl ?? ""} placeholder="https://open.er-api.com/v6/latest/{BASE}" onChange={(e) => setS({ ...s, exchangeRateApiUrl: e.target.value })} /></Field>}
        </Card>
        <Card className="space-y-4 p-5">
          <h2 className="font-semibold">Stock & pricing</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Expiry alert (days before)"><Input type="number" min="1" value={s.expiryAlertDays} onChange={(e) => setS({ ...s, expiryAlertDays: Number(e.target.value) })} /></Field>
            <Field label="Default markup %" hint="Used for suggested selling prices"><Input type="number" min="0" step="any" value={s.defaultMarkupPct} onChange={(e) => setS({ ...s, defaultMarkupPct: Number(e.target.value) })} /></Field>
            <Field label="Invoice number prefix"><Input maxLength={8} value={s.invoicePrefix} onChange={(e) => setS({ ...s, invoicePrefix: e.target.value.toUpperCase() })} /></Field>
          </div>
        </Card>
        {role === "ADMIN" && <EmailCard />}
      </div>
    </>
  );
}
