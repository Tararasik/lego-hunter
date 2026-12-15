import {
  DEFAULT_KIND_SELECTED_MARKET,
  KIND_VALUES,
  kindQueryValue,
  type KindValue,
} from "./browse-filters.js";

export const AUTH_VALUES = ["ORIGINAL", "REPLICA", "UNKNOWN"] as const;
export const COND_VALUES = ["NEW", "USED", "UNKNOWN"] as const;

export type AuthValue = (typeof AUTH_VALUES)[number];
export type CondValue = (typeof COND_VALUES)[number];

export const DEFAULT_AUTH_SELECTED: AuthValue[] = ["ORIGINAL", "UNKNOWN"];
export const DEFAULT_COND_SELECTED: CondValue[] = [...COND_VALUES];

export function parseCsvParam(
  raw: string | null,
  allowed: readonly string[],
  fallback: string[]
): string[] {
  if (raw == null || raw === "") {
    return [...fallback];
  }

  const parts = raw
    .split(",")
    .map((p) => p.trim().toUpperCase())
    .filter(Boolean);

  return parts.filter((p) => allowed.includes(p));
}

export function authFromSearchParams(
  params: URLSearchParams
): AuthValue[] {
  return parseCsvParam(
    params.get("authenticity"),
    AUTH_VALUES,
    DEFAULT_AUTH_SELECTED
  ) as AuthValue[];
}

export function condFromSearchParams(
  params: URLSearchParams
): CondValue[] {
  return parseCsvParam(
    params.get("condition"),
    COND_VALUES,
    DEFAULT_COND_SELECTED
  ) as CondValue[];
}

export function listsEqual(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) return false;
  const setB = new Set(b);
  return a.every((item) => setB.has(item));
}

export function authenticityQueryValue(selected: AuthValue[]): string | null {
  if (listsEqual(selected, DEFAULT_AUTH_SELECTED)) {
    return null;
  }
  return selected.join(",");
}

export function conditionQueryValue(selected: CondValue[]): string | null {
  if (listsEqual(selected, DEFAULT_COND_SELECTED)) {
    return null;
  }
  return selected.join(",");
}

export function kindFromSearchParamsMarket(
  params: URLSearchParams
): KindValue[] {
  return parseCsvParam(
    params.get("kind"),
    KIND_VALUES,
    DEFAULT_KIND_SELECTED_MARKET
  ) as KindValue[];
}

export function kindQueryValueMarket(selected: KindValue[]): string | null {
  if (listsEqual(selected, DEFAULT_KIND_SELECTED_MARKET)) {
    return null;
  }
  return kindQueryValue(selected);
}

export function formatFilterList(values: string[]): string {
  return values.map((v) => v.toLowerCase()).join(", ");
}