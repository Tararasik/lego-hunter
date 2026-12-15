import type {
  AdAuthenticity,
  AdCondition,
  AdListingKind,
  SetMatchMethod,
} from "../generated/prisma/client.js";
import {
  COMP_ELIGIBLE_LISTING_KINDS,
  isCompEligibleListingKind,
} from "../classifiers/comp-eligibility.js";
import { prisma } from "../db/prisma.js";

export const MIN_COMPS_FOR_CONFIDENCE = 3;
export const DEFAULT_ACTIVE_DAYS = 7;
/** Within the active window, listings not seen this recently sort last (full-sync signal). */
export const LISTING_STALE_AFTER_DAYS = 3;

export const ALL_AUTHENTICITY: readonly AdAuthenticity[] = [
  "ORIGINAL",
  "REPLICA",
  "UNKNOWN",
];

export const ALL_CONDITIONS: readonly AdCondition[] = ["NEW", "USED", "UNKNOWN"];

export const ALL_LISTING_KINDS: readonly AdListingKind[] = [
  "UNKNOWN",
  "FULL_KIT",
  "ACCESSORY",
  "BOX_ONLY",
  "INSTRUCTIONS_ONLY",
  "PART",
  "PARTS_BY_WEIGHT",
  "LOT",
];

/** Default hunter pool: exclude explicit replicas. */
export const DEFAULT_AUTHENTICITY_FILTER: readonly AdAuthenticity[] = [
  "ORIGINAL",
  "UNKNOWN",
];

export type LiveMarketConfidence = "ok" | "low";
export type LiveMarketSort = "price_asc" | "deal_desc";

export type LiveMarketOptions = {
  /** Listings with lastSeenAt on or after this time count as active. */
  activeSince?: Date;
  /** When set, only these authenticity values (see resolveMarketAuthenticity). */
  authenticity?: readonly AdAuthenticity[];
  /** When set, only these condition values (omit = all conditions). */
  condition?: readonly AdCondition[];
  /** Rows in the table; median still uses comp-eligible kinds only. */
  listingKind?: readonly AdListingKind[];
  /**
   * @deprecated Use `authenticity`. When true and authenticity unset: ORIGINAL + UNKNOWN.
   */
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
  listingKind: AdListingKind;
  matchMethod: SetMatchMethod;
  lastSeenAt: Date;
  setLinkCount: number;
  isBundle: boolean;
  /** Not seen on OLX in the latest full-sync window (still inside active days filter). */
  isStale: boolean;
  /** Last recorded drop vs previous price observation (ingest), if any. */
  priceDropUah: number | null;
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
    authenticity: AdAuthenticity[];
    condition: AdCondition[];
    listingKind: AdListingKind[];
    singleSetOnlyForMedian: boolean;
  };
  summary: {
    listingCount: number;
    pricedListingCount: number;
    pricedCompsForMedian: number;
    median: number | null;
    min: number | null;
    confidence: LiveMarketConfidence;
    /** All matched ads in the active window (any authenticity). */
    totalActiveLinks: number;
    /** REPLICA-tagged ads in the active window. */
    replicaActiveLinks: number;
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

export function activeDaysBetween(since: Date, now = new Date()): number {
  const ms = now.getTime() - since.getTime();
  return Math.max(1, Math.round(ms / (24 * 60 * 60 * 1000)));
}

export function resolveMarketAuthenticity(
  options: LiveMarketOptions
): AdAuthenticity[] | undefined {
  if (options.authenticity != null) {
    return options.authenticity.length > 0
      ? [...options.authenticity]
      : undefined;
  }

  if (options.excludeReplica === false) {
    return undefined;
  }

  return [...DEFAULT_AUTHENTICITY_FILTER];
}

export function resolveMarketCondition(
  options: LiveMarketOptions
): AdCondition[] | undefined {
  if (options.condition == null || options.condition.length === 0) {
    return undefined;
  }

  if (options.condition.length >= ALL_CONDITIONS.length) {
    return undefined;
  }

  return [...options.condition];
}

function filtersForSnapshot(
  authenticityPrisma: AdAuthenticity[] | undefined,
  conditionPrisma: AdCondition[] | undefined,
  listingKindFilter: readonly AdListingKind[]
): {
  authenticity: AdAuthenticity[];
  condition: AdCondition[];
  listingKind: AdListingKind[];
} {
  return {
    authenticity: authenticityPrisma ? [...authenticityPrisma] : [...ALL_AUTHENTICITY],
    condition: conditionPrisma ? [...conditionPrisma] : [...ALL_CONDITIONS],
    listingKind: [...listingKindFilter],
  };
}

function resolveMarketListingKind(
  options: LiveMarketOptions
): readonly AdListingKind[] {
  const picked = options.listingKind;
  if (picked == null || picked.length === 0) {
    return COMP_ELIGIBLE_LISTING_KINDS;
  }
  if (picked.length >= ALL_LISTING_KINDS.length) {
    return ALL_LISTING_KINDS;
  }
  return picked;
}

function pricesForMedian(
  listings: LiveMarketListing[],
  singleSetOnlyForMedian: boolean
): number[] {
  const prices: number[] = [];

  for (const row of listings) {
    if (row.price == null) continue;
    if (singleSetOnlyForMedian && row.isBundle) continue;
    if (!isCompEligibleListingKind(row.listingKind)) continue;
    prices.push(row.price);
  }

  prices.sort((a, b) => a - b);
  return prices;
}

export function listingStaleCutoff(now = new Date()): Date {
  const cutoff = new Date(now);
  cutoff.setDate(cutoff.getDate() - LISTING_STALE_AFTER_DAYS);
  return cutoff;
}

function staleSortKey(row: LiveMarketListing): number {
  return row.isStale ? 1 : 0;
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
      const staleDiff = staleSortKey(a) - staleSortKey(b);
      if (staleDiff !== 0) return staleDiff;

      const aPct = a.pctBelowMedian ?? -Infinity;
      const bPct = b.pctBelowMedian ?? -Infinity;
      if (bPct !== aPct) return bPct - aPct;
      return (a.price ?? Infinity) - (b.price ?? Infinity);
    });
    return rows;
  }

  rows.sort((a, b) => {
    const staleDiff = staleSortKey(a) - staleSortKey(b);
    if (staleDiff !== 0) return staleDiff;

    const ap = a.price ?? Infinity;
    const bp = b.price ?? Infinity;
    if (ap !== bp) return ap - bp;
    return a.title.localeCompare(b.title);
  });

  return rows;
}

