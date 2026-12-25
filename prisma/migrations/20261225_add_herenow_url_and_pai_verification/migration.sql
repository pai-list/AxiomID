-- Additive idempotent schema sync matching prisma/schema.prisma
-- Fixes P2022 ("The column UserAgent.hereNowUrl does not exist in the current database")
-- on POST /api/auth/pi and creates missing PaiVerification table & indexes.

ALTER TABLE "UserAgent" ADD COLUMN IF NOT EXISTS "hereNowUrl" VARCHAR(500);

CREATE TABLE IF NOT EXISTS "PaiVerification" (
    "id" TEXT NOT NULL,
    "did" VARCHAR(255) NOT NULL,
    "credential" JSONB NOT NULL,
    "challenge" TEXT,
    "verified" BOOLEAN NOT NULL DEFAULT false,
    "message" VARCHAR(500),
    "errors" JSONB NOT NULL DEFAULT '[]',
    "clientIp" VARCHAR(45),
    "authenticated" BOOLEAN NOT NULL DEFAULT false,
    "durationMs" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PaiVerification_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "PaiVerification_did_idx" ON "PaiVerification"("did");
CREATE INDEX IF NOT EXISTS "PaiVerification_verified_idx" ON "PaiVerification"("verified");
CREATE INDEX IF NOT EXISTS "PaiVerification_createdAt_idx" ON "PaiVerification"("createdAt");
CREATE INDEX IF NOT EXISTS "UserAgent_status_discoverable_idx" ON "UserAgent"("status", "discoverable");
