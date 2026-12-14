import type { LiveMarketSnapshot } from "../services/live-market.js";

export type LiveMarketSnapshotJson = {
  set: LiveMarketSnapshot["set"];
  filters: Omit<LiveMarketSnapshot["filters"], "activeSince"> & {
    activeSince: string;
  };
  summary: LiveMarketSnapshot["summary"];
  sort: LiveMarketSnapshot["sort"];
  listings: Array<
    Omit<LiveMarketSnapshot["listings"][number], "lastSeenAt"> & {
      lastSeenAt: string;
    }
  >;
};

export function snapshotToJson(
  snapshot: LiveMarketSnapshot
): LiveMarketSnapshotJson {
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