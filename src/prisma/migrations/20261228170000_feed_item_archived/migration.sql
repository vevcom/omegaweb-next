-- AlterTable
ALTER TABLE "FeedItem" ADD COLUMN     "archivedAt" TIMESTAMP(3);

-- An archived item is seen.
ALTER TABLE "FeedItem" ADD CONSTRAINT "FeedItem_archived_seen_check" CHECK (
    "archivedAt" IS NULL OR "seenAt" IS NOT NULL
);
