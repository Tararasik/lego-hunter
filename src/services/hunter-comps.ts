import { Prisma } from "../generated/prisma/client.js";
import { COMP_ELIGIBLE_LISTING_KINDS } from "../classifiers/comp-eligibility.js";
import { prisma } from "../db/prisma.js";
import {
  DEFAULT_AUTHENTICITY_FILTER,
  MIN_COMPS_FOR_CONFIDENCE,
  type LiveMarketConfidence,
} from "./live-market.js";

export type SetHunterCompStats = {
  median: number | null;
  min: number | null;
  pricedCompsForMedian: number;
  confidence: LiveMarketConfidence;
};

/**
 * Per-set median for hunter pricing: ORIGINAL+UNKNOWN, comp-eligible kinds,
 * priced, active since. Matches `getBestValueKits` set_medians (PERCENTILE_CONT).
 * Ignores table authenticity/condition filters on the set page.
 */
export async function setHunterCompStats(
  legoSetId: string,
  activeSince: Date,
  singleSetOnlyForMedian: boolean
): Promise<SetHunterCompStats> {
  const kinds = [...COMP_ELIGIBLE_LISTING_KINDS];
  const auth = [...DEFAULT_AUTHENTICITY_FILTER];

  const compsWhere = singleSetOnlyForMedian
    ? Prisma.sql`set_link_count = 1`
    : Prisma.sql`TRUE`;

  const rows = await prisma.$queryRaw<
    Array<{ median: number | null; min: number | null; count: bigint }>
  >`
    WITH ad_links AS (
      SELECT
        a.price,
        COUNT(*) OVER (PARTITION BY a.id)::int AS set_link_count
      FROM "AdSet" s
      INNER JOIN "Ad" a ON a.id = s."adId"
      WHERE s."legoSetId" = ${legoSetId}
        AND a."lastSeenAt" >= ${activeSince}
        AND a.authenticity IN (${Prisma.join(auth)})
        AND a.price IS NOT NULL
        AND a."listingKind" IN (${Prisma.join(kinds)})
    ),
    comps AS (
      SELECT price
      FROM ad_links
      WHERE ${compsWhere}
    )
    SELECT
      ROUND(PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY price))::int AS median,
      MIN(price)::int AS min,
      COUNT(*)::bigint AS count
    FROM comps
  `;

  const row = rows[0];
  const pricedCompsForMedian = row?.count != null ? Number(row.count) : 0;
  const confidence: LiveMarketConfidence =
    pricedCompsForMedian >= MIN_COMPS_FOR_CONFIDENCE ? "ok" : "low";

  return {
    median: row?.median ?? null,
    min: row?.min ?? null,
    pricedCompsForMedian,
    confidence,
  };
}