# Effective-dated attendance and payroll rules

Rules are stored as immutable versions. A version has a scope (`global` or one employee), a start date, and a complete JSON snapshot of that scope's values. The latest version whose start date is on or before the work date applies. Employee values override global values for fields they define. Attendance classification resolves rules by work date; payroll previews resolve them per day and keep closed payroll snapshots unchanged.

On save, choose the start of the current payroll week, the next payroll week, or a custom date. The next week is selected by default. The week boundary follows the configured week-start rule. Fresh installations now default to Saturday. Existing explicitly stored week-start values are preserved.

Dates inside closed payroll periods are rejected. The current UI explains that the period must be reopened, but this repository does not yet provide an audited reopen action. The dialog reports affected employee count; a monetary impact dry-run is not available yet.

The additive schema change is in `apps/api/prisma/migrations/20261224000100_effective_rule_versions/migration.sql`. Normal project startup synchronizes the Prisma schema. The guarded rollback refuses to drop rule history after versions or effective dates have been stored.

Existing deployments do not have historical rule snapshots for dates before this feature. On first access, the current global and employee override values become the initial baseline effective from 1970-01-01. Existing `RuleChange` rows remain visible with no invented effective date.
