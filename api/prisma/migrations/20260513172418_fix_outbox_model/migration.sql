/*
  Warnings:

  - Changed the type of `type` on the `Outbox` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.

*/
-- CreateEnum
CREATE TYPE "OutBoxType" AS ENUM ('TRANSACTION_RECEIVED', 'SEGMENT_UPDATED', 'PROFILE_UPDATED');

-- AlterTable
ALTER TABLE "Outbox" DROP COLUMN "type",
ADD COLUMN     "type" "OutBoxType" NOT NULL;

-- DropEnum
DROP TYPE "OutboxType";
