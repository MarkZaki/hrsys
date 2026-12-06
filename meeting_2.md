- The System Should be one branch only. hide these now please.
- offline sync for now, work on turning the app offline, executables are mostly preferred. stream the database to the local network.
  so multiple PC's can access same system within same network.
- make sure the system works offline completely
- implement the device connection. devices usually has an ID for every employee. this ID is put in employees data and registered on the system, a number IE: 1, 2, 3.....
  the device is ZKT Eco Time attedance Terminal. The Device has an ID of 192.168.1.201. Search for the device, connecting code and handle it for me please. We have no real device for now, build a simulator, search online for it, and use it for the dev environemnt
- Attendance should be matching with the stated shift in the db. so we know if person arrived early, person working as it's his shift, someone is late, someone is absent. number of late/ early mins
- create settings/rules page like this, glibal, and can be modified for each employee, they can also changed units (mins, hours, days), numbers can change, and so, and then calculated in the payment page with how many deducted as late/ absence and all
  | Arabic (Extracted) | English Translation | Value / Selected Option |
  | :--- | :--- | :--- |
  | الخروج المبكر (نسبة) | Early Departure (Ratio / Deduction Rate) | `2` |
  | الخروج المبكر: يخصم / لا يخصم | Early Departure: Deduct / Do Not Deduct | **يخصم** (Deduct) _(selected)_ |
  | الدخول المتأخر (نسبة) | Late Arrival (Ratio / Deduction Rate) | `3` |
  | الدخول المتأخر: يخصم / لا يخصم | Late Arrival: Deduct / Do Not Deduct | **يخصم** (Deduct) _(selected)_ |
  | الدخول المبكر (نسبة) | Early Arrival (Ratio / Deduction Rate) | `0` |
  | احتساب الغياب | Absence Calculation | **بإذن / بدون إذن** (With Permission / Without Permission) _(بدون إذن / Without Permission appears selected)_ |
  | حساب الخروج المبكر قبل (دقيقة) | Calculate Early Departure Before (Minutes) | ` (دقيقة)` |
  | حساب الغياب بعد (دقيقة) | Calculate Absence After (Minutes) | `0` |
  | حساب التأخير بعد (دقيقة) | Calculate Delay/Lateness After (Minutes) | `15` |
  | أقل حد للدخول (دقيقة) | Minimum Check-in Limit (Minutes) | `15` |
  | IP جهاز الخروج | Departure Device IP | `192.168.1.201` |
  | IP جهاز الدخول | Check-in / Arrival Device IP | `192.168.1.201` |
  | حضور ببصمة واحدة: نصف يوم | Single Fingerprint Check-in: Half Day | _(Unchecked box)_ |
  | معدل الشهر | Monthly Rate / Factor | `1.5` |
  | _(Partially cut off on far right)_ | _(Partially cut off: Late/Early departure calculation / minutes)_ | `0` |

- a detailed report for each employee number of absence, over time, and all, so it's justified for each employee (pdf report for all reports and each employee).
