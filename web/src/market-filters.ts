import { listsEqual, parseCsvParam } from "@lego-hunter/filters/csv-params.js";
import {
  AUTHENTICITY_VALUES,
  CONDITION_VALUES,
  LEGO_SET_MARKET_DEFAULT_AUTHENTICITY,
  LEGO_SET_MARKET_DEFAULT_CONDITION,
  LEGO_SET_MARKET_DEFAULT_LISTING_KIND,
  LISTING_KIND_VALUES,
  type AuthenticityValue,
  type ConditionValue,
  type ListingKindValue,
} from "@lego-hunter/filters/listing-filter-values.js";
export {
  AUTHENTICITY_VALUES as AUTH_VALUES,
  CONDITION_VALUES as COND_VALUES,
  type AuthenticityValue as AuthValue,
  type ConditionValue as CondValue,
};

export const DEFAULT_AUTH_SELECTED: AuthenticityValue[] = [
  ...LEGO_SET_MARKET_DEFAULT_AUTHENTICITY,
];
export const DEFAULT_COND_SELECTED: ConditionValue[] = [
  ...LEGO_SET_MARKET_DEFAULT_CONDITION,
];

export function authFromSearchParams(
  params: URLSearchParams
): AuthenticityValue[] {
  return parseCsvParam(
    params.get("authenticity"),
    AUTHENTICITY_VALUES,
    LEGO_SET_MARKET_DEFAULT_AUTHENTICITY
  );
}

export function condFromSearchParams(
  params: URLSearchParams
): ConditionValue[] {
  return parseCsvParam(
    params.get("condition"),
    CONDITION_VALUES,
    LEGO_SET_MARKET_DEFAULT_CONDITION
  );
}

export function authenticityQueryValue(
  selected: AuthenticityValue[]
): string | null {
  if (listsEqual(selected, LEGO_SET_MARKET_DEFAULT_AUTHENTICITY)) {
    return null;
  }
  return selected.join(",");
}

export function conditionQueryValue(selected: ConditionValue[]): string | null {
  if (listsEqual(selected, LEGO_SET_MARKET_DEFAULT_CONDITION)) {
    return null;
  }
  return selected.join(",");
}

export function kindFromSearchParamsMarket(
  params: URLSearchParams
): ListingKindValue[] {
  return parseCsvParam(
    params.get("kind"),
    LISTING_KIND_VALUES,
    LEGO_SET_MARKET_DEFAULT_LISTING_KIND
  );
}

export function kindQueryValueMarket(selected: ListingKindValue[]): string | null {
  if (listsEqual(selected, LEGO_SET_MARKET_DEFAULT_LISTING_KIND)) {
    return null;
  }
  if (selected.length === LISTING_KIND_VALUES.length) return null;
  return selected.join(",");
}

export function formatFilterList(values: string[]): string {
  return values.map((v) => v.toLowerCase()).join(", ");
}