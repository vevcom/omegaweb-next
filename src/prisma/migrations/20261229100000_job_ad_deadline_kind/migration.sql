-- CreateEnum
CREATE TYPE "JobAdDeadlineKind" AS ENUM ('DATE', 'AS_SOON_AS_POSSIBLE', 'ROLLING');

-- AlterEnum
ALTER TYPE "JobType" ADD VALUE 'SUMMER_JOB';

-- "active" and "rollingDueDate" stay for the release before this one, and are dropped in a later release.
-- AlterTable
ALTER TABLE "JobAd" ADD COLUMN     "applyLinkId" INTEGER,
ADD COLUMN     "archived" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "deadlineKind" "JobAdDeadlineKind" NOT NULL DEFAULT 'DATE',
ADD COLUMN     "lastActiveDay" TIMESTAMP(3);

-- An ad with neither a deadline nor the rolling mark was open until someone turned it off, which is what
-- the rolling kind without a last active day is. A deadline on a rolling ad never closed it, so it does
-- not become the last active day.
UPDATE "JobAd" SET
    "archived" = NOT "active",
    "deadlineKind" = CASE
        WHEN "rollingDueDate" OR "applicationDeadline" IS NULL THEN 'ROLLING'::"JobAdDeadlineKind"
        ELSE 'DATE'::"JobAdDeadlineKind"
    END;

-- Every ad gets an apply link of its own, with no address yet, as a new ad does.
INSERT INTO "CmsLink" ("name", "text", "url", "updatedAt")
SELECT 'jobAdApplyLink-' || "id", 'Søk på stillingen', '', CURRENT_TIMESTAMP
FROM "JobAd";

UPDATE "JobAd" AS job_ad
SET "applyLinkId" = link."id"
FROM "CmsLink" AS link
WHERE link."name" = 'jobAdApplyLink-' || job_ad."id";

-- AlterTable
ALTER TABLE "JobAd" ALTER COLUMN "applyLinkId" SET NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "JobAd_applyLinkId_key" ON "JobAd"("applyLinkId");

-- AddForeignKey
ALTER TABLE "JobAd" ADD CONSTRAINT "JobAd_applyLinkId_fkey" FOREIGN KEY ("applyLinkId") REFERENCES "CmsLink"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- The release before gives an ad no apply link, so the database does. Dropped together with "active" and "rollingDueDate".
CREATE FUNCTION "giveJobAdApplyLink"() RETURNS trigger AS $$
BEGIN
    INSERT INTO "CmsLink" ("name", "text", "url", "updatedAt")
    VALUES ('jobAdApplyLink-' || NEW."id", 'Søk på stillingen', '', CURRENT_TIMESTAMP)
    RETURNING "id" INTO NEW."applyLinkId";
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "JobAd_without_apply_link_is_given_one"
BEFORE INSERT ON "JobAd"
FOR EACH ROW WHEN (NEW."applyLinkId" IS NULL)
EXECUTE FUNCTION "giveJobAdApplyLink"();
