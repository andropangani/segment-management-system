/*
  Warnings:

  - The values [DYNAMIC,STATIC] on the enum `SegmentType` will be removed. If these variants are still used in the database, this will fail.
  - A unique constraint covering the columns `[name]` on the table `Segment` will be added. If there are existing duplicate values, this will fail.
  - Changed the type of `field` on the `SegmentRule` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `operator` on the `SegmentRule` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.

*/
-- CreateEnum
CREATE TYPE "SegmentBehavior" AS ENUM ('DYNAMIC', 'STATIC');

-- CreateEnum
CREATE TYPE "RuleField" AS ENUM ('TOTAL_SPENT', 'LAST_TRANSACTION_DATE', 'COUNTRY', 'SEGMENT_TYPE');

-- CreateEnum
CREATE TYPE "RuleOperator" AS ENUM ('GT', 'LT', 'EQ', 'CONTAINS', 'IN_SEGMENT');

-- AlterEnum
BEGIN;
CREATE TYPE "SegmentType_new" AS ENUM ('VIP', 'ACTIVE', 'RISK_GROUP', 'NEW_USER', 'PROMOTIONAL');
ALTER TABLE "Segment" ALTER COLUMN "type" TYPE "SegmentType_new" USING ("type"::text::"SegmentType_new");
ALTER TYPE "SegmentType" RENAME TO "SegmentType_old";
ALTER TYPE "SegmentType_new" RENAME TO "SegmentType";
DROP TYPE "SegmentType_old";
COMMIT;

-- AlterTable
ALTER TABLE "Segment" ADD COLUMN     "behavior" "SegmentBehavior" NOT NULL DEFAULT 'DYNAMIC';

-- AlterTable
ALTER TABLE "SegmentRule" DROP COLUMN "field",
ADD COLUMN     "field" "RuleField" NOT NULL,
DROP COLUMN "operator",
ADD COLUMN     "operator" "RuleOperator" NOT NULL;

-- CreateTable
CREATE TABLE "Transaction" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "amount" DECIMAL(10,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'GEL',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Transaction_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Transaction_clientId_idx" ON "Transaction"("clientId");

-- CreateIndex
CREATE INDEX "Transaction_createdAt_idx" ON "Transaction"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Segment_name_key" ON "Segment"("name");

-- AddForeignKey
ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
