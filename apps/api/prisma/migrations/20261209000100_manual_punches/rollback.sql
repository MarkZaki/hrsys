DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM "PunchAudit") OR EXISTS (SELECT 1 FROM "Device" WHERE "isSimulator" = true) OR EXISTS (SELECT 1 FROM "RawPunch" WHERE "deviceId" IS NULL OR "source" <> 'device' OR "voidedAt" IS NOT NULL OR "confirmedByPunchId" IS NOT NULL) THEN
    RAISE EXCEPTION 'Cannot roll back manual-punch migration while feature records or audit history exist.';
  END IF;
END $$;
ALTER TABLE "RawPunch" DROP COLUMN IF EXISTS "conflictResolution";
ALTER TABLE "RawPunch" DROP COLUMN IF EXISTS "confirmedByPunchId";DROP INDEX IF EXISTS "PunchAudit_punchId_createdAt_idx";
DROP INDEX IF EXISTS "PunchAudit_employeeId_workDate_createdAt_idx";
DROP TABLE IF EXISTS "PunchAudit";
DROP INDEX IF EXISTS "RawPunch_source_punchedAt_idx";
DROP INDEX IF EXISTS "RawPunch_employeeId_punchedAt_voidedAt_idx";
ALTER TABLE "RawPunch" DROP CONSTRAINT IF EXISTS "RawPunch_employeeId_fkey";
ALTER TABLE "RawPunch" DROP COLUMN IF EXISTS "confirmedByDeviceId";
ALTER TABLE "RawPunch" DROP COLUMN IF EXISTS "supersedesId";
ALTER TABLE "RawPunch" DROP COLUMN IF EXISTS "voidReason";
ALTER TABLE "RawPunch" DROP COLUMN IF EXISTS "voidedById";
ALTER TABLE "RawPunch" DROP COLUMN IF EXISTS "voidedAt";
ALTER TABLE "RawPunch" DROP COLUMN IF EXISTS "createdById";
ALTER TABLE "RawPunch" DROP COLUMN IF EXISTS "reference";
ALTER TABLE "RawPunch" DROP COLUMN IF EXISTS "note";
ALTER TABLE "RawPunch" DROP COLUMN IF EXISTS "reason";
ALTER TABLE "RawPunch" DROP COLUMN IF EXISTS "source";
ALTER TABLE "RawPunch" DROP COLUMN IF EXISTS "employeeId";
ALTER TABLE "RawPunch" ALTER COLUMN "deviceId" SET NOT NULL;
ALTER TABLE "Device" DROP COLUMN IF EXISTS "isSimulator";
