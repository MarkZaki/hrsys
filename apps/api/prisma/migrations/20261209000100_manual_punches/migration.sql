ALTER TABLE "Device" ADD COLUMN "isSimulator" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "RawPunch" ALTER COLUMN "deviceId" DROP NOT NULL;
ALTER TABLE "RawPunch" ADD COLUMN "employeeId" TEXT;
ALTER TABLE "RawPunch" ADD COLUMN "source" TEXT NOT NULL DEFAULT 'device';
ALTER TABLE "RawPunch" ADD COLUMN "reason" TEXT;
ALTER TABLE "RawPunch" ADD COLUMN "note" TEXT;
ALTER TABLE "RawPunch" ADD COLUMN "reference" TEXT;
ALTER TABLE "RawPunch" ADD COLUMN "createdById" TEXT;
ALTER TABLE "RawPunch" ADD COLUMN "voidedAt" TIMESTAMP(3);
ALTER TABLE "RawPunch" ADD COLUMN "voidedById" TEXT;
ALTER TABLE "RawPunch" ADD COLUMN "voidReason" TEXT;
ALTER TABLE "RawPunch" ADD COLUMN "supersedesId" TEXT;
ALTER TABLE "RawPunch" ADD COLUMN "confirmedByDeviceId" TEXT;
ALTER TABLE "RawPunch" ADD CONSTRAINT "RawPunch_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE INDEX "RawPunch_employeeId_punchedAt_voidedAt_idx" ON "RawPunch"("employeeId", "punchedAt", "voidedAt");
CREATE INDEX "RawPunch_source_punchedAt_idx" ON "RawPunch"("source", "punchedAt");
CREATE TABLE "PunchAudit" (
    "id" TEXT NOT NULL,
    "punchId" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "workDate" DATE NOT NULL,
    "action" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "oldValue" JSONB,
    "newValue" JSONB,
    "actorId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PunchAudit_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "PunchAudit_employeeId_workDate_createdAt_idx" ON "PunchAudit"("employeeId", "workDate", "createdAt");
CREATE INDEX "PunchAudit_punchId_createdAt_idx" ON "PunchAudit"("punchId", "createdAt");
ALTER TABLE "RawPunch" ADD COLUMN "confirmedByPunchId" TEXT;
ALTER TABLE "RawPunch" ADD COLUMN "conflictResolution" TEXT;
