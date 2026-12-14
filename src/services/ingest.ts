import type { AdSource } from "../generated/prisma/client.js";
import { matchSetsToCatalog } from "../classifiers/set-matcher.js";
import { prisma } from "../db/prisma.js";
import type {
  ListingSource,
  NormalizedListing,
  SearchScope,
} from "../sources/types.js";

const UPSERT_BATCH_SIZE = 20;

export const DEFAULT_SEARCH_QUERY = "lego technic";

export type IngestStats = {
  fetched: number;
  created: number;
  updated: number;
  priceChanges: number;
  adSetLinks: number;
  staleAfterFullSync?: number;
};

async function loadKnownExternalIds(source: AdSource): Promise<Set<string>> {
  const rows = await prisma.ad.findMany({
    where: { source },
    select: { externalId: true },
  });

  return new Set(rows.map((row) => row.externalId));
}

async function loadSetNumberCatalog(): Promise<Set<string>> {
  const rows = await prisma.legoSet.findMany({
    select: { setNumber: true },
  });

  return new Set(rows.map((row) => row.setNumber));
}

async function linkAdToSets(
  adId: string,
  listing: NormalizedListing,
  catalog: ReadonlySet<string>
): Promise<number> {
  const setNumbers = matchSetsToCatalog(
    listing.title,
    listing.description,
    catalog
  );

  if (setNumbers.length === 0) {
    return 0;
  }

  const sets = await prisma.legoSet.findMany({
    where: { setNumber: { in: setNumbers } },
    select: { id: true, setNumber: true },
  });

  await Promise.all(
    sets.map((set) =>
      prisma.adSet.upsert({
        where: {
          adId_legoSetId: { adId, legoSetId: set.id },
        },
        create: { adId, legoSetId: set.id },
        update: {},
      })
    )
  );

  return sets.length;
}

async function upsertListing(
  source: AdSource,
  listing: NormalizedListing,
  catalog: ReadonlySet<string>
): Promise<{
  kind: "created" | "updated";
  priceChanged: boolean;
  adSetLinks: number;
}> {
  const now = new Date();

  const existing = await prisma.ad.findUnique({
    where: {
      source_externalId: { source, externalId: listing.externalId },
    },
    select: { id: true, price: true },
  });

  const adFields = {
    title: listing.title,
    description: listing.description,
    url: listing.url,
    price: listing.price,
    publishedAt: listing.publishedAt,
    updatedAt: listing.updatedAt,
    authenticity: listing.authenticity,
    condition: listing.condition,
    lastSeenAt: now,
  };

  let adId: string;
  let kind: "created" | "updated";
  let priceChanged = false;

  if (existing) {
    adId = existing.id;
    kind = "updated";
    priceChanged = existing.price !== listing.price;

    await prisma.ad.update({
      where: { id: adId },
      data: adFields,
    });
  } else {
    const ad = await prisma.ad.create({
      data: {
        source,
        externalId: listing.externalId,
        ...adFields,
      },
    });
    adId = ad.id;
    kind = "created";
    priceChanged = true;
  }

  if (priceChanged) {
    await prisma.adPriceChange.create({
      data: { adId, price: listing.price },
    });
  }

  const adSetLinks = await linkAdToSets(adId, listing, catalog);

  return { kind, priceChanged, adSetLinks };
}

async function ingestListings(
  source: ListingSource,
  listings: NormalizedListing[]
): Promise<Omit<IngestStats, "fetched" | "staleAfterFullSync">> {
  const catalog = await loadSetNumberCatalog();

  const stats = {
    created: 0,
    updated: 0,
    priceChanges: 0,
    adSetLinks: 0,
  };

  for (let i = 0; i < listings.length; i += UPSERT_BATCH_SIZE) {
    const batch = listings.slice(i, i + UPSERT_BATCH_SIZE);

    const results = await Promise.all(
      batch.map((listing) => upsertListing(source.source, listing, catalog))
    );

    for (const result of results) {
      if (result.kind === "created") stats.created++;
      else stats.updated++;
      if (result.priceChanged) stats.priceChanges++;
      stats.adSetLinks += result.adSetLinks;
    }

    console.log(
      `Ingested ${Math.min(i + UPSERT_BATCH_SIZE, listings.length)} / ${listings.length}`
    );
  }

  return stats;
}

export async function runIncrementalSync(
  source: ListingSource,
  scope: SearchScope = { query: DEFAULT_SEARCH_QUERY }
): Promise<IngestStats> {
  const knownExternalIds = await loadKnownExternalIds(source.source);

  console.log(
    `Incremental sync (${source.source}): ${knownExternalIds.size} known ids, query="${scope.query}"`
  );

  const listings = await source.fetchNew(scope, knownExternalIds);

  console.log(`Fetched ${listings.length} new listings`);

  if (listings.length === 0) {
    return {
      fetched: 0,
      created: 0,
      updated: 0,
      priceChanges: 0,
      adSetLinks: 0,
    };
  }

  const stats = await ingestListings(source, listings);

  return { fetched: listings.length, ...stats };
}

export async function runFullSync(
  source: ListingSource,
  scope: SearchScope = { query: DEFAULT_SEARCH_QUERY }
): Promise<IngestStats> {
  const runStartedAt = new Date();

  console.log(`Full sync (${source.source}): query="${scope.query}"`);

  const listings = await source.fetchAll(scope);

  console.log(`Fetched ${listings.length} listings`);

  if (listings.length === 0) {
    throw new Error("Source returned no listings. Database was not changed.");
  }

  const stats = await ingestListings(source, listings);

  const staleAfterFullSync = await prisma.ad.count({
    where: {
      source: source.source,
      lastSeenAt: { lt: runStartedAt },
    },
  });

  return {
    fetched: listings.length,
    ...stats,
    staleAfterFullSync,
  };
}