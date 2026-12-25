-- Each section is applied whole or not at all, and all of them can be applied again after a later one failed.

-- The authorization codes: every code names its login session. One without lived for two minutes, long ago.
BEGIN;
DELETE FROM "OidcAuthorizationCode" WHERE "sid" IS NULL;
ALTER TABLE "OidcAuthorizationCode" ALTER COLUMN "sid" SET NOT NULL;
COMMIT;

-- The accounts: a login session ends by its row, so sessionEpoch goes, after the triggers that stand on it.
BEGIN;
DROP TRIGGER IF EXISTS "CompanyUser_sessionEpoch_ends_login_sessions" ON "CompanyUser";
DROP TRIGGER IF EXISTS "User_sessionEpoch_ends_login_sessions" ON "User";
DROP FUNCTION IF EXISTS "endLoginSessionsOfAccount"();
ALTER TABLE "CompanyUser" DROP COLUMN IF EXISTS "sessionEpoch";
ALTER TABLE "User" DROP COLUMN IF EXISTS "sessionEpoch";
COMMIT;

-- The events with the special tag: a release from before the kinds told a presentation by the tag alone.
BEGIN;
UPDATE "Event" SET "kind" = 'COMPANY_PRESENTATION'
WHERE "kind" = 'ORDINARY' AND EXISTS (
    SELECT 1 FROM "EventTagEvent"
    JOIN "EventTag" ON "EventTag"."id" = "EventTagEvent"."tagId"
    WHERE "EventTagEvent"."eventId" = "Event"."id" AND "EventTag"."special" = 'COMPANY_PRESENTATION'
);
COMMIT;

-- The own channels of those presentations: that release put them under the channel of the ordinary events.
BEGIN;
UPDATE "NotificationChannel"
SET "parentId" = (SELECT "id" FROM "NotificationChannel" WHERE "eventKind" = 'COMPANY_PRESENTATION')
WHERE "parentId" = (SELECT "id" FROM "NotificationChannel" WHERE "special" = 'EVENT')
    AND "id" IN (SELECT "notificationChannelId" FROM "Event" WHERE "kind" = 'COMPANY_PRESENTATION');
COMMIT;

-- The special tag: the kind says it now. Its column stays, since the release before reads the tags by it.
BEGIN;
DELETE FROM "EventTagEvent" WHERE "tagId" IN (SELECT "id" FROM "EventTag" WHERE "special" IS NOT NULL);
DELETE FROM "EventTag" WHERE "special" IS NOT NULL;
COMMIT;

-- The unused company booleans. They go one by one, so that no table is held while the next is waited for.
BEGIN;
ALTER TABLE "Event" DROP COLUMN IF EXISTS "company";
COMMIT;
BEGIN;
ALTER TABLE "EventRegistration" DROP COLUMN IF EXISTS "company";
COMMIT;
