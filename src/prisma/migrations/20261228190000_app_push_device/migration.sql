-- CreateEnum
CREATE TYPE "AppPlatform" AS ENUM ('IOS', 'ANDROID');

-- CreateTable
CREATE TABLE "AppPushDevice" (
    "id" SERIAL NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "userId" INTEGER NOT NULL,
    "site" TEXT NOT NULL,
    "platform" "AppPlatform" NOT NULL,
    "token" TEXT NOT NULL,

    CONSTRAINT "AppPushDevice_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AppPushDevice_token_key" ON "AppPushDevice"("token");

-- CreateIndex
CREATE INDEX "AppPushDevice_userId_idx" ON "AppPushDevice"("userId");

-- AddForeignKey
ALTER TABLE "AppPushDevice" ADD CONSTRAINT "AppPushDevice_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
