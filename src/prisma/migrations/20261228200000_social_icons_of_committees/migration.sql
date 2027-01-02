-- AlterTable
ALTER TABLE "SocialIcons" ADD COLUMN     "committeeId" INTEGER;

-- CreateIndex
CREATE UNIQUE INDEX "SocialIcons_committeeId_key" ON "SocialIcons"("committeeId");

-- AddForeignKey
ALTER TABLE "SocialIcons" ADD CONSTRAINT "SocialIcons_committeeId_fkey" FOREIGN KEY ("committeeId") REFERENCES "Committee"("id") ON DELETE CASCADE ON UPDATE CASCADE;
