/** Pure median / deal-% helpers (no DB). SQL uses ROUND(PERCENTILE_CONT(0.5)). */

export function medianOfSorted(sortedAsc: number[]): number | null {
  if (sortedAsc.length === 0) return null;

  const mid = Math.floor(sortedAsc.length / 2);

  if (sortedAsc.length % 2 === 1) {
    return sortedAsc[mid]!;
  }

  return Math.round((sortedAsc[mid - 1]! + sortedAsc[mid]!) / 2);
}

/** Positive = cheaper than median (% of median). */
export function pctBelowMedian(price: number, median: number): number {
  return Math.round(((median - price) / median) * 100);
}