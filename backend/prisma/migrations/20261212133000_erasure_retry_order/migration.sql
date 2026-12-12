CREATE INDEX "privacy_erasure_cleanup_nextAttemptAt_requestId_idx" ON "privacy_erasure_cleanup"("nextAttemptAt", "requestId");

-- Old privacy writers must not complete requests before external cleanup.
UPDATE runtime_compatibility SET "minimumRevision" = GREATEST("minimumRevision", 6) WHERE id = 'organization-context';
ALTER TABLE runtime_compatibility ALTER COLUMN "minimumRevision" SET DEFAULT 6;
