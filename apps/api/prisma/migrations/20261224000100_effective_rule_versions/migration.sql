ALTER TABLE "RuleChange" ADD COLUMN "effectiveFrom" DATE;

CREATE TABLE "RuleVersion" (
  "id" TEXT NOT NULL,
  "scopeKey" TEXT NOT NULL,
  "scope" TEXT NOT NULL,
  "employeeId" TEXT,
  "effectiveFrom" DATE NOT NULL,
  "values" JSONB NOT NULL,
  "changedById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "RuleVersion_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "RuleVersion_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "RuleVersion_scopeKey_effectiveFrom_createdAt_idx" ON "RuleVersion"("scopeKey", "effectiveFrom", "createdAt");
CREATE INDEX "RuleVersion_employeeId_effectiveFrom_idx" ON "RuleVersion"("employeeId", "effectiveFrom");
