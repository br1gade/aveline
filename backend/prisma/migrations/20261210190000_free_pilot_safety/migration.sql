-- CreateTable
CREATE TABLE "privacy_erasure_cleanup" (
    "requestId" TEXT NOT NULL,
    "fileUrls" TEXT[],
    "guestIds" TEXT[],
    "privateMediaIds" TEXT[],
    "auditEmail" TEXT,
    "accountId" TEXT,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "nextAttemptAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "leaseId" UUID,
    "leaseUntil" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "privacy_erasure_cleanup_pkey" PRIMARY KEY ("requestId")
);

-- CreateIndex
CREATE INDEX "privacy_erasure_cleanup_completedAt_nextAttemptAt_idx" ON "privacy_erasure_cleanup"("completedAt", "nextAttemptAt");

-- CreateIndex
CREATE INDEX "messages_toAddress_templateKey_createdAt_idx" ON "messages"("toAddress", "templateKey", "createdAt");

-- AddForeignKey
ALTER TABLE "privacy_erasure_cleanup" ADD CONSTRAINT "privacy_erasure_cleanup_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "data_subject_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;
