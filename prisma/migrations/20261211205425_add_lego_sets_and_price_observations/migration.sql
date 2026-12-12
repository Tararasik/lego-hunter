-- CreateTable
CREATE TABLE "LegoSet" (
    "id" TEXT NOT NULL,
    "setNumber" TEXT NOT NULL,
    "nameEn" TEXT,
    "nameUk" TEXT,
    "pieces" INTEGER,
    "year" INTEGER,
    "theme" TEXT,

    CONSTRAINT "LegoSet_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AdSet" (
    "id" TEXT NOT NULL,
    "adId" TEXT NOT NULL,
    "legoSetId" TEXT NOT NULL,

    CONSTRAINT "AdSet_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PriceObservation" (
    "id" TEXT NOT NULL,
    "adSetId" TEXT NOT NULL,
    "price" INTEGER NOT NULL,
    "observedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PriceObservation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "LegoSet_setNumber_key" ON "LegoSet"("setNumber");

-- CreateIndex
CREATE INDEX "AdSet_legoSetId_idx" ON "AdSet"("legoSetId");

-- CreateIndex
CREATE UNIQUE INDEX "AdSet_adId_legoSetId_key" ON "AdSet"("adId", "legoSetId");

-- CreateIndex
CREATE INDEX "PriceObservation_adSetId_observedAt_idx" ON "PriceObservation"("adSetId", "observedAt");

-- AddForeignKey
ALTER TABLE "AdSet" ADD CONSTRAINT "AdSet_adId_fkey" FOREIGN KEY ("adId") REFERENCES "Ad"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdSet" ADD CONSTRAINT "AdSet_legoSetId_fkey" FOREIGN KEY ("legoSetId") REFERENCES "LegoSet"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PriceObservation" ADD CONSTRAINT "PriceObservation_adSetId_fkey" FOREIGN KEY ("adSetId") REFERENCES "AdSet"("id") ON DELETE CASCADE ON UPDATE CASCADE;
