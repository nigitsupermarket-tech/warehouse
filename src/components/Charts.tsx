"use client";
// Small dependency-free SVG charts. One axis per chart, thin marks, quiet grid, hover tooltips,
// and a legend whenever there is more than one series. Colours are the validated categorical
// slots 1 and 2 (blue, orange); text always uses text colours, never the series colour.
import { useState } from "react";

export const SERIES = ["#257de0", "#f47230", "#00b894", "#f2a600"];
const GRID = "#e5e7eb", INK = "#374151", SOFT = "#6b7280";

const nice = (max: number) => { if (max <= 0) return 1; const p = Math.pow(10, Math.floor(Math.log10(max))); const n = max / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p; };
export const short = (n: number) => (Math.abs(n) >= 1e9 ? `${+(n / 1e9).toFixed(1)}B` : Math.abs(n) >= 1e6 ? `${+(n / 1e6).toFixed(1)}M` : Math.abs(n) >= 1e3 ? `${+(n / 1e3).toFixed(1)}k` : String(Math.round(n * 10) / 10));

function Legend({ items }: { items: { name: string; color: string }[] }) {
  if (items.length < 2) return null;
  return <div className="mb-2 flex flex-wrap gap-4 text-xs" style={{ color: INK }}>{items.map((i) => <span key={i.name} className="inline-flex items-center gap-1.5"><span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: i.color }} />{i.name}</span>)}</div>;
}

/** Lines over time with a hover crosshair. `x` labels are shown sparsely. */
export function LineChart({ x, series, fmt = short, height = 220 }: { x: string[]; series: { name: string; values: number[] }[]; fmt?: (n: number) => string; height?: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 640, H = height, L = 44, R = 12, T = 10, B = 24;
  const max = nice(Math.max(1, ...series.flatMap((s) => s.values)));
  const px = (i: number) => L + (x.length <= 1 ? 0 : (i / (x.length - 1)) * (W - L - R));
  const py = (v: number) => T + (1 - v / max) * (H - T - B);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * max);
  const step = Math.max(1, Math.ceil(x.length / 6));
  return (
    <div>
      <Legend items={series.map((s, i) => ({ name: s.name, color: SERIES[i] }))} />
      <div className="relative">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={series.map((s) => s.name).join(" and ")}
          onMouseLeave={() => setHover(null)}
          onMouseMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); const i = Math.round(((e.clientX - r.left) / r.width * W - L) / ((W - L - R) / Math.max(1, x.length - 1))); setHover(Math.min(x.length - 1, Math.max(0, i))); }}>
          {ticks.map((t) => <g key={t}><line x1={L} x2={W - R} y1={py(t)} y2={py(t)} stroke={GRID} strokeWidth={1} /><text x={L - 6} y={py(t) + 3} textAnchor="end" fontSize="10" fill={SOFT}>{fmt(t)}</text></g>)}
          {x.map((l, i) => i % step === 0 && <text key={i} x={px(i)} y={H - 6} textAnchor="middle" fontSize="10" fill={SOFT}>{l}</text>)}
          {series.map((s, k) => <polyline key={s.name} fill="none" stroke={SERIES[k]} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" points={s.values.map((v, i) => `${px(i)},${py(v)}`).join(" ")} />)}
          {hover !== null && <>
            <line x1={px(hover)} x2={px(hover)} y1={T} y2={H - B} stroke={SOFT} strokeWidth={1} strokeDasharray="3 3" />
            {series.map((s, k) => <circle key={s.name} cx={px(hover)} cy={py(s.values[hover])} r={4} fill={SERIES[k]} stroke="#fff" strokeWidth={2} />)}
          </>}
        </svg>
        {hover !== null && (
          <div className="pointer-events-none absolute top-2 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs shadow" style={{ left: `${Math.min(70, Math.max(2, (px(hover) / W) * 100 + 2))}%` }}>
            <p className="font-semibold" style={{ color: INK }}>{x[hover]}</p>
            {series.map((s, k) => <p key={s.name} className="flex items-center gap-1.5" style={{ color: INK }}><span className="inline-block h-2 w-2 rounded-sm" style={{ background: SERIES[k] }} />{s.name}: <b className="num">{fmt(s.values[hover])}</b></p>)}
          </div>
        )}
      </div>
    </div>
  );
}

/** Horizontal bars: best for names. One colour (one series). */
export function BarList({ rows, fmt = short, color = SERIES[0], empty = "Nothing to show yet." }: { rows: { label: string; value: number; sub?: string }[]; fmt?: (n: number) => string; color?: string; empty?: string }) {
  if (!rows.length) return <p className="py-6 text-center text-sm text-gray-400">{empty}</p>;
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => (
        <li key={r.label} title={`${r.label}: ${fmt(r.value)}${r.sub ? ` · ${r.sub}` : ""}`}>
          <div className="flex items-baseline justify-between gap-3 text-sm"><span className="truncate" style={{ color: INK }}>{r.label}</span><span className="num shrink-0 font-semibold" style={{ color: INK }}>{fmt(r.value)}</span></div>
          <div className="mt-1 h-2 w-full rounded-full bg-gray-100"><div className="h-2 rounded-full" style={{ width: `${Math.max(2, (r.value / max) * 100)}%`, background: color }} /></div>
          {r.sub && <p className="mt-0.5 text-xs" style={{ color: SOFT }}>{r.sub}</p>}
        </li>
      ))}
    </ul>
  );
}

/** Vertical columns with value labels on top (few categories) and hover detail. */
export function Columns({ rows, fmt = short, color = SERIES[0], height = 180, colors }: { rows: { label: string; value: number; sub?: string }[]; fmt?: (n: number) => string; color?: string; height?: number; colors?: string[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 520, H = height, T = 18, B = 28, gap = 14;
  const max = Math.max(1, ...rows.map((r) => r.value));
  const bw = (W - gap * (rows.length + 1)) / Math.max(1, rows.length);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" onMouseLeave={() => setHover(null)}>
      <line x1={0} x2={W} y1={H - B} y2={H - B} stroke={GRID} />
      {rows.map((r, i) => {
        const h = (r.value / max) * (H - T - B); const x = gap + i * (bw + gap);
        return (
          <g key={r.label} onMouseEnter={() => setHover(i)}>
            <title>{`${r.label}: ${fmt(r.value)}${r.sub ? ` · ${r.sub}` : ""}`}</title>
            <rect x={x} y={H - B - Math.max(r.value > 0 ? 2 : 0, h)} width={bw} height={Math.max(r.value > 0 ? 2 : 0, h)} rx={4} fill={colors?.[i] ?? color} opacity={hover === null || hover === i ? 1 : 0.55} />
            <text x={x + bw / 2} y={H - B - h - 5} textAnchor="middle" fontSize="11" fontWeight="600" fill={INK}>{fmt(r.value)}</text>
            <text x={x + bw / 2} y={H - 10} textAnchor="middle" fontSize="10" fill={SOFT}>{r.label}</text>
          </g>
        );
      })}
    </svg>
  );
}
