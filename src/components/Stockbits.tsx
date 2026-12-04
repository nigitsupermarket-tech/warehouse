"use client";
import { useEffect, useState } from "react";
import { get, wh } from "@/lib/api";
import { Bin } from "@/lib/types";
import { useSettings } from "@/lib/useSettings";
import { Select } from "@/components/ui";

/** Shelf & line chooser for one location. Empty value = leave unplaced. */
export function BinSelect({ locationId, value, onChange, blank = "No shelf / line", onlyKnown }: { locationId?: string; value: string; onChange: (id: string) => void; blank?: string; onlyKnown?: boolean }) {
  const [bins, setBins] = useState<Bin[]>([]);
  useEffect(() => {
    if (!locationId) { setBins([]); return; }
    let alive = true;
    get<Bin[]>(wh(`/bins?locationId=${locationId}`)).then((b) => alive && setBins(b)).catch(() => {});
    return () => { alive = false; };
  }, [locationId]);
  return (
    <Select value={value} onChange={(e) => onChange(e.target.value)} disabled={!locationId}>
      {!onlyKnown && <option value="">{blank}</option>}
      {bins.map((b) => <option key={b.id} value={b.id}>{b.code}{b.pieces ? ` · holds ${b.pieces.toLocaleString()}` : " · empty"}{b.note ? ` · ${b.note}` : ""}</option>)}
    </Select>
  );
}

/** Shows its children only when an admin has switched Shelves & Lines on (Settings). */
export function ShelvingOnly({ children }: { children: React.ReactNode }) {
  const { shelving } = useSettings();
  return shelving ? <>{children}</> : null;
}
