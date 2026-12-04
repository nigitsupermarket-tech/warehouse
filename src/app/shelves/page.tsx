"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { Plus, Trash2, Pencil, Search } from "lucide-react";
import { api, bustCache, get, put, wh, MASTER_TTL } from "@/lib/api";
import { useSettings } from "@/lib/useSettings";
import DeleteRecord, { useCanDelete } from "@/components/DeleteRecord";
import { useLoad } from "@/lib/useLoad";
import { friendlyError } from "@/lib/errors";
import { toast } from "@/store/toast";
import { useAuth } from "@/store/auth";
import { Badge, Button, Card, ErrorBox, Field, Input, Modal, PageHeader, Select, Spinner, Table, Td } from "@/components/ui";
import type { Location } from "@/lib/types";

interface Bin { id: string; locationId: string; locationName: string; shelf: string; line: string; code: string; note?: string; pieces: number; products: number }

export default function Shelves() {
  const { settings } = useSettings();
  if (settings && settings.useShelves !== true) return (
    <>
      <PageHeader crumb="Setup" title="Shelves & Lines" sub="Shelf tracking is switched off." />
      <Card className="p-6 text-sm"><p>Goods are tracked by location only. An admin can switch on shelf and line tracking in <Link className="font-semibold text-brand-700 underline" href="/settings/">Settings</Link>.</p></Card>
    </>
  );
  return <ShelvesInner />;
}
function ShelvesInner() {
  const can = !!useAuth((s) => s.me?.policy.canEditMasterData);
  const canDelete = useCanDelete("bin");
  const { data, loading, error, reload } = useLoad(async () => ({
    bins: await get<Bin[]>(wh("/bins")),
    locations: (await get<Location[]>(wh("/locations"), undefined, { ttl: MASTER_TTL })).filter((l) => l.isActive),
  }));
  const [q, setQ] = useState(""); const [loc, setLoc] = useState(""); const [onlyEmpty, setOnlyEmpty] = useState(false);
  const [add, setAdd] = useState<{ locationId: string; shelf: string; lines: string; note: string } | null>(null);
  const [edit, setEdit] = useState<Bin | null>(null);
  const [busy, setBusy] = useState(false);

  const rows = useMemo(() => (data?.bins ?? []).filter((b) =>
    (!loc || b.locationId === loc) && (!onlyEmpty || b.pieces === 0) && (!q || `${b.code} ${b.locationName} ${b.note ?? ""}`.toLowerCase().includes(q.toLowerCase()))), [data, q, loc, onlyEmpty]);

  const create = async () => {
    if (!add) return;
    if (!add.locationId) return toast.err("Choose a location");
    if (!add.shelf.trim()) return toast.err("Give the shelf a name, e.g. A");
    const n = Number(add.lines);
    if (!Number.isInteger(n) || n < 1 || n > 60) return toast.err("Lines must be a whole number from 1 to 60");
    setBusy(true);
    try {
      const r = await api.post(wh("/bins"), { locationId: add.locationId, shelf: add.shelf.trim(), lines: n, note: add.note || undefined });
      bustCache();
      const made = r.data.data.length, skipped = r.data.skipped ?? 0;
      toast.ok(`${made} line${made === 1 ? "" : "s"} added${skipped ? ` (${skipped} already existed)` : ""}`);
      setAdd(null); reload();
    } catch (e) { toast.err(friendlyError(e)); } finally { setBusy(false); }
  };
  const saveNote = async () => {
    if (!edit) return; setBusy(true);
    try { await put(wh(`/bins/${edit.id}`), { note: edit.note ?? "" }); toast.ok("Saved"); setEdit(null); reload(); }
    catch (e) { toast.err(friendlyError(e)); } finally { setBusy(false); }
  };

  return (
    <>
      <PageHeader crumb="Setup" title="Shelves & Lines" sub="Exact places inside a location. Stock is put away to a shelf and line, and one can only be deleted while it is empty."
        actions={can && <Button onClick={() => setAdd({ locationId: data?.locations[0]?.id ?? "", shelf: "", lines: "5", note: "" })}><Plus className="h-4 w-4" />Add shelf</Button>} />
      <Card>
        <div className="flex flex-wrap items-center gap-2 border-b border-gray-100 p-3">
          <div className="relative min-w-52 flex-1"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" /><Input className="pl-9" placeholder="Search shelf, line or note" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <Select className="!w-auto" value={loc} onChange={(e) => setLoc(e.target.value)}><option value="">All locations</option>{data?.locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</Select>
          <label className="flex items-center gap-2 text-sm text-gray-600"><input type="checkbox" className="h-4 w-4 accent-brand-600" checked={onlyEmpty} onChange={(e) => setOnlyEmpty(e.target.checked)} />Empty only</label>
        </div>
        {loading && !data ? <Spinner /> : error ? <div className="p-4"><ErrorBox text={error} retry={reload} /></div> : (
          <Table head={["Location", "Shelf", "Line", "Holds", "Note", ""]} empty={!rows.length}>
            {rows.map((b) => (
              <tr key={b.id}>
                <Td>{b.locationName}</Td><Td className="font-semibold">{b.shelf}</Td><Td>{b.line}</Td>
                <Td>{b.pieces ? <Link className="font-medium text-brand-700 hover:underline" href={`/stock/?binId=${b.id}`}>{b.pieces.toLocaleString()} pcs · {b.products} product{b.products === 1 ? "" : "s"}</Link> : <Badge>Empty</Badge>}</Td>
                <Td className="text-ink-variant">{b.note || "—"}</Td>
                <Td className="whitespace-nowrap text-right">
                  {can && <>
                    <button aria-label="Edit note" className="rounded p-1.5 hover:bg-gray-100" onClick={() => setEdit({ ...b })}><Pencil className="h-4 w-4" /></button>
                    {canDelete && (b.pieces > 0 ? <button disabled title="Move the stock away first" aria-label="Cannot delete: stock is stored here" className="rounded p-1.5 text-error opacity-30"><Trash2 className="h-4 w-4" /></button> : <DeleteRecord kind="bin" id={b.id} label={`${b.code} in ${b.locationName}`} noun="Shelf / line" onDone={reload} />)}
                  </>}
                </Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      <Modal open={!!add} onClose={() => setAdd(null)} title="Add a shelf with its lines" footer={<><Button variant="ghost" onClick={() => setAdd(null)}>Cancel</Button><Button loading={busy} onClick={create}>Create</Button></>}>
        {add && <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2"><Field label="Location"><Select value={add.locationId} onChange={(e) => setAdd({ ...add, locationId: e.target.value })}>{data?.locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</Select></Field></div>
          <Field label="Shelf" hint="A name or letter, e.g. A"><Input value={add.shelf} onChange={(e) => setAdd({ ...add, shelf: e.target.value })} /></Field>
          <Field label="Number of lines" hint="Creates A-1 … A-n"><Input type="number" min={1} max={60} value={add.lines} onChange={(e) => setAdd({ ...add, lines: e.target.value })} /></Field>
          <div className="sm:col-span-2"><Field label="Note (optional)"><Input value={add.note} onChange={(e) => setAdd({ ...add, note: e.target.value })} /></Field></div>
        </div>}
      </Modal>
      <Modal open={!!edit} onClose={() => setEdit(null)} title={`Note for ${edit?.code ?? ""}`} footer={<><Button variant="ghost" onClick={() => setEdit(null)}>Cancel</Button><Button loading={busy} onClick={saveNote}>Save</Button></>}>
        {edit && <Field label="Note"><Input value={edit.note ?? ""} onChange={(e) => setEdit({ ...edit, note: e.target.value })} /></Field>}
      </Modal>
    </>
  );
}
