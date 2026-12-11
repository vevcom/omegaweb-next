-- CreateTable
CREATE TABLE "RetryGuard" (
    "id" SERIAL NOT NULL,
    "operation" TEXT NOT NULL,
    "caller" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "input" TEXT NOT NULL,
    "result" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RetryGuard_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "RetryGuard_createdAt_idx" ON "RetryGuard"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "RetryGuard_operation_caller_key_key" ON "RetryGuard"("operation", "caller", "key");
