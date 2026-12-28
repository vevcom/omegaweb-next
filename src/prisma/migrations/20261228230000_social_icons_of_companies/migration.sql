-- AlterTable
ALTER TABLE "SocialIcons" ADD COLUMN     "companyId" INTEGER;

-- CreateIndex
CREATE UNIQUE INDEX "SocialIcons_companyId_key" ON "SocialIcons"("companyId");

-- AddForeignKey
ALTER TABLE "SocialIcons" ADD CONSTRAINT "SocialIcons_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
