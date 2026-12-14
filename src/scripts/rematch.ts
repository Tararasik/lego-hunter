import { prisma } from "../db/prisma.js";
import {
  loadSetNumberCatalog,
  rematchAdSetLinks,
} from "../services/ad-set-links.js";

async function linkStats() {
  const [adsTotal, adsWithLinks, adSetRows] = await Promise.all([
    prisma.ad.count(),
    prisma.ad.count({ where: { adSets: { some: {} } } }),
    prisma.adSet.count(),
  ]);

  return { adsTotal, adsWithLinks, adSetRows };
}

async function main() {
  const before = await linkStats();
  console.log("Before rematch:", before);

  const catalog = await loadSetNumberCatalog();

  if (catalog.size === 0) {
    throw new Error("LegoSet catalog is empty. Run npm run import:rebrickable first.");
  }

  const ads = await prisma.ad.findMany({
    select: { id: true, title: true, description: true },
  });

  let linkedAds = 0;
  let totalLinked = 0;
  let totalRemoved = 0;
  let gainedLink = 0;
  let lostAllLinks = 0;

  const batchSize = 50;

  for (let i = 0; i < ads.length; i += batchSize) {
    const batch = ads.slice(i, i + batchSize);

    const hadLinks = await prisma.ad.findMany({
      where: { id: { in: batch.map((a) => a.id) }, adSets: { some: {} } },
      select: { id: true },
    });
    const hadLinkIds = new Set(hadLinks.map((a) => a.id));

    for (const ad of batch) {
      const result = await rematchAdSetLinks(
        ad.id,
        ad.title,
        ad.description,
        catalog
      );

      totalLinked += result.linked;
      totalRemoved += result.removed;

      if (result.linked > 0) linkedAds++;

      const had = hadLinkIds.has(ad.id);
      const has = result.linked > 0;
      if (!had && has) gainedLink++;
      if (had && !has) lostAllLinks++;
    }

    console.log(
      `Rematched ${Math.min(i + batchSize, ads.length)} / ${ads.length}`
    );
  }

  const after = await linkStats();

  console.log("\nRematch complete:", {
    adsProcessed: ads.length,
    adsWithAtLeastOneLink: linkedAds,
    linksUpserted: totalLinked,
    linksRemoved: totalRemoved,
    adsGainedFirstLink: gainedLink,
    adsLostAllLinks: lostAllLinks,
  });
  console.log("After rematch:", after);
}

main()
  .catch((error) => {
    console.error("Rematch failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });