import { prisma } from "../../src/db/prisma.js";
import { normalizeSetNumberParam } from "../../src/server/market-query.js";
import { getLegoSetPartsSnapshot } from "../server/lego-set-parts.js";

async function main() {
  const args = process.argv.slice(2).filter((arg) => arg !== "--refresh");
  const forceRefresh = process.argv.includes("--refresh");

  if (args.length === 0) {
    console.error(
      "Usage: npm run cache:set-parts -- [--refresh] <setNumber> [setNumber...]"
    );
    process.exitCode = 1;
    return;
  }

  for (const raw of args) {
    const setNumber = normalizeSetNumberParam(raw);
    const snapshot = await getLegoSetPartsSnapshot(setNumber, { forceRefresh });
    const required = snapshot.lines.filter((line) => !line.isSpare);

    console.log(
      `${snapshot.setNumber}: ${required.length} required lines, ${required.reduce((n, l) => n + l.quantity, 0)} pcs` +
        ` (cached ${snapshot.fromCache ? "hit" : "refreshed"}, Rebrickable ${snapshot.rebrickableSetNum})`
    );
  }
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });