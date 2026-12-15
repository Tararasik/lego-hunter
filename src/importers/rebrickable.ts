import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "csv-parse/sync";
import { prisma } from "../db/prisma.js";

interface SetRow {
  set_num: string;
  name: string;
  year: string;
  theme_id: string;
  num_parts: string;
  img_url: string;
}

interface ThemeRow {
  id: string;
  name: string;
}

function readCsv<T>(filename: string): T[] {
  const path = join(process.cwd(), "data/rebrickable", filename);
  const content = readFileSync(path, "utf-8");

  return parse(content, {
    columns: true,
    bom: true,
    skip_empty_lines: true,
    trim: true,
  }) as T[];
}

function parseNumber(value: string): number | null {
  if (!value) return null;

  const number = Number(value);
  return Number.isInteger(number) ? number : null;
}

async function main() {
  const sets = readCsv<SetRow>("sets.csv");
  const themes = readCsv<ThemeRow>("themes.csv");

  const TECHNIC_THEME_IDS = new Set([
    "1",
    "3",
    "4",
    "16",
    "17",
    "18",
    "19",
    "20",
    "21",
  ]);

  const themeMap = new Map(themes.map((theme) => [theme.id, theme.name]));
  const technicSets = sets.filter((set) => TECHNIC_THEME_IDS.has(set.theme_id));

  console.log(`Themes found: ${themes.length}`);
  console.log(`Sets found: ${sets.length}`);
  console.log(`Technic sets found: ${technicSets.length}`);

  const batchSize = 20;

  // Upsert only — do not deleteAll: OLX sync links ads via AdSet → LegoSet.

  for (let i = 0; i < technicSets.length; i += batchSize) {
    const batch = technicSets.slice(i, i + batchSize);

    await Promise.all(
      batch.map((set) => {
        const setNumber = set.set_num.replace(/-1$/, "");
        const data = {
          setNumber,
          nameEn: set.name || null,
          year: parseNumber(set.year),
          pieces: parseNumber(set.num_parts),
          imageUrl: set.img_url || null,
          theme: themeMap.get(set.theme_id) ?? null,
        };

        return prisma.legoSet.upsert({
          where: { setNumber },
          update: data,
          create: data,
        });
      })
    );

    console.log(
      `Imported: ${Math.min(i + batchSize, technicSets.length)} / ${
        technicSets.length
      }`
    );
  }
}

main()
  .catch((error: unknown) => {
    console.error("Import failed:");
    if (error && typeof error === "object" && "code" in error) {
      const e = error as { code?: string; message?: string };
      console.error(`  code: ${e.code ?? "(none)"}`);
      console.error(`  message: ${e.message ?? String(error)}`);
    } else {
      console.error(error);
    }
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
