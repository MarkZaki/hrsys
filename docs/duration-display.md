# Duration display

Duration calculations remain in minutes. `apps/desktop/src/duration.ts` owns conversion, input parsing, display-unit choices and numeric rounding. The app-level default is stored in local preferences (`tickin-duration-unit`); Attendance and Reports may each override it and retain their own selection. Supported choices are minutes, decimal hours, workdays, and `h:mm`.

Reports exports send the chosen unit. PDF attendance summaries and day tables use it, CSV/XLSX attendance duration columns include it in their field names, and screen headers show the active unit. Payroll calculation quantities retain the unit attached to the original payroll line because those values are part of the calculation explanation.

Current workday conversion uses 480 minutes (8 hours). Employee-specific shift length and a configurable working-day length are not yet wired into display conversion. The shared parser is available for rule inputs, but existing rule inputs still persist their numeric value and separate unit field to preserve current rule behavior. Coverage currently includes the Attendance and Reports screens, not every duration display in every page/export.
