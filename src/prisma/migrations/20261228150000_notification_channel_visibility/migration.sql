-- Who has access to a manual channel. Those that exist get none, which is every user.
-- AlterTable
ALTER TABLE "NotificationChannel" ADD COLUMN     "visibilityId" INTEGER;

-- CreateIndex
CREATE UNIQUE INDEX "NotificationChannel_visibilityId_key" ON "NotificationChannel"("visibilityId");

-- AddForeignKey
ALTER TABLE "NotificationChannel" ADD CONSTRAINT "NotificationChannel_visibilityId_fkey" FOREIGN KEY ("visibilityId") REFERENCES "Visibility"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
