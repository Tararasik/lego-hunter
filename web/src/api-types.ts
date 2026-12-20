/** `GET /api/sets/:setNumber/market` response shape. */
export type LegoSetMarketConfidence = "ok" | "low";
export type LegoSetMarketSort = "price_asc" | "deal_desc";

export type LegoSetMarketSnapshotJson = {
  set: {
    legoSetId: string;
    setNumber: string;
    nameEn: string | null;
    imageUrl: string | null;
  };
  filters: {
    activeSince: string;
    activeDays: number;
    authenticity: string[];
    condition: string[];
    listingKind: string[];
    singleSetOnlyForMedian: boolean;
  };
  summary: {
    listingCount: number;
    pricedListingCount: number;
    pricedCompsForMedian: number;
    median: number | null;
    min: number | null;
    confidence: LegoSetMarketConfidence;
    totalActiveLinks: number;
    replicaActiveLinks: number;
  };
  sort: LegoSetMarketSort;
  listings: Array<{
    adId: string;
    price: number | null;
    pctBelowMedian: number | null;
    title: string;
    url: string;
    condition: string;
    authenticity: string;
    listingKind: string;
    matchMethod: string;
    lastSeenAt: string;
    setLinkCount: number;
    isBundle: boolean;
    isStale: boolean;
    priceDropUah: number | null;
  }>;
};

export type BestValueKitJson = {
  setNumber: string;
  nameEn: string | null;
  imageUrl: string | null;
  adId: string;
  price: number;
  median: number;
  pctBelowMedian: number;
  title: string;
  url: string;
  authenticity: string;
  condition: string;
};

export type BestValueKitsJson = {
  kits: BestValueKitJson[];
  activeDays: number;
  minPctBelowMedian: number;
  total: number;
  limit: number;
  offset: number;
};

export type BrowseListingsJson = {
  filters: {
    activeSince: string;
    activeDays: number;
    authenticity: string[];
    condition: string[];
    listingKind: string[];
    matchMethod: string[];
    setNumber?: string;
    titleQuery?: string;
    unlinkedOnly: boolean;
    bundleOnly: boolean;
    staleOnly: boolean;
    limit: number;
    offset: number;
    sort: string;
  };
  total: number;
  rows: Array<{
    linkId: string | null;
    adId: string;
    setNumber: string | null;
    setNameEn: string | null;
    matchMethod: string | null;
    price: number | null;
    title: string;
    url: string;
    condition: string;
    authenticity: string;
    listingKind: string;
    lastSeenAt: string;
    setLinkCount: number;
    isStale: boolean;
  }>;
};