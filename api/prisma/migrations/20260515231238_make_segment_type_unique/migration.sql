/*
  Warnings:

  - A unique constraint covering the columns `[type]` on the table `Segment` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateIndex
CREATE UNIQUE INDEX "Segment_type_key" ON "Segment"("type");
