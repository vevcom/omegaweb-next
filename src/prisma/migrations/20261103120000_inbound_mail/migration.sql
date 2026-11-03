-- CreateTable
CREATE TABLE "InboundMail" (
    "id" SERIAL NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "mailAliasId" INTEGER NOT NULL,
    "messageId" TEXT,
    "fromName" TEXT NOT NULL DEFAULT '',
    "fromAddress" TEXT NOT NULL,
    "replyTo" TEXT,
    "to" TEXT[],
    "cc" TEXT[],
    "subject" TEXT NOT NULL DEFAULT '',
    "textBody" TEXT NOT NULL DEFAULT '',
    "htmlBody" TEXT,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InboundMail_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InboundMailAttachment" (
    "id" SERIAL NOT NULL,
    "inboundMailId" INTEGER NOT NULL,
    "filename" TEXT NOT NULL,
    "contentType" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "fsLocation" TEXT NOT NULL,

    CONSTRAINT "InboundMailAttachment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InboundMailRead" (
    "inboundMailId" INTEGER NOT NULL,
    "userId" INTEGER NOT NULL,
    "readAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InboundMailRead_pkey" PRIMARY KEY ("inboundMailId","userId")
);

-- CreateTable
CREATE TABLE "InboundMailReply" (
    "id" SERIAL NOT NULL,
    "inboundMailId" INTEGER NOT NULL,
    "userId" INTEGER,
    "to" TEXT NOT NULL,
    "textBody" TEXT NOT NULL,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InboundMailReply_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "InboundMail_mailAliasId_receivedAt_idx" ON "InboundMail"("mailAliasId", "receivedAt");

-- CreateIndex
CREATE UNIQUE INDEX "InboundMailAttachment_fsLocation_key" ON "InboundMailAttachment"("fsLocation");

-- AddForeignKey
ALTER TABLE "InboundMail" ADD CONSTRAINT "InboundMail_mailAliasId_fkey" FOREIGN KEY ("mailAliasId") REFERENCES "MailAlias"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InboundMailAttachment" ADD CONSTRAINT "InboundMailAttachment_inboundMailId_fkey" FOREIGN KEY ("inboundMailId") REFERENCES "InboundMail"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InboundMailRead" ADD CONSTRAINT "InboundMailRead_inboundMailId_fkey" FOREIGN KEY ("inboundMailId") REFERENCES "InboundMail"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InboundMailRead" ADD CONSTRAINT "InboundMailRead_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InboundMailReply" ADD CONSTRAINT "InboundMailReply_inboundMailId_fkey" FOREIGN KEY ("inboundMailId") REFERENCES "InboundMail"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InboundMailReply" ADD CONSTRAINT "InboundMailReply_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

