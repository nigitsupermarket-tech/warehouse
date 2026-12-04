"use client";
import { useState } from "react";
import { Trash2 } from "lucide-react";
import { post, wh } from "@/lib/api";
import { friendlyError } from "@/lib/errors";
import { outcome } from "@/lib/outcome";
import { toast } from "@/store/toast";
import { useAuth } from "@/store/auth";
import { Button, Field, Modal, Textarea } from "@/components/ui";

/** Whether this person may delete (or ask to delete) this kind of set-up record. */
export const useCanDelete = (kind?: string) => useAuth((s) => !!kind && !!s.me?.deletableKinds?.includes(kind));

/**
 * A trash button. Admins and managers delete straight away; for everyone else it sends a request
 * that an admin or manager approves. Either way the record is kept as a snapshot and can be restored
 * from Deleted Records.
 */
export default function DeleteRecord({ kind, id, label, noun, onDone }: { kind: string; id: string; label: string; noun: string; onDone: () => void }) {
  const me = useAuth((s) => s.me);
  const [open, setOpen] = useState(false); const [reason, setReason] = useState(""); const [busy, setBusy] = useState(false);
  const direct = me?.role === "ADMIN" || me?.role === "MANAGER";
  const go = async () => {
    setBusy(true);
    try {
      const o = outcome(await post(wh("/records/delete"), { kind, id, reason: reason.trim() || undefined }), `${label} deleted. It can be restored from Deleted Records.`, "Delete request sent");
      toast.ok(o.text); setOpen(false); setReason(""); onDone();
    } catch (e) { toast.err(friendlyError(e)); } finally { setBusy(false); }
  };
  return (
    <>
      <button aria-label={`Delete ${label}`} title="Delete" className="rounded p-1.5 text-error hover:bg-error-soft" onClick={() => setOpen(true)}><Trash2 className="h-4 w-4" /></button>
      <Modal open={open} onClose={() => setOpen(false)} title={`${direct ? "Delete" : "Request deletion of"} ${noun.toLowerCase()}`}
        footer={<><Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button><Button loading={busy} onClick={go}>{direct ? "Delete" : "Send request"}</Button></>}>
        <p className="mb-3 text-sm">{direct ? <>Delete <b>{label}</b>? A copy is kept so it can be restored.</> : <>Ask an admin or manager to delete <b>{label}</b>. Nothing is deleted until one of them approves.</>}</p>
        <Field label="Reason (optional)"><Textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
      </Modal>
    </>
  );
}
