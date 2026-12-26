-- AlterTable
ALTER TABLE "OidcAuthorizationCode" ADD COLUMN     "sid" TEXT;

-- CreateTable
CREATE TABLE "LoginSession" (
    "id" TEXT NOT NULL,
    "userId" INTEGER,
    "companyUserId" INTEGER,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "endedAt" TIMESTAMP(3),
    "contentRevision" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "LoginSession_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "LoginSession_one_owner_check" CHECK (num_nonnulls("userId", "companyUserId") = 1)
);

-- CreateIndex
CREATE INDEX "LoginSession_userId_idx" ON "LoginSession"("userId");

-- CreateIndex
CREATE INDEX "LoginSession_companyUserId_idx" ON "LoginSession"("companyUserId");

-- CreateIndex
CREATE INDEX "LoginSession_expiresAt_idx" ON "LoginSession"("expiresAt");

-- AddForeignKey
ALTER TABLE "LoginSession" ADD CONSTRAINT "LoginSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LoginSession" ADD CONSTRAINT "LoginSession_companyUserId_fkey" FOREIGN KEY ("companyUserId") REFERENCES "CompanyUser"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OidcAuthorizationCode" ADD CONSTRAINT "OidcAuthorizationCode_sid_fkey" FOREIGN KEY ("sid") REFERENCES "LoginSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- The release before this one ends the sessions of an account by counting up its sessionEpoch and knows of no login
-- session, so the database ends those too. This release never writes the column. Dropped together with it.
CREATE FUNCTION "endLoginSessionsOfAccount"() RETURNS trigger AS $$
BEGIN
    IF TG_TABLE_NAME = 'User' THEN
        UPDATE "LoginSession" SET "endedAt" = CURRENT_TIMESTAMP WHERE "userId" = NEW."id" AND "endedAt" IS NULL;
    ELSE
        UPDATE "LoginSession" SET "endedAt" = CURRENT_TIMESTAMP WHERE "companyUserId" = NEW."id" AND "endedAt" IS NULL;
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "User_sessionEpoch_ends_login_sessions"
AFTER UPDATE OF "sessionEpoch" ON "User"
FOR EACH ROW WHEN (OLD."sessionEpoch" IS DISTINCT FROM NEW."sessionEpoch")
EXECUTE FUNCTION "endLoginSessionsOfAccount"();

CREATE TRIGGER "CompanyUser_sessionEpoch_ends_login_sessions"
AFTER UPDATE OF "sessionEpoch" ON "CompanyUser"
FOR EACH ROW WHEN (OLD."sessionEpoch" IS DISTINCT FROM NEW."sessionEpoch")
EXECUTE FUNCTION "endLoginSessionsOfAccount"();
