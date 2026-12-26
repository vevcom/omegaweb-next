-- CreateEnum
CREATE TYPE "JobAdDeadlineKind" AS ENUM ('DATE', 'AS_SOON_AS_POSSIBLE', 'ROLLING');

-- AlterEnum
ALTER TYPE "JobType" ADD VALUE 'SUMMER_JOB';

-- "active" and "rollingDueDate" stay for the release before this one, and are dropped in a later release.
-- AlterTable
ALTER TABLE "JobAd" ADD COLUMN     "applyLink" TEXT,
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
