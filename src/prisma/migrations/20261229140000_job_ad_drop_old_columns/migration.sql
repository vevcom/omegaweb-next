-- Applied whole or not at all, and can be applied again after a try that failed.

-- The job ads: the kind of deadline and "archived" say what the two columns did, and every release that still
-- runs gives a new ad its apply link itself.
BEGIN;
DROP TRIGGER IF EXISTS "JobAd_without_apply_link_is_given_one" ON "JobAd";
DROP FUNCTION IF EXISTS "giveJobAdApplyLink"();
ALTER TABLE "JobAd" DROP COLUMN IF EXISTS "active";
ALTER TABLE "JobAd" DROP COLUMN IF EXISTS "rollingDueDate";
COMMIT;
