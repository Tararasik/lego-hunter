import { prisma } from "../db/prisma.js";
import { DEFAULT_SEARCH_QUERY, runFullSync } from "../services/ingest.js";
import { olxListingSource } from "../sources/olx.js";

const query = process.env.OLX_QUERY ?? DEFAULT_SEARCH_QUERY;

try {
  const stats = await runFullSync(olxListingSource, { query });
  console.log("Full sync complete:", stats);
} catch (error) {
  console.error("Full sync failed:", error);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}