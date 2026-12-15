-- Safe if the column was already added with DEFAULT 'UNKNOWN'.
ALTER TABLE "Ad" ALTER COLUMN "listingKind" SET DEFAULT 'FULL_KIT';

UPDATE "Ad"
SET "listingKind" = 'FULL_KIT'
WHERE "listingKind" = 'UNKNOWN';