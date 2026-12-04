"use client";
import { useEffect, useRef, useState } from "react";
import { Paperclip, X, Loader2, ExternalLink } from "lucide-react";
import axios from "axios";
import { get, post, wh } from "@/lib/api";
import { friendlyError } from "@/lib/errors";
import { toast } from "@/store/toast";
import { cx } from "@/components/ui";

interface Att { id: string; fileName: string; size: number; confirmed: boolean }
const KB = (n: number) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

/** Direct-to-R2 upload: ask the API for a presigned URL, PUT the file there, confirm. */
export function Upload({ kind, label, value, onChange, required, disabled }:
  { kind: string; label: string; value: string[]; onChange: (ids: string[]) => void; required?: boolean; disabled?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [files, setFiles] = useState<Att[]>([]);
  const key = value.join(",");

  useEffect(() => {
    let alive = true;
    if (!value.length) { setFiles([]); return; }
    get<Att[]>(wh("/uploads"), { ids: key }).then((r) => alive && setFiles(r)).catch(() => {});
    return () => { alive = false; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  const pick = async (f: File | undefined) => {
    if (!f) return;
    setBusy(true);
    try {
      const p = await post<{ id: string; uploadUrl: string; headers: Record<string, string> }>(wh("/uploads/presign"), { kind, fileName: f.name, contentType: f.type || "application/octet-stream", size: f.size });
      await axios.put(p.uploadUrl, f, { headers: p.headers });
      await post(wh(`/uploads/${p.id}/confirm`));
      onChange([...value, p.id]);
    } catch (e) { toast.err(friendlyError(e)); }
    finally { setBusy(false); if (input.current) input.current.value = ""; }
  };
  const open = async (id: string) => { try { window.open((await get<{ url: string }>(wh(`/uploads/${id}/url`))).url, "_blank", "noopener"); } catch (e) { toast.err(friendlyError(e)); } };

  return (
    <div className="no-print">
      <div className="flex items-center justify-between">
        <span className="label">{label}{required && <span className="ml-1 text-error">*required</span>}</span>
        {!disabled && (
          <button type="button" onClick={() => input.current?.click()} disabled={busy} className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline disabled:opacity-50">
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Paperclip className="h-3.5 w-3.5" />} Attach file
          </button>
        )}
      </div>
      <input ref={input} type="file" hidden accept=".pdf,.png,.jpg,.jpeg,.webp,.heic,.csv,.xls,.xlsx" onChange={(e) => pick(e.target.files?.[0])} />
      <ul className={cx("mt-1 space-y-1", !value.length && "hidden")}>
        {value.map((id) => {
          const f = files.find((x) => x.id === id);
          return (
            <li key={id} className="flex items-center justify-between rounded-lg bg-surface-low px-3 py-1.5 text-xs">
              <button type="button" onClick={() => open(id)} className="flex min-w-0 items-center gap-1 text-left hover:text-primary"><ExternalLink className="h-3 w-3 shrink-0" /><span className="truncate">{f?.fileName ?? "Attachment"}</span>{f && <span className="text-outline">· {KB(f.size)}</span>}</button>
              {!disabled && <button type="button" aria-label="Remove" onClick={() => onChange(value.filter((v) => v !== id))}><X className="h-3.5 w-3.5 text-outline hover:text-error" /></button>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
