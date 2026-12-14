import { AdSource } from "../generated/prisma/client.js";
import { fetchAllAds, fetchNewAds } from "../olx/client.js";
import { mapOlxAd } from "../olx/mapper.js";
import type { ListingSource, SearchScope } from "./types.js";

export const olxListingSource: ListingSource = {
  source: AdSource.OLX,

  async fetchAll(scope: SearchScope) {
    const ads = await fetchAllAds(scope.query);
    return ads.map(mapOlxAd);
  },

  async fetchNew(scope: SearchScope, knownExternalIds: ReadonlySet<string>) {
    const ads = await fetchNewAds(scope.query, knownExternalIds);
    return ads.map(mapOlxAd);
  },
};