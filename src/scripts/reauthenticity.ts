import { prisma } from "../db/prisma.js";
import { classifyAuthenticity } from "../classifiers/authenticity-classifier.js";

function printStats(label: string, ads: { authenticity: string }[]) {
  const counts = {
    ORIGINAL: 0,
    REPLICA: 0,
    UNKNOWN: 0,
  };

  for (const ad of ads) {
    counts[ad.authenticity as keyof typeof counts]++;
  }

  console.log(label, {
    ...counts,
    TOTAL: ads.length,
  });
}

async function main() {
  const ads = await prisma.ad.findMany({
    select: {
      id: true,
      title: true,
      description: true,
      authenticity: true,
    },
  });

  printStats("Before re-authenticity:", ads);

  const idsByAuthenticity = {
    ORIGINAL: [] as string[],
    REPLICA: [] as string[],
    UNKNOWN: [] as string[],
  };

  const counts = {
    ORIGINAL: 0,
    REPLICA: 0,
    UNKNOWN: 0,
  };

  for (const ad of ads) {
    const authenticity = classifyAuthenticity(ad);

    counts[authenticity]++;

    if (authenticity !== ad.authenticity) {
      idsByAuthenticity[authenticity].push(ad.id);
    }
  }

  for (const authenticity of ["ORIGINAL", "REPLICA", "UNKNOWN"] as const) {
    const ids = idsByAuthenticity[authenticity];

    if (ids.length === 0) continue;

    await prisma.ad.updateMany({
      where: { id: { in: ids } },
      data: { authenticity },
    });
  }

  const updatedAds = await prisma.ad.findMany({
    select: { authenticity: true },
  });

  console.log("Re-authenticity complete:");
  printStats("After re-authenticity:", updatedAds);
}

main()
  .catch(console.error)
  .finally(async () => {
    await prisma.$disconnect();
  });
