-- CreateEnum
CREATE TYPE "DotEventReason" AS ENUM ('NO_SHOW', 'LATE_DEREGISTRATION', 'LATE_ARRIVAL', 'BEHAVIOUR');

-- AlterTable
ALTER TABLE "Dot" ADD COLUMN     "eventId" INTEGER,
ADD COLUMN     "eventReason" "DotEventReason";

-- CreateIndex
CREATE INDEX "Dot_eventId_idx" ON "Dot"("eventId");

-- AddForeignKey
ALTER TABLE "Dot" ADD CONSTRAINT "Dot_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE SET NULL ON UPDATE CASCADE;

