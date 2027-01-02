-- AlterTable
ALTER TABLE "ProcessedImageFiles" ADD COLUMN     "fsLocationJpeg" TEXT,
ADD COLUMN     "heightJpeg" INTEGER,
ADD COLUMN     "widthJpeg" INTEGER;

-- CreateIndex
CREATE UNIQUE INDEX "ProcessedImageFiles_fsLocationJpeg_key" ON "ProcessedImageFiles"("fsLocationJpeg");

-- AddForeignKey
ALTER TABLE "ProcessedImageFiles" ADD CONSTRAINT "ProcessedImageFiles_fsLocationJpeg_fkey" FOREIGN KEY ("fsLocationJpeg") REFERENCES "StoreFile"("name") ON DELETE RESTRICT ON UPDATE CASCADE;
