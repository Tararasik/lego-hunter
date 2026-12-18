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

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("uk-UA");
}

/** Recent ingest price cut vs prior observation. */
export function formatPriceDrop(amount: number | null): string {
  if (amount == null || amount <= 0) return "";
  return `−${amount.toLocaleString("uk-UA")} ₴`;
}