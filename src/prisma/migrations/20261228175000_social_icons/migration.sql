-- CreateEnum
CREATE TYPE "SpecialSocialIcons" AS ENUM ('FRONTPAGE_FOOTER');

-- CreateTable
CREATE TABLE "SocialIcons" (
    "id" SERIAL NOT NULL,
    "special" "SpecialSocialIcons",
    "x" TEXT,
    "facebook" TEXT,
    "instagram" TEXT,
    "linkedin" TEXT,
    "github" TEXT,
    "strava" TEXT,

    CONSTRAINT "SocialIcons_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "SocialIcons_special_key" ON "SocialIcons"("special");
