import { listsEqual, parseCsvParam } from "./market-filters.js";

export const KIND_VALUES = [
  "FULL_KIT",
  "UNKNOWN",
  "ACCESSORY",
  "BOX_ONLY",
  "INSTRUCTIONS_ONLY",
  "PART",
  "PARTS_BY_WEIGHT",
  "LOT",
] as const;

export const MATCH_VALUES = ["SET_NUMBER", "ALIAS", "NAME"] as const;

export const SORT_VALUES = [
  "seen_desc",
  "price_asc",
  "price_desc",
  "title_asc",
] as const;

export type KindValue = (typeof KIND_VALUES)[number];
export type MatchValue = (typeof MATCH_VALUES)[number];
export type SortValue = (typeof SORT_VALUES)[number];

export const ALL_AUTH_SELECTED = ["ORIGINAL", "REPLICA", "UNKNOWN"] as const;
export const ALL_KIND_SELECTED: KindValue[] = [...KIND_VALUES];

/** Set market table: same pool as median / best-value comps. */
export const DEFAULT_KIND_SELECTED_MARKET: KindValue[] = [
  "FULL_KIT",
  "UNKNOWN",
];
export const ALL_MATCH_SELECTED: MatchValue[] = [...MATCH_VALUES];

export function kindFromSearchParams(params: URLSearchParams): KindValue[] {
  return parseCsvParam(
    params.get("kind"),
    KIND_VALUES,
    ALL_KIND_SELECTED
  ) as KindValue[];
}

export function matchFromSearchParams(params: URLSearchParams): MatchValue[] {
  return parseCsvParam(
    params.get("match"),
    MATCH_VALUES,
    ALL_MATCH_SELECTED
  ) as MatchValue[];
}

export function kindQueryValue(selected: KindValue[]): string | null {
  if (selected.length === KIND_VALUES.length) return null;
  return selected.join(",");
}

export function matchQueryValue(selected: MatchValue[]): string | null {
  if (selected.length === MATCH_VALUES.length) return null;
  return selected.join(",");
}

/** Browse defaults: show everything (unlike set market hunter defaults). */
export function authFromSearchParamsBrowse(
  params: URLSearchParams
): string[] {
  return parseCsvParam(
    params.get("authenticity"),
    ALL_AUTH_SELECTED,
    [...ALL_AUTH_SELECTED]
  );
}

/** Browse omits the param only when all three are selected (server default). */
export function authenticityQueryValueBrowse(
  selected: readonly string[]
): string | null {
  if (listsEqual(selected, ALL_AUTH_SELECTED)) {
    return null;
  }
  return selected.join(",");
}

export function condFromSearchParamsBrowse(
  params: URLSearchParams
): string[] {
  return parseCsvParam(
    params.get("condition"),
    ["NEW", "USED", "UNKNOWN"],
    ["NEW", "USED", "UNKNOWN"]
  );
}