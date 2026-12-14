import { prisma } from "./db/prisma.js";
import { fetchAllAds } from "./olx/client.js";
import { mapOlxAd } from "./olx/mapper.js";

const query = "lego technic";

try {
  console.log("Fetching ads from OLX...");

  const ads = await fetchAllAds(query);

  if (ads.length === 0) {
    throw new Error("OLX returned no ads. Database was not changed.");
  }

  console.log(`Fetched: ${ads.length}`);

  const mappedAds = ads.map(mapOlxAd);

  console.log(
    mappedAds.reduce(
      (counts, ad) => {
        counts[ad.authenticity]++;
        return counts;
      },
      { ORIGINAL: 0, REPLICA: 0, UNKNOWN: 0 }
    )
  );

  // const BATCH_SIZE = 20;

  // for (let i = 0; i < mappedAds.length; i += BATCH_SIZE) {
  //   const batch = mappedAds.slice(i, i + BATCH_SIZE);

  //   await Promise.all(
  //     batch.map((ad) =>
  //       prisma.ad.upsert({
  //         where: {
  //           source_externalId: { source: "OLX", externalId: ad.externalId },
  //         },
  //         update: ad,
  //         create: ad,
  //       })
  //     )
  //   );

  //   console.log(
  //     `Saved: ${Math.min(i + BATCH_SIZE, mappedAds.length)} / ${
  //       mappedAds.length
  //     }`
  //   );
  // }

  // const counts = await prisma.ad.groupBy({
  //   by: ["authenticity"],
  //   _count: true,
  // });

  // console.log("Authenticity:", counts);
} catch (error) {
  console.error("Error:", error);
} finally {
  await prisma.$disconnect();
}
