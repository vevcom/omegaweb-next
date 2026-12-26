-- CreateTable
CREATE TABLE "JobAdStatistics" (
    "jobAdId" INTEGER NOT NULL,
    "shown" INTEGER NOT NULL DEFAULT 0,
    "opened" INTEGER NOT NULL DEFAULT 0,
    "applyClicked" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "JobAdStatistics_pkey" PRIMARY KEY ("jobAdId")
);

-- AddForeignKey
ALTER TABLE "JobAdStatistics" ADD CONSTRAINT "JobAdStatistics_jobAdId_fkey" FOREIGN KEY ("jobAdId") REFERENCES "JobAd"("id") ON DELETE CASCADE ON UPDATE CASCADE;

