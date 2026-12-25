-- Each section is applied whole or not at all, and all of them can be applied again after a later one failed.

-- The authorization codes: whose a code is, its login session says. The users are locked first, as a deletion of a
-- user locks them before its codes.
BEGIN;
LOCK TABLE "User" IN ACCESS EXCLUSIVE MODE;
ALTER TABLE "OidcAuthorizationCode" DROP CONSTRAINT IF EXISTS "OidcAuthorizationCode_userId_fkey";
ALTER TABLE "OidcAuthorizationCode" DROP COLUMN IF EXISTS "userId";
COMMIT;

-- The tags: the column marked the special tag, which is gone.
BEGIN;
DROP INDEX IF EXISTS "EventTag_special_key";
ALTER TABLE "EventTag" DROP COLUMN IF EXISTS "special";
DROP TYPE IF EXISTS "SpecialEventTags";
COMMIT;
