export function formatUah(amount: number | null): string {
  if (amount == null) return "—";
  return `${amount.toLocaleString("uk-UA")} ₴`;
}

export function formatPctBelow(pct: number | null): string {
  if (pct == null) return "—";
  if (pct > 0) return `↓${pct}%`;
  if (pct < 0) return `↑${Math.abs(pct)}%`;
  return "median";
}

/** Positive = cheaper than median (% of median). */
export function pctVsMedian(price: number, median: number): number {
  return Math.round(((median - price) / median) * 100);
}

/** vs median in %: − = cheaper, + = more expensive (relative to median). */
export function formatVsMedianPercent(
  price: number | null,
  median: number | null
): string {
  if (price == null || median == null || median === 0) return "—";
  const pct = pctVsMedian(price, median);
  if (pct > 0) return `−${pct}%`;
  if (pct < 0) return `+${Math.abs(pct)}%`;
  return "0%";
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("uk-UA");
}

/** Recent ingest price cut vs prior observation. */
export function formatPriceDrop(amount: number | null): string {
  if (amount == null || amount <= 0) return "";
  return `−${amount.toLocaleString("uk-UA")} ₴`;
}