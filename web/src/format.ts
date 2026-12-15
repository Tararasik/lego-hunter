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

/** Listing price minus set median: − = cheaper, + = more expensive. */
export function formatVsMedian(
  price: number | null,
  median: number | null
): string {
  if (price == null || median == null) return "—";
  const savings = median - price;
  if (savings > 0) return `−${savings.toLocaleString("uk-UA")} ₴`;
  if (savings < 0) {
    return `+${Math.abs(savings).toLocaleString("uk-UA")} ₴`;
  }
  return "at median";
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("uk-UA");
}

/** Home popular sets: hunter count first, full index in parentheses. */
export function formatPriceDrop(amount: number | null): string {
  if (amount == null || amount <= 0) return "";
  return `−${amount.toLocaleString("uk-UA")} ₴`;
}

export function formatPopularLinkCounts(set: {
  marketListingLinks: number;
  listingLinks: number;
  replicaListingLinks: number;
}): string {
  const { marketListingLinks, listingLinks, replicaListingLinks } = set;

  if (listingLinks <= marketListingLinks) {
    return `${marketListingLinks} links`;
  }

  if (replicaListingLinks > 0) {
    return `${marketListingLinks} links (${listingLinks} total · ${replicaListingLinks} replica)`;
  }

  return `${marketListingLinks} links (${listingLinks} total)`;
}