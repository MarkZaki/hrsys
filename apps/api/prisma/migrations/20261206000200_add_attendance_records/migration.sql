-- Additive attendance summaries, shift history, audit corrections, and holidays.
ALTER TABLE "Device" ADD COLUMN IF NOT EXISTS "ip" TEXT;
ALTER TABLE "Device" ADD COLUMN IF NOT EXISTS "port" INTEGER NOT NULL DEFAULT 4370;
ALTER TABLE "Device" ADD COLUMN IF NOT EXISTS "pollSeconds" INTEGER NOT NULL DEFAULT 120;
ALTER TABLE "Device" ADD COLUMN IF NOT EXISTS "lastSyncAt" TIMESTAMP(3);
ALTER TABLE "Employee" ADD COLUMN IF NOT EXISTS "deviceUserId" INTEGER;
CREATE UNIQUE INDEX IF NOT EXISTS "Employee_deviceUserId_key" ON "Employee"("deviceUserId");
CREATE TABLE IF NOT EXISTS "DeviceUser" (
  "id" TEXT NOT NULL, "deviceId" TEXT NOT NULL, "userId" TEXT NOT NULL, "name" TEXT NOT NULL, "uid" INTEGER,
  CONSTRAINT "DeviceUser_pkey" PRIMARY KEY ("id"), CONSTRAINT "DeviceUser_deviceId_fkey"
    FOREIGN KEY ("deviceId") REFERENCES "Device"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "DeviceUser_deviceId_userId_key" ON "DeviceUser"("deviceId", "userId");
CREATE TABLE IF NOT EXISTS "DeviceIdentityCounter" (
  "id" TEXT NOT NULL DEFAULT 'global', "value" INTEGER NOT NULL DEFAULT 0,
  CONSTRAINT "DeviceIdentityCounter_pkey" PRIMARY KEY ("id")
);
CREATE TABLE IF NOT EXISTS "AttendanceRecord" (
  "id" TEXT NOT NULL, "employeeId" TEXT NOT NULL, "workDate" DATE NOT NULL,
  "shiftStart" TIMESTAMP(3), "shiftEnd" TIMESTAMP(3), "punchIn" TIMESTAMP(3), "punchOut" TIMESTAMP(3),
  "status" TEXT NOT NULL, "earlyMinutes" INTEGER NOT NULL DEFAULT 0, "lateMinutes" INTEGER NOT NULL DEFAULT 0,
  "earlyOutMinutes" INTEGER NOT NULL DEFAULT 0, "overtimeMinutes" INTEGER NOT NULL DEFAULT 0,
  "absenceNotified" BOOLEAN NOT NULL DEFAULT false, "leaveKind" TEXT, "closed" BOOLEAN NOT NULL DEFAULT false,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "AttendanceRecord_pkey" PRIMARY KEY ("id"), CONSTRAINT "AttendanceRecord_employeeId_fkey"
    FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "AttendanceRecord_employeeId_workDate_key" ON "AttendanceRecord"("employeeId", "workDate");
CREATE INDEX IF NOT EXISTS "AttendanceRecord_workDate_status_idx" ON "AttendanceRecord"("workDate", "status");
CREATE TABLE IF NOT EXISTS "ShiftAssignment" (
  "id" TEXT NOT NULL, "employeeId" TEXT NOT NULL, "effectiveFrom" DATE NOT NULL, "effectiveTo" DATE,
  "shiftStart" TEXT NOT NULL, "shiftEnd" TEXT NOT NULL, "vacationDays" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  CONSTRAINT "ShiftAssignment_pkey" PRIMARY KEY ("id"), CONSTRAINT "ShiftAssignment_employeeId_fkey"
    FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "ShiftAssignment_employeeId_effectiveFrom_effectiveTo_idx" ON "ShiftAssignment"("employeeId", "effectiveFrom", "effectiveTo");
CREATE TABLE IF NOT EXISTS "AttendanceAudit" (
  "id" TEXT NOT NULL, "employeeId" TEXT NOT NULL, "workDate" DATE NOT NULL, "action" TEXT NOT NULL,
  "reason" TEXT NOT NULL, "oldValue" JSONB, "newValue" JSONB NOT NULL, "actorId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AttendanceAudit_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "AttendanceAudit_employeeId_workDate_createdAt_idx" ON "AttendanceAudit"("employeeId", "workDate", "createdAt");
CREATE TABLE IF NOT EXISTS "PublicHoliday" (
  "id" TEXT NOT NULL, "date" DATE NOT NULL, "name" TEXT NOT NULL,
  CONSTRAINT "PublicHoliday_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "PublicHoliday_date_key" ON "PublicHoliday"("date");
CREATE TABLE IF NOT EXISTS "PayrollPeriod" (
  "id" TEXT NOT NULL, "startsOn" DATE NOT NULL, "endsOn" DATE NOT NULL, "status" TEXT NOT NULL DEFAULT 'draft',
  "snapshot" JSONB NOT NULL, "closedAt" TIMESTAMP(3), "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "PayrollPeriod_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "PayrollPeriod_startsOn_endsOn_key" ON "PayrollPeriod"("startsOn", "endsOn");
