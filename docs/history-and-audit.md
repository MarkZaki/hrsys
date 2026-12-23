# History and retained records

The existing database stores attendance records by employee/work date with an index on work date and status. Attendance page date selection can browse past dates; attendance and punch audits are queried for a selected employee/day. Rule changes have their own history API/tab. Closed payroll periods store immutable JSON snapshots.

Payroll now has a paginated, read-only history table (`GET /payroll/periods/history`, default 20 rows, maximum page size 100) and a snapshot detail dialog. The older `/payroll/periods` route remains for current-period selection.

This does not yet provide the requested unified Activity screen, device sync run history, full range browsing on the Daily Attendance screen, employee-profile monthly calendar, cross-history exports, or rule-history pagination beyond existing limits. Audit records are currently spread across punch, attendance, rule and password audit models. The system does not yet claim a complete searchable activity ledger.

Closed payroll snapshots stay immutable. No reopen workflow is exposed, and no history retention setting removes records.
