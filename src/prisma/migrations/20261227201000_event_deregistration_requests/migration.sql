-- CreateEnum
CREATE TYPE "EventDeregistrationState" AS ENUM ('OPEN', 'APPROVED', 'DENIED');

-- CreateTable
CREATE TABLE "EventDeregistrationRequest" (
    "id" SERIAL NOT NULL,
    "eventId" INTEGER NOT NULL,
    "userId" INTEGER NOT NULL,
    "registrationId" INTEGER,
    "state" "EventDeregistrationState" NOT NULL DEFAULT 'OPEN',
    "reason" TEXT,
    "requestedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decidedAt" TIMESTAMP(3),
    "decidedById" INTEGER,

    CONSTRAINT "EventDeregistrationRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "EventDeregistrationRequest_registrationId_key" ON "EventDeregistrationRequest"("registrationId");

-- CreateIndex
CREATE INDEX "EventDeregistrationRequest_eventId_idx" ON "EventDeregistrationRequest"("eventId");

-- CreateIndex
CREATE INDEX "EventDeregistrationRequest_userId_idx" ON "EventDeregistrationRequest"("userId");

-- AddForeignKey
ALTER TABLE "EventDeregistrationRequest" ADD CONSTRAINT "EventDeregistrationRequest_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EventDeregistrationRequest" ADD CONSTRAINT "EventDeregistrationRequest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EventDeregistrationRequest" ADD CONSTRAINT "EventDeregistrationRequest_registrationId_fkey" FOREIGN KEY ("registrationId") REFERENCES "EventRegistration"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EventDeregistrationRequest" ADD CONSTRAINT "EventDeregistrationRequest_decidedById_fkey" FOREIGN KEY ("decidedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Only an approved request has let go of its registration, so that it stays once the registration is removed.
ALTER TABLE "EventDeregistrationRequest" ADD CONSTRAINT "EventDeregistrationRequest_registration_state_check" CHECK (
    ("registrationId" IS NULL) = ("state" = 'APPROVED')
);
