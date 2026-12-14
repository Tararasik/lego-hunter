import { prisma } from "../db/prisma.js";
import {
  loadMatcherCatalog,
  rematchAllAdSetLinks,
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
  const started = performance.now();
  const before = await linkStats();
  console.log("Before rematch:", before);

  const catalog = await loadMatcherCatalog();

  if (catalog.setNumbers.size === 0) {
    throw new Error("LegoSet catalog is empty. Run npm run import:rebrickable first.");
  }

  console.log("Matching in memory, then bulk DB update…");
  const stats = await rematchAllAdSetLinks(catalog);

  const after = await linkStats();
  const elapsedSec = ((performance.now() - started) / 1000).toFixed(1);

  console.log("\nRematch complete:", stats);
  console.log("After rematch:", after);
  console.log(`Elapsed: ${elapsedSec}s`);
}

main()
  .catch((error) => {
    console.error("Rematch failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });