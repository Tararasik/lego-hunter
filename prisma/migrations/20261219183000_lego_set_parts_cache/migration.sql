-- CreateTable
CREATE TABLE "LegoSetPartsCache" (
    "legoSetId" TEXT NOT NULL,
    "rebrickableSetNum" TEXT NOT NULL,
    "fetchedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LegoSetPartsCache_pkey" PRIMARY KEY ("legoSetId")
);

-- CreateTable
CREATE TABLE "LegoSetPartsCacheLine" (
    "id" TEXT NOT NULL,
    "legoSetId" TEXT NOT NULL,
    "rebrickableInvPartId" INTEGER NOT NULL,
    "partNum" TEXT NOT NULL,
    "colorId" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL,
    "isSpare" BOOLEAN NOT NULL,
    "partName" TEXT NOT NULL,
    "colorName" TEXT NOT NULL,
    "colorRgb" TEXT,
    "imgUrl" TEXT,
    "elementId" TEXT,

    CONSTRAINT "LegoSetPartsCacheLine_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "LegoSetPartsCacheLine_legoSetId_isSpare_idx" ON "LegoSetPartsCacheLine"("legoSetId", "isSpare");

-- CreateIndex
CREATE UNIQUE INDEX "LegoSetPartsCacheLine_legoSetId_rebrickableInvPartId_key" ON "LegoSetPartsCacheLine"("legoSetId", "rebrickableInvPartId");

-- AddForeignKey
ALTER TABLE "LegoSetPartsCache" ADD CONSTRAINT "LegoSetPartsCache_legoSetId_fkey" FOREIGN KEY ("legoSetId") REFERENCES "LegoSet"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LegoSetPartsCacheLine" ADD CONSTRAINT "LegoSetPartsCacheLine_legoSetId_fkey" FOREIGN KEY ("legoSetId") REFERENCES "LegoSetPartsCache"("legoSetId") ON DELETE CASCADE ON UPDATE CASCADE;