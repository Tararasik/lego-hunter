import { readFileSync } from "node:fs";
import { prisma } from "../../src/db/prisma.js";
import {
  checklistStorageKey,
  collectedCountsToStorageJson,
} from "../web/checklist-storage.js";
import {
  importExternalChecklist,
  normalizeExternalSetNumber,
  parseExternalChecklistEntries,
} from "../web/import-brickset-checklist.js";
import { getLegoSetPartsSnapshot } from "../server/lego-set-parts.js";

async function main() {
  const path = process.argv[2];
  if (!path) {
    console.error(
      "Usage: npm run convert:checklist -- <export.json>\n" +
        "Prints localStorage.setItem(...) lines for each kit in the file."
    );
    process.exitCode = 1;
    return;
  }

  const raw: unknown = JSON.parse(readFileSync(path, "utf8"));
  const entries = parseExternalChecklistEntries(raw);

  if (entries.length === 0) {
    console.error("No checklist entries found in JSON");
    process.exitCode = 1;
    return;
  }

  console.log(`Found ${entries.length} kit(s) after merging duplicates.\n`);

  for (const entry of entries) {
    const setNumber = normalizeExternalSetNumber(entry.brickset.setNumber);
    const withFound = entry.brickParts.filter(
      (p) => (Number(p.found) || 0) > 0
    );

    console.log(
      `// ${setNumber} — ${entry.brickset.name ?? "?"} — ${withFound.length} export lines with found > 0 (${withFound.filter((p) => p.hideFlag).length} hideFlag)`
    );

    if (withFound.length === 0) {
      console.log("// (skipped — no progress in export)\n");
      continue;
    }

    const snapshot = await getLegoSetPartsSnapshot(setNumber);
    const result = importExternalChecklist(
      [entry],
      snapshot.lines,
      setNumber,
      {}
    );

    const storageKey = checklistStorageKey(setNumber);
    const value = collectedCountsToStorageJson(result.counts);

    console.log(
      `localStorage.setItem(${JSON.stringify(storageKey)}, ${JSON.stringify(value)});`
    );
    console.log(
      `// matched ${result.matchedLines} lines, unmatched ${result.unmatched.length}\n`
    );

    if (result.unmatched.length > 0 && result.unmatched.length <= 15) {
      for (const row of result.unmatched) {
        console.log(
          `//   ? ${row.partNumber} ${row.colorName} found=${row.found} element=${row.elementId ?? "-"}`
        );
      }
      console.log();
    }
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