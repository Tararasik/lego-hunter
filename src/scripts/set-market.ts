import {
  getLiveMarket,
  type LiveMarketSort,
  type LiveMarketSnapshot,
} from "../services/live-market.js";
import { prisma } from "../db/prisma.js";

function parseArgs(argv: string[]) {
  const flags = new Set<string>();
  const kv = new Map<string, string>();
  const position: string[] = [];

  for (const arg of argv) {
    if (arg === "--help" || arg === "-h") {
      flags.add("help");
      continue;
    }

    if (arg.startsWith("--")) {
      const eq = arg.indexOf("=");
      if (eq === -1) {
        flags.add(arg.slice(2));
      } else {
        kv.set(arg.slice(2, eq), arg.slice(eq + 1));
      }
      continue;
    }

    position.push(arg);
  }

  return { flags, kv, position };
}

function printHelp() {
  console.log(`
Usage: npm run set:market -- <setNumber> [options]

Options:
  --days=<n>           Active window for lastSeenAt (default: 7)
  --sort=price|deal    price = low to high (default); deal = best % below median first
  --include-replica    Include REPLICA listings (default: exclude)
  --bundle-median      Use all priced listings for median (default: single-set ads only)
  --help               Show this help
`);
}

function formatUah(amount: number | null): string {
  if (amount == null) return "—";
  return `${amount.toLocaleString("uk-UA")} UAH`;
}

function formatPct(pct: number | null): string {
  if (pct == null) return "—";
  if (pct > 0) return `↓${pct}%`;
  if (pct < 0) return `↑${Math.abs(pct)}%`;
  return "median";
}

function truncate(text: string, max: number): string {
  const oneLine = text.replace(/\s+/g, " ").trim();
  if (oneLine.length <= max) return oneLine;
  return `${oneLine.slice(0, max - 1)}…`;
}

function printSnapshot(snapshot: LiveMarketSnapshot) {
  const { set, filters, summary } = snapshot;
  const title = set.nameEn
    ? `${set.setNumber} — ${set.nameEn}`
    : set.setNumber;

  console.log(`\n${title}`);
  if (set.imageUrl) {
    console.log(`Image: ${set.imageUrl}`);
  }

  console.log("\n--- Market (OLX UA, active listings) ---");
  console.log(
    `Active: last seen in last ${filters.activeDays} day(s) (since ${filters.activeSince.toISOString().slice(0, 10)})`
  );
  console.log(
    `Filters: authenticity ${filters.excludeReplica ? "ORIGINAL + UNKNOWN" : "all"}; median pool ${
      filters.singleSetOnlyForMedian ? "single-set ads only" : "all matched ads"
    }`
  );

  const confLabel =
    summary.confidence === "ok"
      ? "OK"
      : `LOW (${summary.pricedCompsForMedian} priced comp(s) for median — need ≥3)`;

  console.log(`Listings: ${summary.listingCount} (${summary.pricedListingCount} with price)`);
  console.log(`Median: ${formatUah(summary.median)}  Min: ${formatUah(summary.min)}`);
  console.log(`Confidence: ${confLabel}`);

  if (snapshot.listings.length === 0) {
    console.log("\nNo active listings for this set with current filters.\n");
    return;
  }

  console.log(`\n--- Listings (sort: ${snapshot.sort}) ---`);

  for (const row of snapshot.listings) {
    const bundle = row.isBundle ? ` bundle×${row.setLinkCount}` : "";
    const match = row.matchMethod;
    console.log(
      `${formatUah(row.price).padStart(14)}  ${formatPct(row.pctBelowMedian).padStart(8)}  ${row.condition}/${row.authenticity}  ${match}${bundle}`
    );
    console.log(`  ${truncate(row.title, 72)}`);
    console.log(`  ${row.url}`);
  }

  console.log("");
}

async function main() {
  const { flags, kv, position } = parseArgs(process.argv.slice(2));

  if (flags.has("help")) {
    printHelp();
    return;
  }

  const setNumber = position[0];
  if (!setNumber) {
    printHelp();
    throw new Error("Missing set number (e.g. 42154)");
  }

  const daysRaw = kv.get("days");
  const days = daysRaw ? Number(daysRaw) : undefined;
  if (daysRaw != null && (!Number.isFinite(days) || days! < 1)) {
    throw new Error("--days must be a positive number");
  }

  const sortRaw = kv.get("sort") ?? "price";
  let sort: LiveMarketSort = "price_asc";
  if (sortRaw === "deal") sort = "deal_desc";
  else if (sortRaw !== "price") {
    throw new Error("--sort must be price or deal");
  }

  let activeSince: Date | undefined;
  if (days != null) {
    activeSince = new Date();
    activeSince.setDate(activeSince.getDate() - days);
  }

  const snapshot = await getLiveMarket(setNumber, {
    activeSince,
    excludeReplica: !flags.has("include-replica"),
    singleSetOnlyForMedian: !flags.has("bundle-median"),
    sort,
  });

  printSnapshot(snapshot);
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });