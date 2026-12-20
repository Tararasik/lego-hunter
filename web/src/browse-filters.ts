import {
  listsEqual,
  parseCsvParam,
} from "@lego-hunter/filters/csv-params.js";
import {
  AUTHENTICITY_VALUES,
  BROWSE_DEFAULT_AUTHENTICITY,
  BROWSE_DEFAULT_CONDITION,
  BROWSE_DEFAULT_LISTING_KIND,
  BROWSE_DEFAULT_MATCH_METHOD,
  BROWSE_SORT_VALUES,
  CONDITION_VALUES,
  LISTING_KIND_VALUES,
  SET_MATCH_METHOD_VALUES,
  type BrowseSortValue,
  type ListingKindValue,
  type SetMatchMethodValue,
} from "@lego-hunter/filters/listing-filter-values.js";

export {
  LISTING_KIND_VALUES as KIND_VALUES,
  SET_MATCH_METHOD_VALUES as MATCH_VALUES,
  BROWSE_SORT_VALUES as SORT_VALUES,
  type ListingKindValue as KindValue,
  type SetMatchMethodValue as MatchValue,
  type BrowseSortValue as SortValue,
};

export const ALL_AUTH_SELECTED = AUTHENTICITY_VALUES;
export const ALL_KIND_SELECTED: ListingKindValue[] = [...LISTING_KIND_VALUES];
export const ALL_MATCH_SELECTED: SetMatchMethodValue[] = [
  ...SET_MATCH_METHOD_VALUES,
];

export {
  LEGO_SET_MARKET_DEFAULT_LISTING_KIND as DEFAULT_KIND_SELECTED_MARKET,
} from "@lego-hunter/filters/listing-filter-values.js";

export function kindFromSearchParams(params: URLSearchParams): ListingKindValue[] {
  return parseCsvParam(
    params.get("kind"),
    LISTING_KIND_VALUES,
    BROWSE_DEFAULT_LISTING_KIND
  );
}

export function matchFromSearchParams(
  params: URLSearchParams
): SetMatchMethodValue[] {
  return parseCsvParam(
    params.get("match"),
    SET_MATCH_METHOD_VALUES,
    BROWSE_DEFAULT_MATCH_METHOD
  );
}

export function kindQueryValue(selected: ListingKindValue[]): string | null {
  if (selected.length === LISTING_KIND_VALUES.length) return null;
  return selected.join(",");
}

export function matchQueryValue(selected: SetMatchMethodValue[]): string | null {
  if (selected.length === SET_MATCH_METHOD_VALUES.length) return null;
  return selected.join(",");
}

/** Browse defaults: show everything (unlike set market page defaults). */
export function authFromSearchParamsBrowse(params: URLSearchParams): string[] {
  return parseCsvParam(
    params.get("authenticity"),
    AUTHENTICITY_VALUES,
    BROWSE_DEFAULT_AUTHENTICITY
  );
}

/** Browse omits the param only when all three are selected (server default). */
export function authenticityQueryValueBrowse(
  selected: readonly string[]
): string | null {
  if (listsEqual(selected, AUTHENTICITY_VALUES)) {
    return null;
  }
  return selected.join(",");
}

export function condFromSearchParamsBrowse(params: URLSearchParams): string[] {
  return parseCsvParam(
    params.get("condition"),
    CONDITION_VALUES,
    BROWSE_DEFAULT_CONDITION
  );
}