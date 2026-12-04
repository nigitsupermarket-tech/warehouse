"use client";
import { useEffect, useState, type ReactNode } from "react";
import { Button } from "./ui";

/** Page through a list that is already in memory. `resetKey` sends you back to page 1 when a filter changes. */
export function usePaged<T>(rows: T[], size = 25, resetKey: unknown = "") {
  const [page, setPage] = useState(1); const pages = Math.max(1, Math.ceil(rows.length / size));
  useEffect(() => { setPage(1); }, [resetKey]);
  const p = Math.min(page, pages);
  return { page: p, pages, size, total: rows.length, slice: rows.slice((p - 1) * size, p * size), setPage };
}

export function Pagination({ page, pages, total, size, onPage }: { page: number; pages: number; total: number; size: number; onPage: (n: number) => void }) {
  if (total <= size) return null;
  const from = (page - 1) * size + 1, to = Math.min(total, page * size);
  return (
    <nav className="no-print flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 px-4 py-3 text-sm text-gray-600" aria-label="Pages">
      <span>Showing <b>{from}–{to}</b> of <b>{total.toLocaleString()}</b></span>
      <span className="flex items-center gap-2">
        <Button size="sm" variant="ghost" disabled={page <= 1} onClick={() => onPage(1)} aria-label="First page">«</Button>
        <Button size="sm" variant="ghost" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</Button>
        Page {page} of {pages}
        <Button size="sm" variant="ghost" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</Button>
        <Button size="sm" variant="ghost" disabled={page >= pages} onClick={() => onPage(pages)} aria-label="Last page">»</Button>
      </span>
    </nav>
  );
}

/** `<Paged rows={rows}>{(slice) => …}</Paged>` pages any list without a hook at the call site. */
export function Paged<T>({ rows, size = 25, resetKey = "", children }: { rows: T[]; size?: number; resetKey?: unknown; children: (slice: T[]) => ReactNode }) {
  const pg = usePaged(rows, size, resetKey);
  return <>{children(pg.slice)}<Pagination page={pg.page} pages={pg.pages} total={pg.total} size={pg.size} onPage={pg.setPage} /></>;
}
