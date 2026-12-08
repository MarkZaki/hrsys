-- Destructive rollback for attendance-only objects introduced by the matching migration.
-- Back up and export any attendance, device-user mapping, or payroll-period data first.
DROP TABLE IF EXISTS "PayrollPeriod";
DROP TABLE IF EXISTS "PublicHoliday";
DROP TABLE IF EXISTS "AttendanceAudit";
DROP TABLE IF EXISTS "ShiftAssignment";
DROP TABLE IF EXISTS "AttendanceRecord";
DROP TABLE IF EXISTS "DeviceIdentityCounter";
DROP TABLE IF EXISTS "DeviceUser";
DROP INDEX IF EXISTS "Employee_deviceUserId_key";
ALTER TABLE "Employee" DROP COLUMN IF EXISTS "deviceUserId";
ALTER TABLE "Device" DROP COLUMN IF EXISTS "lastSyncAt";
ALTER TABLE "Device" DROP COLUMN IF EXISTS "pollSeconds";
ALTER TABLE "Device" DROP COLUMN IF EXISTS "port";
ALTER TABLE "Device" DROP COLUMN IF EXISTS "ip";
