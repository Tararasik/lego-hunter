import { prisma } from "../db/prisma.js";
import {
  FULL_SYNC_SEARCH_QUERIES,
  runFullSync,
  runFullSyncQueries,
} from "../services/ingest.js";
import { printSyncReport } from "../services/sync-report.js";
import { olxListingSource } from "../sources/olx.js";

// Override with a single query: OLX_QUERY="лего технік"
const singleQuery = process.env.OLX_QUERY;

try {
  const stats = singleQuery
    ? await runFullSync(olxListingSource, { query: singleQuery })
    : await runFullSyncQueries(olxListingSource, FULL_SYNC_SEARCH_QUERIES);

  console.log("\nFull sync complete:", stats);
  await printSyncReport();
} catch (error) {
  console.error("Full sync failed:", error);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}