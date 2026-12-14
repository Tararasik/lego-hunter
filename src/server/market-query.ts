import type {
  LiveMarketOptions,
  LiveMarketSort,
} from "../services/live-market.js";

export class MarketQueryError extends Error {
  readonly status = 400;
}

export function marketOptionsFromSearchParams(
  params: URLSearchParams
): LiveMarketOptions {
  const sortRaw = params.get("sort") ?? "price";
  let sort: LiveMarketSort = "price_asc";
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

  return {
    activeSince,
    excludeReplica: params.get("includeReplica") !== "1",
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