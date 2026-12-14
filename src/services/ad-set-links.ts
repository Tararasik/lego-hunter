import { matchSetsToCatalog } from "../classifiers/set-matcher.js";
import { prisma } from "../db/prisma.js";

export async function loadSetNumberCatalog(): Promise<Set<string>> {
  const rows = await prisma.legoSet.findMany({
    select: { setNumber: true },
  });

  return new Set(rows.map((row) => row.setNumber));
}

/** Upsert links from matcher output; does not remove stale links (used during OLX ingest). */
export async function syncAdSetLinks(
  adId: string,
  title: string,
  description: string,
  catalog: ReadonlySet<string>
): Promise<number> {
  const setNumbers = matchSetsToCatalog(title, description, catalog);

  if (setNumbers.length === 0) {
    return 0;
  }

  const sets = await prisma.legoSet.findMany({
    where: { setNumber: { in: setNumbers } },
    select: { id: true },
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
  catalog: ReadonlySet<string>
): Promise<RematchResult> {
  const setNumbers = matchSetsToCatalog(title, description, catalog);

  const sets =
    setNumbers.length === 0
      ? []
      : await prisma.legoSet.findMany({
          where: { setNumber: { in: setNumbers } },
          select: { id: true },
        });

  const legoSetIds = sets.map((set) => set.id);

  const removed = await prisma.adSet.deleteMany({
    where:
      legoSetIds.length === 0
        ? { adId }
        : { adId, legoSetId: { notIn: legoSetIds } },
  });

  if (sets.length > 0) {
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
  }

  return { setNumbers, linked: sets.length, removed: removed.count };
}