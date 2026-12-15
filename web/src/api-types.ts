export type LiveMarketConfidence = "ok" | "low";
export type LiveMarketSort = "price_asc" | "deal_desc";

export type LiveMarketSnapshotJson = {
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
    singleSetOnlyForMedian: boolean;
  };
  summary: {
    listingCount: number;
    pricedListingCount: number;
    pricedCompsForMedian: number;
    median: number | null;
    min: number | null;
    confidence: LiveMarketConfidence;
    totalActiveLinks: number;
    replicaActiveLinks: number;
  };
  sort: LiveMarketSort;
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

export type PopularSetJson = {
  setNumber: string;
  nameEn: string | null;
  imageUrl: string | null;
  /** ORIGINAL + UNKNOWN ad links (default market filter). */
  marketListingLinks: number;
  /** All matched ad links including REPLICA. */
  listingLinks: number;
  replicaListingLinks: number;
};