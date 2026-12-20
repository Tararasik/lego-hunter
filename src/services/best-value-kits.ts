import type {
  AdAuthenticity,
  AdCondition,
} from "../generated/prisma/client.js";
import { Prisma } from "../generated/prisma/client.js";
import { prisma } from "../db/prisma.js";
import { COMP_ELIGIBLE_LISTING_KINDS } from "../classifiers/comp-eligibility.js";
import {
  LEGO_SET_MARKET_DEFAULT_ACTIVE_DAYS,
  LEGO_SET_MARKET_MIN_COMPS_FOR_MEDIAN,
  LEGO_SET_MARKET_STALE_AFTER_DAYS,
  activeDaysBetween,
  listingStaleCutoff,
  pctBelowMedian,
} from "./lego-set-market.js";

export const BEST_VALUE_KITS_DEFAULT_PAGE_SIZE = 25;
export const BEST_VALUE_KITS_MAX_PAGE_SIZE = 100;
/** Listings must be at least this % below set median to appear on the home page. */
export const MIN_PCT_BELOW_MEDIAN_FOR_BEST_VALUE = 20;

export type BestValueKit = {
  setNumber: string;
  nameEn: string | null;
  imageUrl: string | null;
  adId: string;
  price: number;
  median: number;
  pctBelowMedian: number;
  title: string;
  url: string;
  authenticity: AdAuthenticity;
  condition: AdCondition;
};

export type BestValueKitsResult = {
  activeDays: number;
  minPctBelowMedian: number;
  kits: BestValueKit[];
  total: number;
  limit: number;
  offset: number;
};

type BestValueKitOptions = {
  activeSince?: Date;
  limit?: number;
  offset?: number;
  minPctBelowMedian?: number;
};

function activeSinceDefault(): Date {
  const since = new Date();
  since.setDate(since.getDate() - LEGO_SET_MARKET_DEFAULT_ACTIVE_DAYS);
  return since;
}

type RawBestValueRow = {
  setNumber: string;
  nameEn: string | null;
  imageUrl: string | null;
  adId: string;
  price: number;
  median: number;
  pctBelowMedian: number;
  title: string;
  url: string;
  authenticity: AdAuthenticity;
  condition: AdCondition;
  staleRank: number;
  total: number;
};

/**
 * Hunter-eligible single-set listings well below the per-set median.
 * Per–LEGO-set medians use the same comparable pool as `queryLegoSetMedianPool` in lego-set-median-pool.ts.
 */
export async function getBestValueKits(
  options: BestValueKitOptions = {}
): Promise<BestValueKitsResult> {
  const activeSince = options.activeSince ?? activeSinceDefault();
  const activeDays = activeDaysBetween(activeSince);
  const limit = options.limit ?? BEST_VALUE_KITS_DEFAULT_PAGE_SIZE;
  const offset = options.offset ?? 0;
  const minPctBelowMedian =
    options.minPctBelowMedian ?? MIN_PCT_BELOW_MEDIAN_FOR_BEST_VALUE;
  const staleBefore = listingStaleCutoff();

  const rows = await prisma.$queryRaw<RawBestValueRow[]>`
    WITH ad_links AS (
      SELECT
        s."legoSetId",
        a.id AS ad_id,
        a.price,
        a.title,
        a.url,
        a.authenticity,
        a.condition,
        a."lastSeenAt",
        COUNT(*) OVER (PARTITION BY a.id)::int AS set_link_count
      FROM "AdSet" s
      INNER JOIN "Ad" a ON a.id = s."adId"
      WHERE a."lastSeenAt" >= ${activeSince}
        AND a.authenticity IN ('ORIGINAL', 'UNKNOWN')
        AND a.price IS NOT NULL
        AND a."listingKind" IN (${Prisma.join([...COMP_ELIGIBLE_LISTING_KINDS])})
    ),
    single_set AS (
      SELECT * FROM ad_links WHERE set_link_count = 1
    ),
    set_medians AS (
      SELECT
        "legoSetId",
        ROUND(
          PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY price)
        )::int AS median
      FROM single_set
      GROUP BY "legoSetId"
      HAVING COUNT(*) >= ${LEGO_SET_MARKET_MIN_COMPS_FOR_MEDIAN}
    ),
    ranked_deals AS (
      SELECT
        ss.ad_id,
        ss."legoSetId",
        ss.price,
        ss.title,
        ss.url,
        ss.authenticity,
        ss.condition,
        sm.median,
        ROUND(((sm.median - ss.price)::numeric / sm.median) * 100)::int AS pct_below,
        CASE WHEN ss."lastSeenAt" < ${staleBefore} THEN 1 ELSE 0 END AS stale_rank
      FROM single_set ss
      INNER JOIN set_medians sm ON sm."legoSetId" = ss."legoSetId"
      WHERE ss.price < sm.median
    ),
    best_per_set AS (
      SELECT DISTINCT ON (rd."legoSetId")
        rd.ad_id,
        rd."legoSetId",
        rd.price,
        rd.title,
        rd.url,
        rd.authenticity,
        rd.condition,
        rd.median,
        rd.pct_below,
        rd.stale_rank
      FROM ranked_deals rd
      ORDER BY rd."legoSetId", rd.stale_rank, rd.pct_below DESC, rd.price ASC
    ),
    best_value_page AS (
      SELECT
        ls."setNumber",
        ls."nameEn",
        ls."imageUrl",
        b.ad_id AS ad_id,
        b.price,
        b.median,
        b.title,
        b.url,
        b.authenticity,
        b.condition,
        b.stale_rank,
        b.pct_below,
        COUNT(*) OVER ()::int AS total
      FROM best_per_set b
      INNER JOIN "LegoSet" ls ON ls.id = b."legoSetId"
      WHERE b.pct_below >= ${minPctBelowMedian}
      ORDER BY b.stale_rank, b.pct_below DESC, b.price ASC
      LIMIT ${limit}
      OFFSET ${offset}
    )
    SELECT
      "setNumber",
      "nameEn",
      "imageUrl",
      ad_id AS "adId",
      price,
      median,
      title,
      url,
      authenticity,
      condition,
      stale_rank AS "staleRank",
      pct_below AS "pctBelowMedian",
      total
    FROM best_value_page
  `;

  const total = rows[0]?.total ?? 0;

  const kits: BestValueKit[] = rows.map((row) => ({
    setNumber: row.setNumber,
    nameEn: row.nameEn,
    imageUrl: row.imageUrl,
    adId: row.adId,
    price: row.price,
    median: row.median,
    pctBelowMedian: pctBelowMedian(row.price, row.median),
    title: row.title,
    url: row.url,
    authenticity: row.authenticity,
    condition: row.condition,
  }));

  return { activeDays, minPctBelowMedian, kits, total, limit, offset };
}