"use client";
import { ReactNode } from "react";
import { groupLines, DocLine } from "@/lib/docGroups";
import { qty } from "@/lib/format";
import { cx } from "@/components/ui";

export interface DocColumn { head: string; right?: boolean; cell: (l: any) => ReactNode; total?: (rows: any[]) => ReactNode }

/** Printable line table. ITEM = one flat list; GROUP = a block per unit type with a subtotal. */
export function DocLines({ lines, mode, columns }: { lines: DocLine[]; mode: "ITEM" | "GROUP"; columns: DocColumn[] }) {
  const groups = groupLines(lines, mode);
  return (
    <table className="w-full border-collapse text-sm">
      <thead><tr className="border-y-2 border-ink text-left">{columns.map((c, i) => <th key={i} className={cx("px-2 py-2 text-xs font-bold uppercase tracking-wide", c.right && "text-right")}>{c.head}</th>)}</tr></thead>
      {groups.map((g, gi) => (
        <tbody key={gi} className="[&>tr]:border-b [&>tr]:border-line/60">
          {g.title && <tr className="bg-surface-low"><td colSpan={columns.length} className="px-2 py-1.5 text-xs font-bold uppercase tracking-wide">{g.title} <span className="font-normal normal-case text-outline">· {qty(g.unitQty)} {g.title.toLowerCase()} · {qty(g.pieces)} pieces</span></td></tr>}
          {g.rows.map((l, ri) => <tr key={ri}>{columns.map((c, ci) => <td key={ci} className={cx("px-2 py-2 align-top", c.right && "text-right num")}>{c.cell(l)}</td>)}</tr>)}
          {g.title && columns.some((c) => c.total) && (
            <tr className="font-semibold"><td className="px-2 py-1.5 text-right text-xs uppercase text-outline" colSpan={1}>Subtotal</td>{columns.slice(1).map((c, ci) => <td key={ci} className={cx("px-2 py-1.5", c.right && "text-right num")}>{c.total ? c.total(g.rows) : null}</td>)}</tr>
          )}
        </tbody>
      ))}
    </table>
  );
}

export function DocHeader({ title, number, status, meta }: { title: string; number: string; status?: ReactNode; meta: [string, ReactNode][] }) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-6">
      <div>
        <p className="text-2xl font-extrabold tracking-tight text-primary">NigitTriple</p>
        <p className="text-xs text-outline">Calstins Ltd · Abuja, Nigeria</p>
      </div>
      <div className="text-right">
        <p className="label">{title}</p><p className="text-2xl font-bold num">{number}</p>{status && <div className="mt-1 no-print">{status}</div>}
      </div>
      <dl className="grid w-full grid-cols-2 gap-x-8 gap-y-2 text-sm sm:grid-cols-4">
        {meta.map(([k, v]) => <div key={k}><dt className="label">{k}</dt><dd className="font-medium">{v}</dd></div>)}
      </dl>
    </div>
  );
}
