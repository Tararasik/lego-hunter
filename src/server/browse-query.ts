import type {
  AdAuthenticity,
  AdCondition,
  AdListingKind,
  SetMatchMethod,
} from "../generated/prisma/client.js";
import { listingStaleCutoff } from "../services/lego-set-market.js";

const AUTH = ["ORIGINAL", "REPLICA", "UNKNOWN"] as const;
const COND = ["NEW", "USED", "UNKNOWN"] as const;
const KIND = [
  "FULL_KIT",
  "UNKNOWN",
  "ACCESSORY",
  "BOX_ONLY",
  "INSTRUCTIONS_ONLY",
  "PART",
  "PARTS_BY_WEIGHT",
  "LOT",
] as const;
const MATCH = ["SET_NUMBER", "ALIAS", "NAME"] as const;
const SORT = ["seen_desc", "price_asc", "price_desc", "title_asc"] as const;

export type BrowseSort = (typeof SORT)[number];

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

function parseCsv<T extends string>(
  raw: string | null,
  allowed: readonly T[],
  fallback: readonly T[]
): T[] {
  if (raw == null || raw === "") {
    return [...fallback];
  }
  const parts = raw
    .split(",")
    .map((p) => p.trim().toUpperCase())
    .filter(Boolean);
  const picked = parts.filter((p): p is T => allowed.includes(p as T));
  return picked.length > 0 ? picked : [...fallback];
}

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
  const sort = SORT.includes(sortRaw as BrowseSort)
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
    authenticity: parseCsv(params.get("authenticity"), AUTH, AUTH),
    condition: parseCsv(params.get("condition"), COND, COND),
    listingKind: parseCsv(params.get("kind"), KIND, KIND),
    matchMethod: parseCsv(params.get("match"), MATCH, MATCH),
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