import {
  type LegoSetForMatch,
  type SetMatch,
  matchSetsWithMethods,
  pickStrongestSetMatches,
} from "../classifiers/set-matcher.js";
import {
  type AdAuthenticity,
  type AdListingKind,
  Prisma,
  SetMatchMethod,
} from "../generated/prisma/client.js";
import { prisma } from "../db/prisma.js";

type Db = Prisma.TransactionClient | typeof prisma;

/** REPLICA ads keep one AdSet row so browse/set pages are not flooded; classification still sees all matches. */
export const REPLICA_AD_MAX_SET_LINKS = 1;

/** ACCESSORY ads are not tied to catalog sets (MOC PDFs, frames, etc.). */
export const ACCESSORY_AD_MAX_SET_LINKS = 0;

export type MatcherCatalog = {
  setNumbers: Set<string>;
  sets: LegoSetForMatch[];
};

export async function loadMatcherCatalog(): Promise<MatcherCatalog> {
  const rows = await prisma.legoSet.findMany({
    select: { setNumber: true, nameEn: true },
  });

  return {
    setNumbers: new Set(rows.map((row) => row.setNumber)),
    sets: rows,
  };
}

/** @deprecated Use loadMatcherCatalog */
export async function loadSetNumberCatalog(): Promise<Set<string>> {
  const { setNumbers } = await loadMatcherCatalog();
  return setNumbers;
}

function resolveSetMatches(
  title: string,
  description: string,
  catalog: MatcherCatalog,
  options?: {
    authenticity?: AdAuthenticity;
    listingKind?: AdListingKind;
  }
): SetMatch[] {
  const matches = matchSetsWithMethods(
    title,
    description,
    catalog.setNumbers,
    catalog.sets
  );

  if (options?.listingKind === "ACCESSORY") {
    return pickStrongestSetMatches(
      matches,
      title,
      description,
      ACCESSORY_AD_MAX_SET_LINKS
    );
  }

  if (options?.authenticity === "REPLICA") {
    return pickStrongestSetMatches(
      matches,
      title,
      description,
      REPLICA_AD_MAX_SET_LINKS
    );
  }

  return matches;
}

function toPrismaMethod(method: SetMatch["method"]): SetMatchMethod {
  return method as SetMatchMethod;
}

/** Drop links that no longer match; upsert current matcher output. */
async function replaceAdSetLinks(
  db: Db,
  adId: string,
  title: string,
  description: string,
  catalog: MatcherCatalog,
  options?: {
    authenticity?: AdAuthenticity;
    listingKind?: AdListingKind;
  }
): Promise<{ linked: number; removed: number; setNumbers: string[] }> {
  const matches = resolveSetMatches(title, description, catalog, options);

  const sets =
    matches.length === 0
      ? []
      : await db.legoSet.findMany({
          where: { setNumber: { in: matches.map((m) => m.setNumber) } },
          select: { id: true, setNumber: true },
        });

  const methodBySetNumber = new Map(
    matches.map((m) => [m.setNumber, toPrismaMethod(m.method)])
  );

  const legoSetIds = sets.map((set) => set.id);

  const removed = await db.adSet.deleteMany({
    where:
      legoSetIds.length === 0
        ? { adId }
        : { adId, legoSetId: { notIn: legoSetIds } },
  });

  if (sets.length > 0) {
    await Promise.all(
      sets.map((set) =>
        db.adSet.upsert({
          where: {
            adId_legoSetId: { adId, legoSetId: set.id },
          },
          create: {
            adId,
            legoSetId: set.id,
            matchMethod:
              methodBySetNumber.get(set.setNumber) ?? SetMatchMethod.SET_NUMBER,
          },
          update: {
            matchMethod:
              methodBySetNumber.get(set.setNumber) ?? SetMatchMethod.SET_NUMBER,
          },
        })
      )
    );
  }

  return {
    setNumbers: matches.map((m) => m.setNumber),
    linked: sets.length,
    removed: removed.count,
  };
}

export type RematchResult = {
  setNumbers: string[];
  linked: number;
  removed: number;
};

/** Re-apply matcher: drop links that no longer match, upsert current matches. */
export async function rematchAdSetLinks(
  adId: string,
  title: string,
  description: string,
  catalog: MatcherCatalog,
  options?: {
    authenticity?: AdAuthenticity;
    listingKind?: AdListingKind;
  }
): Promise<RematchResult> {
  const result = await replaceAdSetLinks(
    prisma,
    adId,
    title,
    description,
    catalog,
    options
  );

  return {
    setNumbers: result.setNumbers,
    linked: result.linked,
    removed: result.removed,
  };
}

