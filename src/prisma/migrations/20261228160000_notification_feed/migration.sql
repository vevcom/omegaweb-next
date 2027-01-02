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

-- Every channel offers the feed but the chat's and those under it. The seeder says so of the special ones too, but
-- it runs after the migrations, and what a channel offers decides what a subscription to it gets below.
WITH RECURSIVE "OfChat" AS (
    SELECT "id" FROM "NotificationChannel" WHERE "special" = 'CHAT'
    UNION
    SELECT "child"."id" FROM "NotificationChannel" "child" JOIN "OfChat" ON "child"."parentId" = "OfChat"."id"
)
UPDATE "NotificationMethod" SET "feed" = true
WHERE "id" IN (
    SELECT "availableMethodsId" FROM "NotificationChannel"
    WHERE "purpose" IN ('SPECIAL', 'MANUAL', 'EVENT', 'EVENT_INFO', 'EVENT_GENERAL')
    AND "id" NOT IN (SELECT "id" FROM "OfChat")
);

-- Those with a subscription to ROOT get the feed beside what they have.
UPDATE "NotificationMethod" SET "feed" = true
WHERE "id" IN (
    SELECT "subscription"."methodsId" FROM "NotificationSubscription" "subscription"
    JOIN "NotificationChannel" "channel" ON "channel"."id" = "subscription"."channelId"
    WHERE "channel"."special" = 'ROOT'
);

-- The others get the one a new user gets, see notificationMethods in services/notifications/constants.ts.
WITH "NewSubscription" AS (
    SELECT
        "User"."id" AS "userId",
        "root"."id" AS "channelId",
        nextval(pg_get_serial_sequence('"NotificationMethod"', 'id')) AS "methodsId"
    FROM "User"
    JOIN "NotificationChannel" "root" ON "root"."special" = 'ROOT'
    WHERE NOT EXISTS (
        SELECT 1 FROM "NotificationSubscription" "subscription"
        WHERE "subscription"."userId" = "User"."id" AND "subscription"."channelId" = "root"."id"
    )
),
"NewMethods" AS (
    INSERT INTO "NotificationMethod" ("id", "email", "emailWeekly", "push", "feed")
    SELECT "methodsId", false, false, false, true FROM "NewSubscription"
)
INSERT INTO "NotificationSubscription" ("userId", "channelId", "methodsId", "updatedAt")
SELECT "userId", "channelId", "methodsId", CURRENT_TIMESTAMP FROM "NewSubscription"
ON CONFLICT ("userId", "channelId") DO NOTHING;

-- On the other channels, one who has any method on is taken to want the feed too, where it is offered, and one
-- who has turned every method off to want none.
UPDATE "NotificationMethod" "methods"
SET "feed" = "available"."feed" AND ("methods"."email" OR "methods"."emailWeekly" OR "methods"."push")
FROM "NotificationSubscription" "subscription"
JOIN "NotificationChannel" "channel" ON "channel"."id" = "subscription"."channelId"
JOIN "NotificationMethod" "available" ON "available"."id" = "channel"."availableMethodsId"
WHERE "subscription"."methodsId" = "methods"."id"
AND "channel"."special" IS DISTINCT FROM 'ROOT';
