// Printed PO / invoice lines can be shown item-by-item or grouped by unit type
// (all cartons together, all packs together…). Pure, so it's unit-tested.
export interface DocLine { name: string; unitName: string; unitQty: number; piecesPerUnit: number; pieces?: number; lineTotal?: number; [k: string]: any }
export interface DocGroup<T extends DocLine> { title: string | null; rows: T[]; unitQty: number; pieces: number; total: number }

export function groupLines<T extends DocLine>(lines: T[], mode: "ITEM" | "GROUP"): DocGroup<T>[] {
  if (!lines.length) return [];
  const piecesOf = (l: T) => l.pieces ?? l.unitQty * l.piecesPerUnit;
  const sum = (rows: T[]) => ({ unitQty: rows.reduce((s, r) => s + r.unitQty, 0), pieces: rows.reduce((s, r) => s + piecesOf(r), 0), total: rows.reduce((s, r) => s + (r.lineTotal ?? 0), 0) });
  if (mode === "ITEM") return [{ title: null, rows: lines, ...sum(lines) }];
  const order: string[] = [];
  const by = new Map<string, T[]>();
  for (const l of lines) {
    const k = l.unitName || "Pcs";
    if (!by.has(k)) { by.set(k, []); order.push(k); }
    by.get(k)!.push(l);
  }
  return order.map((k) => ({ title: k, rows: by.get(k)!, ...sum(by.get(k)!) }));
}
