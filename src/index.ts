import { prisma } from "./db/prisma.js";
import {
  FULL_SYNC_SEARCH_QUERIES,
  runFullSync,
  runFullSyncQueries,
} from "./services/ingest.js";
import { olxListingSource } from "./sources/olx.js";

const singleQuery = process.env.OLX_QUERY;

try {
  const stats = singleQuery
    ? await runFullSync(olxListingSource, { query: singleQuery })
    : await runFullSyncQueries(olxListingSource, FULL_SYNC_SEARCH_QUERIES);
  console.log("Sync complete:", stats);
} catch (error) {
  console.error("Error:", error);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}