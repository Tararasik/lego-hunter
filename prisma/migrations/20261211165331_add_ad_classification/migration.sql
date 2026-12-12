-- CreateEnum
CREATE TYPE "AdClassification" AS ENUM ('ORIGINAL', 'REPLICA', 'UNKNOWN');

-- AlterTable
ALTER TABLE "Ad" ADD COLUMN     "classification" "AdClassification" NOT NULL DEFAULT 'UNKNOWN';
