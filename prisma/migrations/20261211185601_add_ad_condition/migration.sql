-- CreateEnum
CREATE TYPE "AdCondition" AS ENUM ('NEW', 'USED', 'UNKNOWN');

-- AlterTable
ALTER TABLE "Ad" ADD COLUMN     "condition" "AdCondition" NOT NULL DEFAULT 'UNKNOWN';
