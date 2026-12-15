import type { AdAuthenticity } from "../generated/prisma/client.js";
import { classifyAuthenticity } from "../classifiers/authenticity-classifier.js";
import { matchedSetNumbersFromText } from "../classifiers/classify-ad.js";
import { classifyListingKind } from "../classifiers/listing-kind-classifier.js";
import {
  loadMatcherCatalog,
  type MatcherCatalog,
} from "../services/ad-set-links.js";
import { prisma } from "../db/prisma.js";

const AUTH_LABELS = ["ORIGINAL", "REPLICA", "UNKNOWN"] as const satisfies readonly AdAuthenticity[];

function countByAuthenticity(
  values: readonly AdAuthenticity[]
): Record<AdAuthenticity, number> {
  const counts: Record<AdAuthenticity, number> = {
    ORIGINAL: 0,
    REPLICA: 0,
    UNKNOWN: 0,
  };

  for (const value of values) {
    counts[value]++;
  }

  return counts;
}

function printDistribution(label: string, counts: Record<AdAuthenticity, number>) {
  const total = AUTH_LABELS.reduce((sum, key) => sum + counts[key], 0);
  console.log(label, { ...counts, TOTAL: total });
}

function transitionKey(
  from: AdAuthenticity,
  to: AdAuthenticity
): `${AdAuthenticity}->${AdAuthenticity}` {
  return `${from}->${to}`;
}

function parseCliArgs(argv: string[]) {
  let sampleLimit = 0;
  let dryRun = false;

  for (const arg of argv) {
    if (arg === "--dry-run") {
      dryRun = true;
      continue;
    }

    if (arg === "--help" || arg === "-h") {
      console.log(`
Usage: npm run reauthenticity [-- options]

Options:
  --dry-run          Report changes without writing to the database
  --sample=<n>       Print up to n example title changes
  --help             Show this help
`);
      process.exit(0);
    }

    const match = /^--sample=(\d+)$/.exec(arg);
    if (match) {
      sampleLimit = Number(match[1]);
    }
  }

  return { sampleLimit, dryRun };
}

async function main() {
  const { sampleLimit, dryRun } = parseCliArgs(process.argv.slice(2));

  if (dryRun) {
    console.log("Dry run — no database updates.\n");
  }

  const [ads, catalog, adSetRows] = await Promise.all([
    prisma.ad.findMany({
      select: {
        id: true,
        title: true,
        description: true,
        authenticity: true,
      },
    }),
    loadMatcherCatalog(),
    prisma.adSet.findMany({
      select: {
        adId: true,
        legoSet: { select: { setNumber: true } },
      },
    }),
  ]);

  const setNumbersByAdId = new Map<string, string[]>();
  for (const row of adSetRows) {
    const list = setNumbersByAdId.get(row.adId) ?? [];
    list.push(row.legoSet.setNumber);
    setNumbersByAdId.set(row.adId, list);
  }

  function resolveMatchedSets(
    ad: { id: string; title: string; description: string },
    matcherCatalog: MatcherCatalog
  ): string[] {
    const linked = setNumbersByAdId.get(ad.id);
    if (linked && linked.length > 0) {
      return linked;
    }
    return matchedSetNumbersFromText(
      ad.title,
      ad.description,
      matcherCatalog
    );
  }

  const beforeCounts = countByAuthenticity(ads.map((ad) => ad.authenticity));
  printDistribution("Before re-authenticity:", beforeCounts);

  const idsByNewAuthenticity: Record<AdAuthenticity, string[]> = {
    ORIGINAL: [],
    REPLICA: [],
    UNKNOWN: [],
  };

  const transitions = new Map<string, number>();
  const changedSamples: Array<{
    from: AdAuthenticity;
    to: AdAuthenticity;
    title: string;
  }> = [];

  let unchanged = 0;

  for (const ad of ads) {
    const listingKind = classifyListingKind(ad);
    const next = classifyAuthenticity(ad, {
      matchedSetNumbers: resolveMatchedSets(ad, catalog),
      listingKind,
    });
    const prev = ad.authenticity;

    if (next === prev) {
      unchanged++;
      continue;
    }

    const key = transitionKey(prev, next);
    transitions.set(key, (transitions.get(key) ?? 0) + 1);
    idsByNewAuthenticity[next].push(ad.id);

    if (sampleLimit > 0 && changedSamples.length < sampleLimit) {
      changedSamples.push({ from: prev, to: next, title: ad.title });
    }
  }

  const changed = ads.length - unchanged;
  let updatedInDb = 0;

  if (!dryRun) {
    for (const authenticity of AUTH_LABELS) {
      const ids = idsByNewAuthenticity[authenticity];
      if (ids.length === 0) continue;

      const result = await prisma.ad.updateMany({
        where: { id: { in: ids } },
        data: { authenticity },
      });
      updatedInDb += result.count;
    }
  }

  const afterCounts = { ...beforeCounts };
  for (const [key, count] of transitions) {
    const [from, to] = key.split("->") as [AdAuthenticity, AdAuthenticity];
    afterCounts[from] -= count;
    afterCounts[to] += count;
  }

  console.log(`\nRe-authenticity complete${dryRun ? " (dry run)" : ""}:`);
  console.log({
    adsProcessed: ads.length,
    unchanged,
    changed,
    updatedInDb: dryRun ? 0 : updatedInDb,
    dryRun,
  });

  if (changed > 0) {
    console.log("\nTransitions (from → to):");
    const rows = [...transitions.entries()].sort((a, b) => b[1] - a[1]);
    for (const [key, count] of rows) {
      console.log(`  ${key}: ${count}`);
    }
  }

  printDistribution(
    dryRun ? "After (projected, not saved):" : "After re-authenticity:",
    afterCounts
  );

  if (changedSamples.length > 0) {
    console.log(`\nSample changes (up to ${sampleLimit}):`);
    for (const row of changedSamples) {
      console.log(`  ${row.from} → ${row.to}: ${row.title.slice(0, 80)}`);
    }
  }
}

main()
  .catch((error) => {
    console.error("Re-authenticity failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });