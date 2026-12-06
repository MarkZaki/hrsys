-- Additive migration for editable global and per-employee rules. Existing rows are untouched.
CREATE TABLE IF NOT EXISTS "RuleSettings" (
  "id" TEXT NOT NULL DEFAULT 'global',
  "values" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "version" INTEGER NOT NULL DEFAULT 1,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "RuleSettings_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "EmployeeRuleOverride" (
  "employeeId" TEXT NOT NULL,
  "values" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "EmployeeRuleOverride_pkey" PRIMARY KEY ("employeeId")
);

DO $$ BEGIN
  ALTER TABLE "EmployeeRuleOverride" ADD CONSTRAINT "EmployeeRuleOverride_employeeId_fkey"
    FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "RuleChange" (
  "id" TEXT NOT NULL,
  "scope" TEXT NOT NULL,
  "employeeId" TEXT,
  "field" TEXT NOT NULL,
  "oldValue" TEXT,
  "newValue" TEXT,
  "changedById" TEXT,
  "changedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "RuleChange_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "RuleChange_scope_employeeId_changedAt_idx"
  ON "RuleChange"("scope", "employeeId", "changedAt");
