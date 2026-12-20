/**
 * Allowed filter values and page defaults for browse + LEGO set market (URL + API).
 * String enums only — safe for web imports without Prisma.
 */

export const AUTHENTICITY_VALUES = ["ORIGINAL", "REPLICA", "UNKNOWN"] as const;
export const CONDITION_VALUES = ["NEW", "USED", "UNKNOWN"] as const;
export const LISTING_KIND_VALUES = [
  "FULL_KIT",
  "ACCESSORY",
  "BOX_ONLY",
  "INSTRUCTIONS_ONLY",
  "PART",
  "PARTS_BY_WEIGHT",
  "LOT",
] as const;
export const SET_MATCH_METHOD_VALUES = [
  "SET_NUMBER",
  "ALIAS",
  "NAME",
] as const;
export const BROWSE_SORT_VALUES = [
  "seen_desc",
  "price_asc",
  "price_desc",
  "title_asc",
] as const;

export type AuthenticityValue = (typeof AUTHENTICITY_VALUES)[number];
export type ConditionValue = (typeof CONDITION_VALUES)[number];
export type ListingKindValue = (typeof LISTING_KIND_VALUES)[number];
export type SetMatchMethodValue = (typeof SET_MATCH_METHOD_VALUES)[number];
export type BrowseSortValue = (typeof BROWSE_SORT_VALUES)[number];

/** OLX ads in per–LEGO-set median / best-value pool (excludes REPLICA). */
export const LEGO_SET_MEDIAN_POOL_AUTHENTICITY = [
  "ORIGINAL",
  "UNKNOWN",
] as const;

/** Kinds that count toward median / comps (subset of LISTING_KIND_VALUES). */
export const COMP_ELIGIBLE_LISTING_KIND_VALUES = ["FULL_KIT"] as const;

export const BROWSE_DEFAULT_AUTHENTICITY: AuthenticityValue[] = [
  ...AUTHENTICITY_VALUES,
];
export const BROWSE_DEFAULT_CONDITION: ConditionValue[] = [...CONDITION_VALUES];
export const BROWSE_DEFAULT_LISTING_KIND: ListingKindValue[] = [
  ...LISTING_KIND_VALUES,
];
export const BROWSE_DEFAULT_MATCH_METHOD: SetMatchMethodValue[] = [
  ...SET_MATCH_METHOD_VALUES,
];

export const LEGO_SET_MARKET_DEFAULT_AUTHENTICITY: AuthenticityValue[] = [
  ...LEGO_SET_MEDIAN_POOL_AUTHENTICITY,
];
export const LEGO_SET_MARKET_DEFAULT_CONDITION: ConditionValue[] = [
  ...CONDITION_VALUES,
];
export const LEGO_SET_MARKET_DEFAULT_LISTING_KIND: ListingKindValue[] = [
  ...COMP_ELIGIBLE_LISTING_KIND_VALUES,
];