/** Used during OLX ingest inside the same transaction as the ad write. */
export async function replaceAdSetLinksInTransaction(
  tx: Prisma.TransactionClient,
  adId: string,
  title: string,
  description: string,
  catalog: MatcherCatalog,
  options?: {
    authenticity?: AdAuthenticity;
    listingKind?: AdListingKind;
  }
): Promise<number> {
  const result = await replaceAdSetLinks(
    tx,
    adId,
    title,
    description,
    catalog,
    options
  );
  return result.linked;
}

export type RematchAllStats = {
  adsProcessed: number;
  linksRemoved: number;
  linksCreated: number;
  linksMethodUpdated: number;
  adsWithLinksBefore: number;
  adsWithLinksAfter: number;
  adsGainedFirstLink: number;
  adsLostAllLinks: number;
};

const DB_CHUNK = 500;

type DesiredLink = {
  adId: string;
  legoSetId: string;
  matchMethod: SetMatchMethod;
};

/** Re-match all ads in memory; bulk delete/create/update AdSet rows (fast). */
export async function rematchAllAdSetLinks(
  catalog: MatcherCatalog
): Promise<RematchAllStats> {
  const [ads, existingLinks, legoSets] = await Promise.all([
    prisma.ad.findMany({
      select: {
        id: true,
        title: true,
        description: true,
        authenticity: true,
        listingKind: true,
      },
    }),
    prisma.adSet.findMany({
      select: { id: true, adId: true, legoSetId: true, matchMethod: true },
    }),
    prisma.legoSet.findMany({
      select: { id: true, setNumber: true },
    }),
  ]);

  const setNumberToId = new Map(
    legoSets.map((set) => [set.setNumber, set.id] as const)
  );

  const desiredByKey = new Map<string, DesiredLink>();

  for (const ad of ads) {
    const matches = resolveSetMatches(ad.title, ad.description, catalog, {
      authenticity: ad.authenticity,
      listingKind: ad.listingKind,
    });

    for (const match of matches) {
      const legoSetId = setNumberToId.get(match.setNumber);
      if (!legoSetId) continue;

      const key = `${ad.id}:${legoSetId}`;
      desiredByKey.set(key, {
        adId: ad.id,
        legoSetId,
        matchMethod: toPrismaMethod(match.method),
      });
    }
  }

  const existingByKey = new Map(
    existingLinks.map((link) => [`${link.adId}:${link.legoSetId}`, link])
  );

  const adsWithLinkBefore = new Set(existingLinks.map((link) => link.adId));

  const deleteIds: string[] = [];
  const methodUpdateIds = new Map<SetMatchMethod, string[]>();

  for (const link of existingLinks) {
    const key = `${link.adId}:${link.legoSetId}`;
    const desired = desiredByKey.get(key);

    if (!desired) {
      deleteIds.push(link.id);
      continue;
    }

    if (desired.matchMethod !== link.matchMethod) {
      const ids = methodUpdateIds.get(desired.matchMethod) ?? [];
      ids.push(link.id);
      methodUpdateIds.set(desired.matchMethod, ids);
    }
  }

  let linksMethodUpdated = 0;

  for (const [method, ids] of methodUpdateIds) {
    linksMethodUpdated += ids.length;

    for (let i = 0; i < ids.length; i += DB_CHUNK) {
      const chunk = ids.slice(i, i + DB_CHUNK);
      await prisma.adSet.updateMany({
        where: { id: { in: chunk } },
        data: { matchMethod: method },
      });
    }
  }

  const createRows: DesiredLink[] = [];
  for (const [key, desired] of desiredByKey) {
    if (!existingByKey.has(key)) {
      createRows.push(desired);
    }
  }

  for (let i = 0; i < deleteIds.length; i += DB_CHUNK) {
    const chunk = deleteIds.slice(i, i + DB_CHUNK);
    await prisma.adSet.deleteMany({ where: { id: { in: chunk } } });
  }

  for (let i = 0; i < createRows.length; i += DB_CHUNK) {
    const chunk = createRows.slice(i, i + DB_CHUNK);
    await prisma.adSet.createMany({
      data: chunk,
      skipDuplicates: true,
    });
  }

  const adsWithLinkAfter = new Set<string>();
  for (const desired of desiredByKey.values()) {
    adsWithLinkAfter.add(desired.adId);
  }

  let gainedFirstLink = 0;
  let lostAllLinks = 0;

  for (const ad of ads) {
    const had = adsWithLinkBefore.has(ad.id);
    const has = adsWithLinkAfter.has(ad.id);
    if (!had && has) gainedFirstLink++;
    if (had && !has) lostAllLinks++;
  }

  return {
    adsProcessed: ads.length,
    linksRemoved: deleteIds.length,
    linksCreated: createRows.length,
    linksMethodUpdated,
    adsWithLinksBefore: adsWithLinkBefore.size,
    adsWithLinksAfter: adsWithLinkAfter.size,
    adsGainedFirstLink: gainedFirstLink,
    adsLostAllLinks: lostAllLinks,
  };
}