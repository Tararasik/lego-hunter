-- AlterEnum
ALTER TYPE "AdClassification" RENAME TO "AdAuthenticity";

-- AlterTable
ALTER TABLE "Ad" RENAME COLUMN "classification" TO "authenticity";
