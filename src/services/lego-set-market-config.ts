import type { AdAuthenticity } from "../generated/prisma/client.js";
import { LEGO_SET_MEDIAN_POOL_AUTHENTICITY as LEGO_SET_MEDIAN_POOL_AUTHENTICITY_VALUES } from "../filters/listing-filter-values.js";

/** Default “active listings” window on the LEGO set market page and best-value home block. */
export const LEGO_SET_MARKET_DEFAULT_ACTIVE_DAYS = 7;

/** Listings not seen on OLX since the last full sync sort last (within the active window). */
export const LEGO_SET_MARKET_STALE_AFTER_DAYS = 3;

/** Minimum priced comparables before median and deal-% are shown. */
export const LEGO_SET_MARKET_MIN_COMPS_FOR_MEDIAN = 3;

/**
 * OLX ads that count toward per–LEGO-set median and “% below median”.
 * Same pool on the set page summary and `getBestValueKits` (excludes REPLICA).
 */
export const LEGO_SET_MEDIAN_POOL_AUTHENTICITY: readonly AdAuthenticity[] = [
  ...LEGO_SET_MEDIAN_POOL_AUTHENTICITY_VALUES,
];

export type LegoSetMarketConfidence = "ok" | "low";
export type LegoSetMarketSort = "price_asc" | "deal_desc";