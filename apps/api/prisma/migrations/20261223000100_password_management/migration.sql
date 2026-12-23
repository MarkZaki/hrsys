-- Additive password security and audit fields; existing credentials remain valid.
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "mustChangePassword" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "failedLoginCount" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "lockedUntil" TIMESTAMP(3);
CREATE TABLE IF NOT EXISTS "PasswordAudit" (
  "id" TEXT NOT NULL, "userId" TEXT NOT NULL, "actorId" TEXT, "source" TEXT NOT NULL,
  "osUser" TEXT, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PasswordAudit_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "PasswordAudit_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "PasswordAudit_userId_createdAt_idx" ON "PasswordAudit"("userId", "createdAt");
