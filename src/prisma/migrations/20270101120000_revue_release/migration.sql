-- AlterTable
ALTER TABLE "Revue" ADD COLUMN     "releaseTime" TIMESTAMP(3),
ADD COLUMN     "teaserArticleId" INTEGER,
ADD COLUMN     "themeSecret" BOOLEAN NOT NULL DEFAULT true;

-- Every revue is released, as of when it was made, but the one of the highest year, which has no release time.
UPDATE "Revue"
SET "releaseTime" = "createdAt"
WHERE "year" < (SELECT MAX("year") FROM "Revue");

-- Each revue gets an empty teaser, which is found again by the name of its cover image.
INSERT INTO "CmsImage" ("name", "updatedAt")
SELECT 'revue_teaser_cover_' || "id", CURRENT_TIMESTAMP FROM "Revue";

INSERT INTO "Article" ("name", "coverImageId", "updatedAt")
SELECT 'Teaser', "CmsImage"."id", CURRENT_TIMESTAMP
FROM "Revue"
JOIN "CmsImage" ON "CmsImage"."name" = 'revue_teaser_cover_' || "Revue"."id";

UPDATE "Revue"
SET "teaserArticleId" = "Article"."id"
FROM "Article"
JOIN "CmsImage" ON "CmsImage"."id" = "Article"."coverImageId"
WHERE "CmsImage"."name" = 'revue_teaser_cover_' || "Revue"."id";

-- CreateIndex
CREATE UNIQUE INDEX "Revue_teaserArticleId_key" ON "Revue"("teaserArticleId");

-- AddForeignKey
ALTER TABLE "Revue" ADD CONSTRAINT "Revue_teaserArticleId_fkey" FOREIGN KEY ("teaserArticleId") REFERENCES "Article"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
