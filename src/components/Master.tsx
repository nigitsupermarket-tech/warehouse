"use client";
import { useEffect, useState } from "react";
import { Plus, Pencil, Ban } from "lucide-react";
import { del, get, post, put, wh, MASTER_TTL } from "@/lib/api";
import { useLoad } from "@/lib/useLoad";
import { friendlyError } from "@/lib/errors";
import { toast } from "@/store/toast";
import { useAuth, Policy } from "@/store/auth";
import DeleteRecord, { useCanDelete } from "@/components/DeleteRecord";
import { Badge, Button, Card, ErrorBox, Field, Input, Modal, PageHeader, Select, Spinner, Table, Td, Textarea } from "@/components/ui";

export type FieldDef =
  | { key: string; label: string; type: "text" | "number" | "textarea"; required?: boolean; hint?: string }
  | { key: string; label: string; type: "select"; options?: { value: string; label: string }[]; from?: { path: string; label?: (r: any) => string; blank?: string; value?: (r: any) => string; always?: { value: string; label: string }[] }; required?: boolean; hint?: string }
  | { key: string; label: string; type: "check" };

export interface MasterConfig {
  crumb: string; title: string; sub: string; path: string; noun: string;
  columns: { head: string; render: (r: any) => React.ReactNode; right?: boolean }[];
  fields: FieldDef[]; blank: Record<string, any>;
  /** Who may add/edit. Defaults to the master-data policy. */
  can?: (p: Policy) => boolean;
  /** Which kind of record this is for delete-with-snapshot (see the server's deleteRules). */
  kind?: string;
  /** Extra text under the title bar (e.g. a hint about how this setup is used). */
  note?: string;
}

