-- CreateEnum
CREATE TYPE "AdListingKind" AS ENUM (
  'UNKNOWN',
  'FULL_KIT',
  'ACCESSORY',
  'BOX_ONLY',
  'INSTRUCTIONS_ONLY',
  'PART',
  'PARTS_BY_WEIGHT',
  'LOT'
);

-- AlterTable
ALTER TABLE "Ad" ADD COLUMN "listingKind" "AdListingKind" NOT NULL DEFAULT 'FULL_KIT';