import type {
  AdAuthenticity,
  AdCondition,
  SetMatchMethod,
} from "../generated/prisma/client.js";
import { prisma } from "../db/prisma.js";

export const MIN_COMPS_FOR_CONFIDENCE = 3;
export const DEFAULT_ACTIVE_DAYS = 7;

export type LiveMarketConfidence = "ok" | "low";
export type LiveMarketSort = "price_asc" | "deal_desc";

export type LiveMarketOptions = {
  /** Listings with lastSeenAt on or after this time count as active. */
  activeSince?: Date;
  /** Exclude REPLICA ads from comps and listings. */
  excludeReplica?: boolean;
  /** Median / min / deal % use only ads linked to exactly one set. */
  singleSetOnlyForMedian?: boolean;
  sort?: LiveMarketSort;
};

export type LiveMarketListing = {
  adId: string;
  price: number | null;
  pctBelowMedian: number | null;
  title: string;
  url: string;
  condition: AdCondition;
  authenticity: AdAuthenticity;
  matchMethod: SetMatchMethod;
  lastSeenAt: Date;
  setLinkCount: number;
  isBundle: boolean;
};

export type LiveMarketSnapshot = {
  set: {
    legoSetId: string;
    setNumber: string;
    nameEn: string | null;
    imageUrl: string | null;
  };
  filters: {
    activeSince: Date;
    activeDays: number;
    excludeReplica: boolean;
    singleSetOnlyForMedian: boolean;
  };
  summary: {
    listingCount: number;
    pricedListingCount: number;
    pricedCompsForMedian: number;
    median: number | null;
    min: number | null;
    confidence: LiveMarketConfidence;
  };
  sort: LiveMarketSort;
  listings: LiveMarketListing[];
};

export function medianOfSorted(sortedAsc: number[]): number | null {
  if (sortedAsc.length === 0) return null;

  const mid = Math.floor(sortedAsc.length / 2);

  if (sortedAsc.length % 2 === 1) {
    return sortedAsc[mid]!;
  }

  return Math.round((sortedAsc[mid - 1]! + sortedAsc[mid]!) / 2);
}

export function pctBelowMedian(price: number, median: number): number {
  return Math.round(((median - price) / median) * 100);
}

function activeSinceFromOptions(options: LiveMarketOptions): Date {
  if (options.activeSince) {
    return options.activeSince;
  }

  const days = DEFAULT_ACTIVE_DAYS;
  const since = new Date();
  since.setDate(since.getDate() - days);
  return since;
}

function activeDaysBetween(since: Date, now = new Date()): number {
  const ms = now.getTime() - since.getTime();
  return Math.max(1, Math.round(ms / (24 * 60 * 60 * 1000)));
}

function pricesForMedian(
  listings: LiveMarketListing[],
  singleSetOnlyForMedian: boolean
): number[] {
  const prices: number[] = [];

  for (const row of listings) {
    if (row.price == null) continue;
    if (singleSetOnlyForMedian && row.isBundle) continue;
    prices.push(row.price);
  }

  prices.sort((a, b) => a - b);
  return prices;
}

function sortListings(
  listings: LiveMarketListing[],
  sort: LiveMarketSort,
  confidence: LiveMarketConfidence,
  median: number | null
): LiveMarketListing[] {
  const rows = listings.map((row) => ({ ...row }));

  if (sort === "deal_desc" && confidence === "ok" && median != null) {
    rows.sort((a, b) => {
      const aPct = a.pctBelowMedian ?? -Infinity;
      const bPct = b.pctBelowMedian ?? -Infinity;
      if (bPct !== aPct) return bPct - aPct;
      return (a.price ?? Infinity) - (b.price ?? Infinity);
    });
    return rows;
  }

  rows.sort((a, b) => {
    const ap = a.price ?? Infinity;
    const bp = b.price ?? Infinity;
    if (ap !== bp) return ap - bp;
    return a.title.localeCompare(b.title);
  });

  return rows;
}

export async function getLiveMarket(
  setNumber: string,
  options: LiveMarketOptions = {}
): Promise<LiveMarketSnapshot> {
  const excludeReplica = options.excludeReplica ?? true;
  const singleSetOnlyForMedian = options.singleSetOnlyForMedian ?? true;
  const sort = options.sort ?? "price_asc";
  const activeSince = activeSinceFromOptions(options);
  const activeDays = activeDaysBetween(activeSince);

  const legoSet = await prisma.legoSet.findUnique({
    where: { setNumber },
    select: {
      id: true,
      setNumber: true,
      nameEn: true,
      imageUrl: true,
    },
  });

  if (!legoSet) {
    throw new Error(
      `Set ${setNumber} is not in the catalog. Run npm run import:rebrickable.`
    );
  }

  const authenticityFilter: AdAuthenticity[] | undefined = excludeReplica
    ? ["ORIGINAL", "UNKNOWN"]
    : undefined;

  const links = await prisma.adSet.findMany({
    where: {
      legoSetId: legoSet.id,
      ad: {
        lastSeenAt: { gte: activeSince },
        ...(authenticityFilter
          ? { authenticity: { in: authenticityFilter } }
          : {}),
      },
    },
    select: {
      matchMethod: true,
      ad: {
        select: {
          id: true,
          title: true,
          url: true,
          price: true,
          condition: true,
          authenticity: true,
          lastSeenAt: true,
          _count: { select: { adSets: true } },
        },
      },
    },
  });

  const listings: LiveMarketListing[] = links.map((link) => {
    const setLinkCount = link.ad._count.adSets;
    const isBundle = setLinkCount > 1;

    return {
      adId: link.ad.id,
      price: link.ad.price,
      pctBelowMedian: null,
      title: link.ad.title,
      url: link.ad.url,
      condition: link.ad.condition,
      authenticity: link.ad.authenticity,
      matchMethod: link.matchMethod,
      lastSeenAt: link.ad.lastSeenAt,
      setLinkCount,
      isBundle,
    };
  });

  const medianPrices = pricesForMedian(listings, singleSetOnlyForMedian);
  const median = medianOfSorted(medianPrices);
  const min = medianPrices.length > 0 ? medianPrices[0]! : null;
  const pricedCompsForMedian = medianPrices.length;
  const confidence: LiveMarketConfidence =
    pricedCompsForMedian >= MIN_COMPS_FOR_CONFIDENCE ? "ok" : "low";

  const pricedListingCount = listings.filter((row) => row.price != null).length;

  for (const row of listings) {
    if (
      row.price != null &&
      median != null &&
      confidence === "ok" &&
      (!singleSetOnlyForMedian || !row.isBundle)
    ) {
      row.pctBelowMedian = pctBelowMedian(row.price, median);
    }
  }

  return {
    set: {
      legoSetId: legoSet.id,
      setNumber: legoSet.setNumber,
      nameEn: legoSet.nameEn,
      imageUrl: legoSet.imageUrl,
    },
    filters: {
      activeSince,
      activeDays,
      excludeReplica,
      singleSetOnlyForMedian,
    },
    summary: {
      listingCount: listings.length,
      pricedListingCount,
      pricedCompsForMedian,
      median,
      min,
      confidence,
    },
    sort,
    listings: sortListings(listings, sort, confidence, median),
  };
}