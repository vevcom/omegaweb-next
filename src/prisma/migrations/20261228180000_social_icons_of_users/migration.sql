-- AlterTable
ALTER TABLE "SocialIcons" ADD COLUMN     "userId" INTEGER;

-- CreateIndex
CREATE UNIQUE INDEX "SocialIcons_userId_key" ON "SocialIcons"("userId");

-- AddForeignKey
ALTER TABLE "SocialIcons" ADD CONSTRAINT "SocialIcons_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
