-- AlterEnum
ALTER TYPE "SpecialNotificationChannel" ADD VALUE 'NEW_RELEASE';

-- CreateTable
CREATE TABLE "AnnouncedVersion" (
    "version" TEXT NOT NULL,
    "releasedAt" TIMESTAMP(3) NOT NULL,
    "recordedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AnnouncedVersion_pkey" PRIMARY KEY ("version")
);
