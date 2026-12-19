-- Replace enum (Postgres versions without ALTER TYPE ... DROP VALUE).
CREATE TYPE "AdListingKind_new" AS ENUM (
  'FULL_KIT',
  'ACCESSORY',
  'BOX_ONLY',
  'INSTRUCTIONS_ONLY',
  'PART',
  'PARTS_BY_WEIGHT',
  'LOT'
);

ALTER TABLE "Ad" ALTER COLUMN "listingKind" DROP DEFAULT;
ALTER TABLE "Ad"
  ALTER COLUMN "listingKind" TYPE "AdListingKind_new"
  USING ("listingKind"::text::"AdListingKind_new");

DROP TYPE "AdListingKind";
ALTER TYPE "AdListingKind_new" RENAME TO "AdListingKind";
ALTER TABLE "Ad" ALTER COLUMN "listingKind" SET DEFAULT 'FULL_KIT';