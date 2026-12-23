-- Guarded rollback: removes password audit/security additions, leaves users/passwords intact.
DROP INDEX IF EXISTS "PasswordAudit_userId_createdAt_idx";
DROP TABLE IF EXISTS "PasswordAudit";
ALTER TABLE "User" DROP COLUMN IF EXISTS "lockedUntil";
ALTER TABLE "User" DROP COLUMN IF EXISTS "failedLoginCount";
ALTER TABLE "User" DROP COLUMN IF EXISTS "mustChangePassword";
