import type {
  AdAuthenticity,
  AdCondition,
  AdListingKind,
  AdSource,
} from "../generated/prisma/client.js";

export type SearchScope = {
  query: string;
};

export type NormalizedListing = {
  externalId: string;
  title: string;
  description: string;
  url: string;
  price: number | null;
  publishedAt: Date | null;
  updatedAt: Date | null;
  authenticity: AdAuthenticity;
  condition: AdCondition;
  listingKind: AdListingKind;
};

export type ListingSource = {
  readonly source: AdSource;
  fetchAll(scope: SearchScope): Promise<NormalizedListing[]>;
  fetchNew(
    scope: SearchScope,
    knownExternalIds: ReadonlySet<string>
  ): Promise<NormalizedListing[]>;
};