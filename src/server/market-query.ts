import type {
  AdAuthenticity,
  AdCondition,
  AdListingKind,
} from "../generated/prisma/client.js";
import { COMP_ELIGIBLE_LISTING_KINDS } from "../classifiers/comp-eligibility.js";
import {
  ALL_AUTHENTICITY,
  ALL_CONDITIONS,
  ALL_LISTING_KINDS,
  type LegoSetMarketOptions,
  type LegoSetMarketSort,
} from "../services/lego-set-market.js";

export class MarketQueryError extends Error {
  readonly status = 400;
}

function parseEnumCsv<T extends string>(
  raw: string | null,
  allowed: readonly T[],
  label: string
): T[] | undefined {
  if (raw == null || raw === "") {
    return undefined;
  }

  const parts = raw
    .split(",")
    .map((part) => part.trim().toUpperCase())
    .filter(Boolean);

  const unique = [...new Set(parts)];

  for (const part of unique) {
    if (!allowed.includes(part as T)) {
      throw new MarketQueryError(
        `Invalid ${label} value "${part}". Allowed: ${allowed.join(", ")}`
      );
    }
  }

  if (unique.length === 0) {
    throw new MarketQueryError(`Query "${label}" must list at least one value`);
  }

  return unique as T[];
}

export function marketOptionsFromSearchParams(
  params: URLSearchParams
): LegoSetMarketOptions {
  const sortRaw = params.get("sort") ?? "price";
  let sort: LegoSetMarketSort = "price_asc";
  if (sortRaw === "deal") sort = "deal_desc";
  else if (sortRaw !== "price") {
    throw new MarketQueryError('Query "sort" must be "price" or "deal"');
  }

  const daysRaw = params.get("days");
  let activeSince: Date | undefined;

  if (daysRaw != null && daysRaw !== "") {
    const days = Number(daysRaw);
    if (!Number.isFinite(days) || days < 1) {
      throw new MarketQueryError('Query "days" must be a positive number');
    }
    activeSince = new Date();
    activeSince.setDate(activeSince.getDate() - days);
  }

  const authenticity = parseEnumCsv<AdAuthenticity>(
    params.get("authenticity"),
    ALL_AUTHENTICITY,
    "authenticity"
  );

  const condition = parseEnumCsv<AdCondition>(
    params.get("condition"),
    ALL_CONDITIONS,
    "condition"
  );

  const listingKindRaw = params.get("kind");
  const listingKind =
    listingKindRaw == null || listingKindRaw === ""
      ? ([...COMP_ELIGIBLE_LISTING_KINDS] as AdListingKind[])
      : parseEnumCsv<AdListingKind>(
          listingKindRaw,
          ALL_LISTING_KINDS,
          "kind"
        );

  const hasExplicitAuthenticity = params.has("authenticity");

  return {
    activeSince,
    authenticity,
    condition,
    listingKind,
    excludeReplica:
      hasExplicitAuthenticity ? undefined : params.get("includeReplica") !== "1",
    singleSetOnlyForMedian: params.get("bundleMedian") !== "1",
    sort,
  };
}

export const SET_NUMBER_PATH = /^\d{4,5}(?:-1)?$/;

export function normalizeSetNumberParam(raw: string): string {
  const trimmed = raw.trim();
  if (!SET_NUMBER_PATH.test(trimmed)) {
    throw new MarketQueryError("Invalid set number");
  }
  return trimmed.replace(/-1$/, "");
}