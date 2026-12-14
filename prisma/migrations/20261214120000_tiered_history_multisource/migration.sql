-- CreateEnum
CREATE TYPE "AdSource" AS ENUM ('OLX');

-- AlterTable: multi-source identity + lastSeenAt
ALTER TABLE "Ad" ADD COLUMN "source" "AdSource" NOT NULL DEFAULT 'OLX';
ALTER TABLE "Ad" ADD COLUMN "externalId" TEXT;
ALTER TABLE "Ad" ADD COLUMN "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

UPDATE "Ad" SET "externalId" = "olxId";

ALTER TABLE "Ad" ALTER COLUMN "externalId" SET NOT NULL;

DROP INDEX "Ad_olxId_key";

ALTER TABLE "Ad" DROP COLUMN "olxId";

CREATE UNIQUE INDEX "Ad_source_externalId_key" ON "Ad"("source", "externalId");

-- DropTable
DROP TABLE "PriceObservation";

-- CreateTable
CREATE TABLE "AdPriceChange" (
    "id" TEXT NOT NULL,
    "adId" TEXT NOT NULL,
    "price" INTEGER,
    "observedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AdPriceChange_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SetWeeklyStats" (
    "id" TEXT NOT NULL,
    "legoSetId" TEXT NOT NULL,
    "weekStart" TIMESTAMP(3) NOT NULL,
    "adCount" INTEGER NOT NULL,
    "medianPrice" INTEGER,
    "minPrice" INTEGER,
    "maxPrice" INTEGER,

    CONSTRAINT "SetWeeklyStats_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "AdPriceChange_adId_observedAt_idx" ON "AdPriceChange"("adId", "observedAt");

CREATE INDEX "SetWeeklyStats_legoSetId_weekStart_idx" ON "SetWeeklyStats"("legoSetId", "weekStart");

CREATE UNIQUE INDEX "SetWeeklyStats_legoSetId_weekStart_key" ON "SetWeeklyStats"("legoSetId", "weekStart");

ALTER TABLE "AdPriceChange" ADD CONSTRAINT "AdPriceChange_adId_fkey" FOREIGN KEY ("adId") REFERENCES "Ad"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "SetWeeklyStats" ADD CONSTRAINT "SetWeeklyStats_legoSetId_fkey" FOREIGN KEY ("legoSetId") REFERENCES "LegoSet"("id") ON DELETE CASCADE ON UPDATE CASCADE;