/** Options for a select: fixed, or fetched from another list (and kept in the local cache). */
function useOptions(f: Extract<FieldDef, { type: "select" }>) {
  const [opts, setOpts] = useState<{ value: string; label: string }[]>(f.options ?? []);
  useEffect(() => {
    if (!f.from) return;
    let alive = true;
    get<any[]>(wh(f.from.path), undefined, { ttl: MASTER_TTL }).then((rows) => {
      if (!alive) return;
      const seen = new Set<string>(); const out: { value: string; label: string }[] = [];
      if (f.from!.blank !== undefined || !f.from!.value) out.push({ value: "", label: f.from!.blank ?? "—" });
      for (const o of f.from!.always ?? []) { seen.add(o.value); out.push(o); }
      for (const r of rows.filter((x) => x.isActive !== false)) {
        const v = f.from!.value ? f.from!.value(r) : r.id;
        if (seen.has(v)) continue; // several rates can exist for one currency: list the currency once
        seen.add(v); out.push({ value: v, label: f.from!.label ? f.from!.label(r) : r.name });
      }
      setOpts(out);
    }).catch(() => {});
    return () => { alive = false; };
  }, [f.from?.path]); // eslint-disable-line react-hooks/exhaustive-deps
  return opts;
}
function SelectField({ f, value, onChange }: { f: Extract<FieldDef, { type: "select" }>; value: any; onChange: (v: string) => void }) {
  const opts = useOptions(f);
  // A value saved earlier that is no longer in the list (a currency whose rate was removed) stays visible, not silently blanked.
  const all = value && !opts.some((o) => o.value === value) ? [...opts, { value: String(value), label: String(value) }] : opts;
  return <Select value={value ?? ""} onChange={(e) => onChange(e.target.value)}>{all.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</Select>;
}

/** One screen for every simple "list + add/edit/deactivate" setup table. */
export default function MasterPage({ cfg }: { cfg: MasterConfig }) {
  const me = useAuth((s) => s.me);
  const canEdit = !!me && (cfg.can ? cfg.can(me.policy) : me.policy.canEditMasterData);
  const canDeactivate = !!me?.policy.canEditMasterData;
  const canDelete = useCanDelete(cfg.kind);
  const { data, loading, error, reload } = useLoad(() => get<any[]>(wh(cfg.path), undefined, { ttl: MASTER_TTL }), [cfg.path]);
  const [form, setForm] = useState<any | null>(null);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    for (const f of cfg.fields) if ("required" in f && f.required && !String(form[f.key] ?? "").trim()) return toast.err(`${f.label} is required`);
    setSaving(true);
    try {
      const body: any = {};
      for (const f of cfg.fields) body[f.key] = f.type === "number" ? (form[f.key] === "" || form[f.key] == null ? undefined : Number(form[f.key])) : form[f.key];
      if (form.id) await put(wh(`${cfg.path}/${form.id}`), body); else await post(wh(cfg.path), body);
      toast.ok(`${cfg.noun} saved`); setForm(null); reload();
    } catch (e) { toast.err(friendlyError(e)); } finally { setSaving(false); }
  };
  const deactivate = async (r: any) => {
    if (!confirm(`Deactivate ${r.name}? It stays on existing documents but can't be picked for new ones.`)) return;
    try { await del(wh(`${cfg.path}/${r.id}`)); toast.ok("Deactivated"); reload(); } catch (e) { toast.err(friendlyError(e)); }
  };

  return (
    <>
      <PageHeader crumb={cfg.crumb} title={cfg.title} sub={cfg.sub} actions={canEdit && <Button onClick={() => setForm({ ...cfg.blank })}><Plus className="h-4 w-4" />Add {cfg.noun}</Button>} />
      {cfg.note && <p className="mb-3 rounded-xl bg-brand-50 px-4 py-2.5 text-sm text-brand-800">{cfg.note}</p>}
      <Card>
        {loading && !data ? <Spinner /> : error ? <div className="p-4"><ErrorBox text={error} retry={reload} /></div> : (
          <Table head={[...cfg.columns.map((c) => (c.right ? { t: c.head, right: true } : c.head)), "Status", ...(canEdit || canDelete ? [""] : [])]} empty={!data?.length}>
            {(data ?? []).map((r) => (
              <tr key={r.id} className={r.isActive === false ? "opacity-50" : ""}>
                {cfg.columns.map((c, i) => <Td key={i} right={c.right}>{c.render(r)}</Td>)}
                <Td><Badge tone={r.isActive === false ? "gray" : "green"}>{r.isActive === false ? "Inactive" : "Active"}</Badge></Td>
                {(canEdit || canDelete) && <Td className="text-right whitespace-nowrap">
                  {canEdit && <button aria-label="Edit" className="rounded p-1.5 hover:bg-surface-container" onClick={() => setForm({ ...r })}><Pencil className="h-4 w-4" /></button>}
                  {canEdit && r.isActive !== false && canDeactivate && <button aria-label="Deactivate" title="Deactivate (keeps it on old documents)" className="rounded p-1.5 text-gray-500 hover:bg-surface-container" onClick={() => deactivate(r)}><Ban className="h-4 w-4" /></button>}
                  {canDelete && cfg.kind && <DeleteRecord kind={cfg.kind} id={r.id} label={r.name ?? r.code ?? "this record"} noun={cfg.noun} onDone={reload} />}
                </Td>}
              </tr>
            ))}
          </Table>
        )}
      </Card>
      <Modal open={!!form} onClose={() => setForm(null)} title={`${form?.id ? "Edit" : "Add"} ${cfg.noun.toLowerCase()}`}
        footer={<><Button variant="ghost" onClick={() => setForm(null)}>Cancel</Button><Button loading={saving} onClick={save}>Save</Button></>}>
        {form && <div className="grid gap-4 sm:grid-cols-2">
          {cfg.fields.map((f) => f.type === "check" ? (
            <label key={f.key} className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" className="h-4 w-4 accent-brand-600" checked={!!form[f.key]} onChange={(e) => setForm({ ...form, [f.key]: e.target.checked })} />{f.label}</label>
          ) : (
            <div key={f.key} className={f.type === "textarea" ? "sm:col-span-2" : ""}>
              <Field label={f.label} hint={"hint" in f ? f.hint : undefined}>
                {f.type === "select" ? <SelectField f={f} value={form[f.key]} onChange={(v) => setForm({ ...form, [f.key]: v })} />
                  : f.type === "textarea" ? <Textarea rows={2} value={form[f.key] ?? ""} onChange={(e) => setForm({ ...form, [f.key]: e.target.value })} />
                  : <Input type={f.type} step={f.type === "number" ? "any" : undefined} value={form[f.key] ?? ""} onChange={(e) => setForm({ ...form, [f.key]: e.target.value })} />}
              </Field>
            </div>
          ))}
        </div>}
      </Modal>
    </>
  );
}
