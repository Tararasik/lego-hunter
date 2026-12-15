import { prisma } from "../db/prisma.js";
import { isReplicaFloodSet } from "../classifiers/replica-flood-sets.js";

type CliOptions = {
  minReplicaAds: number;
  minReplicaShare: number;
  limit: number;
};

function parseCliArgs(argv: string[]): CliOptions {
  const options: CliOptions = {
    minReplicaAds: 5,
    minReplicaShare: 0.35,
    limit: 30,
  };

  for (const arg of argv) {
    const replicaMin = /^--min-replica=(\d+)$/.exec(arg);
    if (replicaMin) {
      options.minReplicaAds = Number(replicaMin[1]);
      continue;
    }

    const shareMin = /^--min-share=(0?\.\d+|1(\.0)?)$/.exec(arg);
    if (shareMin) {
      options.minReplicaShare = Number(shareMin[1]);
      continue;
    }

    const limit = /^--limit=(\d+)$/.exec(arg);
    if (limit) {
      options.limit = Number(limit[1]);
      continue;
    }

    if (arg === "--help" || arg === "-h") {
      console.log(`
Usage: npm run replica-flood-report [-- options]

Lists Technic sets with many REPLICA-tagged ads (candidates for replica-flood strict rules).

Options:
  --min-replica=<n>   At least this many REPLICA links (default 5)
  --min-share=<0-1>   REPLICA / all links for set (default 0.35)
  --limit=<n>         Max rows printed (default 30)
`);
      process.exit(0);
    }
  }

  return options;
}

async function main() {
  const options = parseCliArgs(process.argv.slice(2));

  const grouped = await prisma.adSet.groupBy({
    by: ["legoSetId"],
    _count: { _all: true },
  });

  const replicaGrouped = await prisma.adSet.groupBy({
    by: ["legoSetId"],
    where: { ad: { authenticity: "REPLICA" } },
    _count: { _all: true },
  });

  const replicaBySet = new Map(
    replicaGrouped.map((row) => [row.legoSetId, row._count._all])
  );

  const stats = grouped
    .map((row) => {
      const total = row._count._all;
      const replica = replicaBySet.get(row.legoSetId) ?? 0;
      const share = total > 0 ? replica / total : 0;
      return { legoSetId: row.legoSetId, total, replica, share };
    })
    .filter(
      (row) =>
        row.replica >= options.minReplicaAds &&
        row.share >= options.minReplicaShare
    )
    .sort(
      (a, b) =>
        b.share - a.share || b.replica - a.replica || b.total - a.total
    )
    .slice(0, options.limit);

  const sets = await prisma.legoSet.findMany({
    where: { id: { in: stats.map((row) => row.legoSetId) } },
    select: { id: true, setNumber: true, nameEn: true },
  });

  const setById = new Map(sets.map((set) => [set.id, set]));

  console.log(
    `Replica-heavy sets (replica ≥ ${options.minReplicaAds}, share ≥ ${(options.minReplicaShare * 100).toFixed(0)}%):\n`
  );
  console.log(
    "setNumber | replica/total | share | name | in REPLICA_FLOOD_SET_NUMBERS"
  );
  console.log("-".repeat(90));

  const suggested: string[] = [];

  for (const row of stats) {
    const set = setById.get(row.legoSetId);
    if (!set) continue;

    const inList = isReplicaFloodSet(set.setNumber);
    if (!inList) {
      suggested.push(set.setNumber);
    }

    console.log(
      `${set.setNumber.padEnd(9)} | ${String(row.replica).padStart(3)}/${String(row.total).padEnd(3)} | ${(row.share * 100).toFixed(0).padStart(3)}% | ${(set.nameEn ?? "").slice(0, 32)} | ${inList ? "yes" : "no"}`
    );
  }

  if (suggested.length > 0) {
    console.log(
      `\nConsider adding to REPLICA_FLOOD_SET_NUMBERS_LIST in replica-flood-sets.ts:\n  ${suggested.map((n) => `"${n}"`).join(", ")}`
    );
  }
}

main()
  .catch((error) => {
    console.error("replica-flood-report failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });