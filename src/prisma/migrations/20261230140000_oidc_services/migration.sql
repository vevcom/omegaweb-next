-- AlterEnum
ALTER TYPE "Permission" ADD VALUE 'OIDC_ADMIN';

-- CreateTable
CREATE TABLE "OidcService" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "redirectUris" TEXT[],
    "scopes" TEXT[],
    "secretHash" TEXT,

    CONSTRAINT "OidcService_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "OidcService_clientId_key" ON "OidcService"("clientId");