async function loadRecentPriceDrops(
  listings: Pick<LiveMarketListing, "adId" | "price">[]
): Promise<Map<string, number>> {
  const adIds = listings.map((row) => row.adId);
  if (adIds.length === 0) {
    return new Map();
  }

  const changes = await prisma.adPriceChange.findMany({
    where: { adId: { in: adIds } },
    orderBy: { observedAt: "desc" },
    select: { adId: true, price: true },
  });

  const lastTwoPricesByAd = new Map<string, number[]>();

  for (const change of changes) {
    if (change.price == null) continue;

    const prices = lastTwoPricesByAd.get(change.adId);
    if (!prices) {
      lastTwoPricesByAd.set(change.adId, [change.price]);
      continue;
    }

    if (prices.length < 2) {
      prices.push(change.price);
    }
  }

  const drops = new Map<string, number>();

  for (const row of listings) {
    if (row.price == null) continue;

    const prices = lastTwoPricesByAd.get(row.adId);
    if (!prices || prices.length < 2) continue;

    const [latest, previous] = prices;
    if (latest === row.price && previous > latest) {
      drops.set(row.adId, previous - latest);
    }
  }

  return drops;
}

export async function getLiveMarket(
  setNumber: string,
  options: LiveMarketOptions = {}
): Promise<LiveMarketSnapshot> {
  const singleSetOnlyForMedian = options.singleSetOnlyForMedian ?? true;
  const sort = options.sort ?? "price_asc";
  const activeSince = activeSinceFromOptions(options);
  const activeDays = activeDaysBetween(activeSince);
  const authenticityPrisma = resolveMarketAuthenticity(options);
  const conditionPrisma = resolveMarketCondition(options);
  const listingKindFilter = resolveMarketListingKind(options);
  const listingKindSet = new Set(listingKindFilter);
  const filterSnapshot = filtersForSnapshot(
    authenticityPrisma,
    conditionPrisma,
    listingKindFilter
  );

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

  const activeAdWhere = { lastSeenAt: { gte: activeSince } };

  const [links, totalActiveLinks, replicaActiveLinks] = await Promise.all([
    prisma.adSet.findMany({
      where: {
        legoSetId: legoSet.id,
        ad: {
          ...activeAdWhere,
          ...(authenticityPrisma
            ? { authenticity: { in: [...authenticityPrisma] } }
            : {}),
          ...(conditionPrisma
            ? { condition: { in: [...conditionPrisma] } }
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
            listingKind: true,
            lastSeenAt: true,
            _count: { select: { adSets: true } },
          },
        },
      },
    }),
    prisma.adSet.count({
      where: { legoSetId: legoSet.id, ad: activeAdWhere },
    }),
    prisma.adSet.count({
      where: {
        legoSetId: legoSet.id,
        ad: { ...activeAdWhere, authenticity: "REPLICA" },
      },
    }),
  ]);

  const now = new Date();
  const staleBefore = listingStaleCutoff(now);

  const listingsBase = links.map((link) => {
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
      listingKind: link.ad.listingKind,
      matchMethod: link.matchMethod,
      lastSeenAt: link.ad.lastSeenAt,
      setLinkCount,
      isBundle,
      isStale: link.ad.lastSeenAt < staleBefore,
      priceDropUah: null as number | null,
    };
  });

  const dropByAdId = await loadRecentPriceDrops(listingsBase);

  const listings: LiveMarketListing[] = listingsBase.map((row) => ({
    ...row,
    priceDropUah: dropByAdId.get(row.adId) ?? null,
  }));

  const medianPrices = pricesForMedian(listings, singleSetOnlyForMedian);
  const median = medianOfSorted(medianPrices);
  const min = medianPrices.length > 0 ? medianPrices[0]! : null;
  const pricedCompsForMedian = medianPrices.length;
  const confidence: LiveMarketConfidence =
    pricedCompsForMedian >= MIN_COMPS_FOR_CONFIDENCE ? "ok" : "low";

  for (const row of listings) {
    if (
      row.price != null &&
      median != null &&
      confidence === "ok" &&
      (!singleSetOnlyForMedian || !row.isBundle) &&
      isCompEligibleListingKind(row.listingKind)
    ) {
      row.pctBelowMedian = pctBelowMedian(row.price, median);
    }
  }

  const visibleListings = listings.filter((row) =>
    listingKindSet.has(row.listingKind)
  );
  const pricedListingCount = visibleListings.filter(
    (row) => row.price != null
  ).length;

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
      authenticity: filterSnapshot.authenticity,
      condition: filterSnapshot.condition,
      listingKind: filterSnapshot.listingKind,
      singleSetOnlyForMedian,
    },
    summary: {
      listingCount: visibleListings.length,
      pricedListingCount,
      pricedCompsForMedian,
      median,
      min,
      confidence,
      totalActiveLinks,
      replicaActiveLinks,
    },
    sort,
    listings: sortListings(visibleListings, sort, confidence, median),
  };
}