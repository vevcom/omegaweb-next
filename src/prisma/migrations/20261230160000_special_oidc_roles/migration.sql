-- AlterEnum
ALTER TYPE "Permission" ADD VALUE 'STATUS_ADMIN';

-- CreateEnum
CREATE TYPE "SpecialOidcRole" AS ENUM ('STATUS_READ_DETAILS', 'STATUS_WRITE_NOTICES');

-- AlterTable
ALTER TABLE "OidcRole" ADD COLUMN     "special" "SpecialOidcRole";

-- CreateIndex
CREATE UNIQUE INDEX "OidcRole_special_key" ON "OidcRole"("special");
