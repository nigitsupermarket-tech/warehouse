"use client";
import { useMemo } from "react";
import { get, wh } from "@/lib/api";
import { useLoad } from "@/lib/useLoad";
import { Rate } from "@/lib/types";
import { symbolFor } from "@/lib/currencies";

/** currency code → sign, using the sign saved in Exchange Rates and falling back to the common-currency list. */
export function useSymbols() {
  const rates = useLoad(() => get<Rate[]>(wh("/rates"), undefined, { ttl: 120_000 }));
  const saved = useMemo(() => {
    const m = new Map<string, string>();
    for (const r of rates.data ?? []) if (r.symbol && !m.has(r.currency)) m.set(r.currency, r.symbol);
    return m;
  }, [rates.data]);
  return (code: string) => (code === "NGN" ? "₦" : symbolFor(code, saved.get(code)));
}
