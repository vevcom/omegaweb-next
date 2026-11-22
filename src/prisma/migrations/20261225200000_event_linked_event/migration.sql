-- AlterTable
ALTER TABLE "Event" ADD COLUMN     "linkedEventId" INTEGER;

-- CreateIndex
CREATE UNIQUE INDEX "Event_linkedEventId_key" ON "Event"("linkedEventId");

-- AddForeignKey
ALTER TABLE "Event" ADD CONSTRAINT "Event_linkedEventId_fkey" FOREIGN KEY ("linkedEventId") REFERENCES "Event"("id") ON DELETE SET NULL ON UPDATE CASCADE;

