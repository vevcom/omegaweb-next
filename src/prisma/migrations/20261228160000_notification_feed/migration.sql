-- AlterTable
ALTER TABLE "NotificationMethod" ADD COLUMN     "feed" BOOLEAN NOT NULL DEFAULT false;

-- No notification from before the feed enters one. The default fills the rows there are, without rewriting them.
-- AlterTable
ALTER TABLE "Notification" ADD COLUMN     "feedDispatchStartedAt" TIMESTAMP(3),
ADD COLUMN     "feedDispatchedAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "Notification" ALTER COLUMN "feedDispatchedAt" DROP DEFAULT;

-- CreateTable
CREATE TABLE "FeedItem" (
    "userId" INTEGER NOT NULL,
    "notificationId" INTEGER NOT NULL,
    "seenAt" TIMESTAMP(3),

    CONSTRAINT "FeedItem_pkey" PRIMARY KEY ("userId","notificationId")
);

-- CreateIndex
CREATE INDEX "FeedItem_notificationId_idx" ON "FeedItem"("notificationId");

-- AddForeignKey
ALTER TABLE "FeedItem" ADD CONSTRAINT "FeedItem_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FeedItem" ADD CONSTRAINT "FeedItem_notificationId_fkey" FOREIGN KEY ("notificationId") REFERENCES "Notification"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- The manual channels and the events' own offer the feed, but those under the chat's, which does not. The
-- seeder gives the special channels what their code says.
WITH RECURSIVE "OfChat" AS (
    SELECT "id" FROM "NotificationChannel" WHERE "special" = 'CHAT'
    UNION
    SELECT "child"."id" FROM "NotificationChannel" "child" JOIN "OfChat" ON "child"."parentId" = "OfChat"."id"
)
UPDATE "NotificationMethod" SET "feed" = true
WHERE "id" IN (
    SELECT "availableMethodsId" FROM "NotificationChannel"
    WHERE "purpose" IN ('MANUAL', 'EVENT', 'EVENT_INFO', 'EVENT_GENERAL')
    AND "id" NOT IN (SELECT "id" FROM "OfChat")
);
