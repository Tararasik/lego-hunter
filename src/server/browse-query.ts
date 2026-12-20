import type {
  AdAuthenticity,
  AdCondition,
  AdListingKind,
  SetMatchMethod,
} from "../generated/prisma/client.js";
import { parseCsvParam } from "../filters/csv-params.js";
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
} from "../filters/listing-filter-values.js";
import { listingStaleCutoff } from "../services/lego-set-market.js";

export type BrowseSort = BrowseSortValue;

export type BrowseListingsQuery = {
  activeSince: Date;
  activeDays: number;
  authenticity: AdAuthenticity[];
  condition: AdCondition[];
  listingKind: AdListingKind[];
  matchMethod: SetMatchMethod[];
  setNumber: string | undefined;
  titleQuery: string | undefined;
  unlinkedOnly: boolean;
  bundleOnly: boolean;
  staleOnly: boolean;
  limit: number;
  offset: number;
  sort: BrowseSort;
};

export class BrowseQueryError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function browseOptionsFromSearchParams(
  params: URLSearchParams
): BrowseListingsQuery {
  const daysRaw = params.get("days") ?? "30";
  const days = Number(daysRaw);
  if (!Number.isFinite(days) || days < 1) {
    throw new BrowseQueryError(400, 'Query "days" must be a positive number');
  }

  const activeSince = new Date();
  activeSince.setDate(activeSince.getDate() - days);

  const limitRaw = params.get("limit") ?? "100";
  const limit = Math.min(500, Math.max(1, Number(limitRaw) || 100));

  const offsetRaw = params.get("offset") ?? "0";
  const offset = Math.max(0, Number(offsetRaw) || 0);

  const sortRaw = params.get("sort") ?? "seen_desc";
  const sort = (BROWSE_SORT_VALUES as readonly string[]).includes(sortRaw)
    ? (sortRaw as BrowseSort)
    : "seen_desc";

  const setNumber = params.get("set")?.trim().replace(/-1$/, "") || undefined;
  if (setNumber && !/^\d{4,5}$/.test(setNumber)) {
    throw new BrowseQueryError(400, 'Query "set" must be a 4–5 digit set number');
  }

  const titleQuery = params.get("q")?.trim() || undefined;

  return {
    activeSince,
    activeDays: days,
    authenticity: parseCsvParam(
      params.get("authenticity"),
      AUTHENTICITY_VALUES,
      BROWSE_DEFAULT_AUTHENTICITY
    ) as AdAuthenticity[],
    condition: parseCsvParam(
      params.get("condition"),
      CONDITION_VALUES,
      BROWSE_DEFAULT_CONDITION
    ) as AdCondition[],
    listingKind: parseCsvParam(
      params.get("kind"),
      LISTING_KIND_VALUES,
      BROWSE_DEFAULT_LISTING_KIND
    ) as AdListingKind[],
    matchMethod: parseCsvParam(
      params.get("match"),
      SET_MATCH_METHOD_VALUES,
      BROWSE_DEFAULT_MATCH_METHOD
    ) as SetMatchMethod[],
    setNumber,
    titleQuery,
    unlinkedOnly: params.get("unlinked") === "1",
    bundleOnly: params.get("bundle") === "1",
    staleOnly: params.get("stale") === "1",
    limit,
    offset,
    sort,
  };
}

export function listingStaleBefore(): Date {
  return listingStaleCutoff();
}