import { prisma } from "../db/prisma.js";

export async function printSyncReport() {
  const [adsTotal, adSetRows, adsWithSetLink, legoSetsInAds] =
    await Promise.all([
      prisma.ad.count(),
      prisma.adSet.count(),
      prisma.ad.count({
        where: { adSets: { some: {} } },
      }),
      prisma.legoSet.count({
        where: { ads: { some: {} } },
      }),
    ]);

  const [byAuthenticity, byCondition, topSetsByLinks] = await Promise.all([
    prisma.ad.groupBy({
      by: ["authenticity"],
      _count: { _all: true },
    }),
    prisma.ad.groupBy({
      by: ["condition"],
      _count: { _all: true },
    }),
    prisma.adSet.groupBy({
      by: ["legoSetId"],
      _count: { _all: true },
      orderBy: { _count: { legoSetId: "desc" } },
      take: 10,
    }),
  ]);

  const setIds = topSetsByLinks.map((row) => row.legoSetId);
  const setMeta =
    setIds.length > 0
      ? await prisma.legoSet.findMany({
          where: { id: { in: setIds } },
          select: { id: true, setNumber: true, nameEn: true },
        })
      : [];
  const setById = new Map(setMeta.map((s) => [s.id, s]));

  console.log("\n--- Classifiers & matching ---");
  console.log("Ads total:", adsTotal);
  console.log(
    "Authenticity:",
    Object.fromEntries(
      byAuthenticity.map((row) => [row.authenticity, row._count._all])
    )
  );
  console.log(
    "Condition:",
    Object.fromEntries(
      byCondition.map((row) => [row.condition, row._count._all])
    )
  );

  console.log("\n--- Set matcher ---");
  console.log("Ads with ≥1 set link:", adsWithSetLink);
  console.log(
    "Ads with no set link:",
    adsTotal - adsWithSetLink
  );
  console.log("AdSet rows (links):", adSetRows);
  console.log("Distinct sets with ≥1 ad:", legoSetsInAds);

  const byMatchMethod = await prisma.adSet.groupBy({
    by: ["matchMethod"],
    _count: { _all: true },
  });

  console.log(
    "AdSet links by match method:",
    Object.fromEntries(
      byMatchMethod.map((row) => [row.matchMethod, row._count._all])
    )
  );

  const linkShape = await prisma.$queryRaw<
    Array<{
      one_set_with_price: number;
      multi_set_with_price: number;
      no_set_with_price: number;
    }>
  >`
    SELECT
      COUNT(*) FILTER (WHERE set_links = 1)::int AS one_set_with_price,
      COUNT(*) FILTER (WHERE set_links > 1)::int AS multi_set_with_price,
      COUNT(*) FILTER (WHERE set_links = 0)::int AS no_set_with_price
    FROM (
      SELECT
        a.id,
        COUNT(ads.id)::int AS set_links
      FROM "Ad" a
      LEFT JOIN "AdSet" ads ON ads."adId" = a.id
      WHERE a.price IS NOT NULL
      GROUP BY a.id
    ) shaped
  `;

  const shape = linkShape[0]!;

  console.log("\n--- Set links per ad (priced listings only) ---");
  console.log("Exactly 1 set:", shape.one_set_with_price);
  console.log("2+ sets:", shape.multi_set_with_price);
  console.log("0 sets:", shape.no_set_with_price);

  if (topSetsByLinks.length > 0) {
    console.log("\nTop sets by listing links:");
    for (const row of topSetsByLinks) {
      const set = setById.get(row.legoSetId);
      const label = set
        ? `${set.setNumber}${set.nameEn ? ` — ${set.nameEn}` : ""}`
        : row.legoSetId;
      console.log(`  ${label}: ${row._count._all}`);
    }
  }

  console.log("");
}