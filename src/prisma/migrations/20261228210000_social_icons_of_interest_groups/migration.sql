-- AlterTable
ALTER TABLE "SocialIcons" ADD COLUMN     "interestGroupId" INTEGER;

-- CreateIndex
CREATE UNIQUE INDEX "SocialIcons_interestGroupId_key" ON "SocialIcons"("interestGroupId");

-- AddForeignKey
ALTER TABLE "SocialIcons" ADD CONSTRAINT "SocialIcons_interestGroupId_fkey" FOREIGN KEY ("interestGroupId") REFERENCES "InterestGroup"("id") ON DELETE CASCADE ON UPDATE CASCADE;
