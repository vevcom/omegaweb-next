-- AlterTable
ALTER TABLE "User" ADD COLUMN     "deletionRequestedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Bulshit" ALTER COLUMN "bulshitPosterId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "Dot" ALTER COLUMN "accuserId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "OmegaQuote" ALTER COLUMN "userPosterId" DROP NOT NULL;
