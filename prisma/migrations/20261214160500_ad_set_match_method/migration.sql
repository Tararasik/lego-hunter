-- CreateEnum
CREATE TYPE "SetMatchMethod" AS ENUM ('SET_NUMBER', 'ALIAS', 'NAME');

-- AlterTable
ALTER TABLE "AdSet" ADD COLUMN "matchMethod" "SetMatchMethod" NOT NULL DEFAULT 'SET_NUMBER';

-- CreateIndex
CREATE INDEX "AdSet_matchMethod_idx" ON "AdSet"("matchMethod");