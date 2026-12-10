# Manual attendance operations

Manual punches use the same raw punch feed as terminal punches and are tagged `manual`. Each create, edit, void and conflict decision records the actor, reason, timestamp and before/after values in `PunchAudit`. Editing creates a replacement row and soft-voids the prior row; it does not rewrite device evidence. Attendance is recalculated from active punch rows using the existing rules engine.

## Workflows

- Add a punch for an active employee with a date, time, reason and optional note/reference.
- Edit or void a manual punch with a reason. Exact duplicate timestamps are rejected. Future punches and dates in a closed payroll period are rejected.
- Fill selected employees' punches from their shift, paste rows in `employeeCode,date,time,optional note` form, or set a reviewed group day status. These actions report row/employee errors and create audit entries.
- Review manual/device mismatches from Attendance. A match within the configured duplicate window is automatically linked to the device event; the original rows remain stored. Larger differences require HR to select manual, device or both and enter a reason.
- Open a day row's audit history to see punch actions and existing attendance corrections.

The current authorization model permits active `admin` and `hr` users. It does not have separate attendance roles. A closed `AttendanceRecord` or any closed payroll period containing the date locks edits. Reopen payroll through the existing process before changing attendance.

## Data change

The additive schema changes are in `apps/api/prisma/schema.prisma`. Compose applies them with the existing `prisma db push` startup. `apps/api/prisma/migrations/20261209000100_manual_punches/migration.sql` is supplied for installations that manage schema SQL manually. Its rollback script refuses to proceed once feature records, audit history or simulator devices exist; back up first and preserve this guard.

Raw punch source values are `device`, `simulator`, `import` and `manual`. Device and imported source rows remain immutable evidence; cleanup is limited to simulator-tagged punches and is admin-only.
