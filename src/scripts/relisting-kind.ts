import type { AdListingKind } from "../generated/prisma/client.js";
import { classifyListingKind } from "../classifiers/listing-kind-classifier.js";
import { prisma } from "../db/prisma.js";

const KIND_LABELS = [
  "UNKNOWN",
  "FULL_KIT",
  "ACCESSORY",
  "BOX_ONLY",
  "INSTRUCTIONS_ONLY",
  "PART",
  "PARTS_BY_WEIGHT",
  "LOT",
] as const satisfies readonly AdListingKind[];

function emptyCounts(): Record<AdListingKind, number> {
  return {
    UNKNOWN: 0,
    FULL_KIT: 0,
    ACCESSORY: 0,
    BOX_ONLY: 0,
    INSTRUCTIONS_ONLY: 0,
    PART: 0,
    PARTS_BY_WEIGHT: 0,
    LOT: 0,
  };
}

function emptyIdBuckets(): Record<AdListingKind, string[]> {
  return {
    UNKNOWN: [],
    FULL_KIT: [],
    ACCESSORY: [],
    BOX_ONLY: [],
    INSTRUCTIONS_ONLY: [],
    PART: [],
    PARTS_BY_WEIGHT: [],
    LOT: [],
  };
}

function countByKind(values: readonly AdListingKind[]) {
  const counts = emptyCounts();
  for (const value of values) {
    counts[value]++;
  }
  return { ...counts, TOTAL: values.length };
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
Usage: npm run relisting-kind [-- options]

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

  const ads = await prisma.ad.findMany({
    select: {
      id: true,
      title: true,
      description: true,
      listingKind: true,
    },
  });

  const beforeCounts = countByKind(ads.map((ad) => ad.listingKind));
  console.log("Before relisting-kind:", beforeCounts);

  const idsByNewKind = emptyIdBuckets();
  const transitions = new Map<string, number>();
  const changedSamples: Array<{
    from: AdListingKind;
    to: AdListingKind;
    title: string;
  }> = [];

  let unchanged = 0;

  for (const ad of ads) {
    const next = classifyListingKind(ad);
    const prev = ad.listingKind;

    if (next === prev) {
      unchanged++;
      continue;
    }

    const key = `${prev}->${next}`;
    transitions.set(key, (transitions.get(key) ?? 0) + 1);
    idsByNewKind[next].push(ad.id);

    if (sampleLimit > 0 && changedSamples.length < sampleLimit) {
      changedSamples.push({ from: prev, to: next, title: ad.title });
    }
  }

  const changed = ads.length - unchanged;
  let updatedInDb = 0;

  if (!dryRun) {
    for (const kind of KIND_LABELS) {
      const ids = idsByNewKind[kind];
      if (ids.length === 0) continue;

      const result = await prisma.ad.updateMany({
        where: { id: { in: ids } },
        data: { listingKind: kind },
      });
      updatedInDb += result.count;
    }
  }

  const afterCounts = { ...beforeCounts };
  for (const [key, count] of transitions) {
    const [from, to] = key.split("->") as [AdListingKind, AdListingKind];
    afterCounts[from] -= count;
    afterCounts[to] += count;
  }

  console.log(`\nRelisting-kind complete${dryRun ? " (dry run)" : ""}:`);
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

  console.log(
    dryRun ? "\nAfter (projected, not saved):" : "\nAfter relisting-kind:",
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
    console.error("Relisting-kind failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });