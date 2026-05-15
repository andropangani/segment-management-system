/*
  Warnings:

  - Changed the type of `type` on the `Outbox` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.

*/
-- CreateEnum
CREATE TYPE "DeltaType" AS ENUM ('TRANSACTION_RECEIVED', 'SEGMENT_UPDATED');

-- AlterTable
ALTER TABLE "Outbox" DROP COLUMN "type",
ADD COLUMN     "type" "DeltaType" NOT NULL;
