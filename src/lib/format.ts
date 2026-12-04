import { symbolFor } from "./currencies";
export const naira = (n: number | null | undefined, opts: { compact?: boolean } = {}) => {
  if (n == null || !Number.isFinite(n)) return "—";
  const whole = Math.abs(n - Math.round(n)) < 0.005;
  const s = Math.abs(n).toLocaleString("en-NG", { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 });
  return `${n < 0 ? "-" : ""}₦${s}`;
};
/** An amount in any currency, with its sign (€1,200.00, CFA 5,000.00). NGN uses the naira format. */
export const money = (n: number | null | undefined, currency: string, symbol?: string | null) => {
  if (n == null || !Number.isFinite(n)) return "—";
  if (currency === "NGN") return naira(n);
  const sign = symbolFor(currency, symbol);
  const num = n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return /^[^A-Za-z]{1,3}$/.test(sign) ? `${sign}${num}` : `${sign} ${num}`;
};
export const qty = (n: number | null | undefined) =>
  n == null || !Number.isFinite(n) ? "—" : n.toLocaleString("en-NG", { maximumFractionDigits: 3 });
export const pct = (n: number | null | undefined, d = 1) => (n == null || !Number.isFinite(n) ? "—" : `${n.toFixed(d)}%`);
export const fmtDate = (d: string | Date | null | undefined) =>
  d ? new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "—";
export const fmtDateTime = (d: string | Date | null | undefined) =>
  d ? new Date(d).toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—";

const DAY = 86400000;
export const daysLeft = (expiry: string | Date, now = new Date()) =>
  Math.ceil((new Date(expiry).getTime() - now.getTime()) / DAY);

export type ExpiryBand = "expired" | "critical" | "soon" | "moderate" | "fresh" | "none";
export const expiryBand = (days: number | null): ExpiryBand =>
  days == null ? "none" : days < 0 ? "expired" : days < 30 ? "critical" : days <= 90 ? "soon" : days <= 180 ? "moderate" : "fresh";

/** How much of the shelf life has passed (0–100), from receipt to expiry. */
export const elapsedPct = (expiry: string | Date, received: string | Date, now = new Date()) => {
  const e = new Date(expiry).getTime(), r = new Date(received).getTime();
  if (!(e > r)) return 100;
  return Math.min(100, Math.max(0, ((now.getTime() - r) / (e - r)) * 100));
};
