import type { LegoSetMarketSnapshot } from "../services/lego-set-market.js";

export type LegoSetMarketSnapshotJson = {
  set: LegoSetMarketSnapshot["set"];
  filters: Omit<LegoSetMarketSnapshot["filters"], "activeSince"> & {
    activeSince: string;
  };
  summary: LegoSetMarketSnapshot["summary"];
  sort: LegoSetMarketSnapshot["sort"];
  listings: Array<
    Omit<LegoSetMarketSnapshot["listings"][number], "lastSeenAt"> & {
      lastSeenAt: string;
    }
  >;
};

export function legoSetMarketSnapshotToJson(
  snapshot: LegoSetMarketSnapshot
): LegoSetMarketSnapshotJson {
  return {
    set: snapshot.set,
    filters: {
      ...snapshot.filters,
      activeSince: snapshot.filters.activeSince.toISOString(),
    },
    summary: snapshot.summary,
    sort: snapshot.sort,
    listings: snapshot.listings.map((row) => ({
      ...row,
      lastSeenAt: row.lastSeenAt.toISOString(),
    })),
  };
}