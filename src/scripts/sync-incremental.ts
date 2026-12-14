import { prisma } from "../db/prisma.js";
import { DEFAULT_SEARCH_QUERY, runIncrementalSync } from "../services/ingest.js";
import { olxListingSource } from "../sources/olx.js";

// Single query only. Stop-on-known is wrong for discovering all new ads when switching
// query strings — see FULL_SYNC_SEARCH_QUERIES comment in services/ingest.ts.
const query = process.env.OLX_QUERY ?? DEFAULT_SEARCH_QUERY;

try {
  const stats = await runIncrementalSync(olxListingSource, { query });
  console.log("Incremental sync complete:", stats);
} catch (error) {
  console.error("Incremental sync failed:", error);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}