# Manual checks for project owner

The real terminal and a second Windows PC are not available in this workspace. Check these before relying on a production rollout.

- [ ] Check the main screens on a real Windows PC at 100%, 125% and 150% display scaling.
- [ ] Review Arabic and English in both light and dark themes, including dialogs, drawers and printed PDFs. Confirm printed PDFs show “Tickin”.
- [ ] No packaged executable was available in this checkout (`electron-builder` is missing). When one is produced, open it against the existing data and confirm the rename preserves access.

- [ ] **Manual attendance workflows:** add a punch, edit it and confirm the old row remains voided with a replacement link; void a manual punch and confirm it disappears from active attendance while its audit stays visible. Verify future punches and closed payroll dates are rejected. Try shift fill, mixed-validity bulk rows, group day status, mismatch resolution, employee/day audit, report source columns/markers and payroll simulator-data confirmation. Confirm hourly assignments, overnight shifts and `Africa/Cairo` local dates for shift fill.
- [ ] **Simulator UI:** with both simulator flags off, confirm the simulator route and device checkbox are hidden and the API rejects simulator device creation. Enable the flags in a development environment, create the test device at `simulator:4370`, run scenarios and failures, sync the device, and verify the source badge. Confirm payroll asks before closing a period containing simulator rows and admin cleanup removes only simulator punches while recalculating open attendance.
- [ ] **Simulator physical boundary:** test the real Eco terminal independently. The simulator validates the supported SDK TCP command subset only; it does not confirm firmware behavior, biometric enrollment, Comm Key compatibility or UDP fallback.

- [ ] **ZKTeco hardware:** on the Eco terminal, record exact model, serial, firmware, Comm Key, and whether ADMS/Cloud Server is enabled. Configure IP `192.168.1.201` (or the current static IP), verify port 4370 from the host PC, run Test Connection, sync users/time/logs, punch in/out, and confirm deduplication and mapping for a real employee. Confirm night shift and device clock behavior.
- [ ] **Attendance file fallback:** export a small CSV and XLS/XLSX file from the terminal software (and USB if available), import them through Devices, and confirm mapped employees, Cairo-local timestamps, duplicate handling and unmapped PIN review.
- [ ] **Windows installer:** preview NSIS and portable x64 artifacts now build. Install on a clean PC with no Node/Python, verify data location and backup/restore, then upgrade/reinstall without losing the database. In-app backup currently is not available because pg_dump/pg_restore are not bundled.
- [ ] **LAN sharing:** on the host PC allow TCP 5173 and 3000 through Windows Defender Firewall on the Private network only. From a second PC, connect in Client mode to `http://<host-LAN-IP>:5173`, sign in, create/update an employee on one PC, and verify it appears on the other. The two-client concurrent write/read flow passed on this host; confirm it from a real second PC and verify simultaneous conflicting edits are handled clearly.
- [ ] **Fully offline:** disconnect the host and clients from the internet while keeping LAN enabled. Exercise login, dashboard, employees, devices, attendance, rules, payroll and exports as they become available. Confirm no external DNS/HTTP requests or missing fonts/assets. The map uses an offline coordinate grid and has no geographic tile detail. Then disconnect LAN too and confirm client writes are unavailable as expected.
- [x] **Docker revalidation:** `docker compose --env-file .dev/runtime.env -f deploy/docker-compose.yml build --no-cache` passed; rebuilt API/web and the existing database became healthy. Browser Playwright requests were restricted to loopback and no external requests were attempted. The host network and Compose bridge were not globally disconnected; verify this on the real host while keeping LAN enabled.
- [ ] **Arabic PDF:** generate employee and combined PDFs with Arabic names/text, extract text, render pages to images, and visually confirm Arabic shaping, RTL order, numerals, header/footer and page numbering.
- [ ] **Ambiguous rule meanings:** confirm that monthly factor `1.5` multiplies `monthly × 12/52` to get weekly base pay, and that the extra cutoff is additional grace before a full-minute deduction. Confirm six working days/week, eight hours/day and Sunday week start. Update the configurable rules before closing payroll if these assumptions are wrong.
- [ ] Confirm the company's recurring weekly vacation-day convention for overnight shifts: interim behavior ties leave to the shift's start day, so a Friday-start night shift can finish after midnight even when Saturday is an off day.
- [ ] **Backups:** inspect the host backup folder, run a manual backup, restore to a disposable copy/environment, and verify expected employee/punch counts before production data is entered.

- [ ] **Rules settings:** in Arabic, English and French, edit a global rule, set and clear an employee override, check the effective inherited value, and confirm history shows who/when/old/new. Confirm rule changes do not alter a closed payroll period.

## Desktop packaging follow-up (2026-12-12)
- [ ] Clean Windows 10 and 11 install, Host/Client wizard, tray, reboot autostart, firewall, scaling 125/150/200%, sleep/resume and clean uninstall preserving data.
- [ ] Install/upgrade/rollback with real Tickin data; verify backup and restore.
- [ ] Verify physical ZKTeco Eco at `192.168.1.201`, including clock and duplicate recovery after sleep.
- [ ] Generate and inspect Arabic PDFs and Excel exports on a clean packaged host.
- [ ] Test two LAN clients writing concurrently and client reconnection after Host restart.
- [ ] macOS DMG and Linux AppImage/DEB on clean machines; record required shared libraries.
- [ ] Run offline egress monitoring, diagnostics export, migration rollback and packaged Playwright smoke suite; current packaged smoke only verifies launch, local UI assets, health and CSP.

## Desktop packaging manual verification
- [ ] Install the unsigned NSIS installer on a clean Windows 10 x64 PC without Node/Python/Docker; verify Start/Desktop shortcuts, first-run generated admin credentials, user data path and uninstall retention.
- [ ] Repeat on Windows 11 x64. Record SmartScreen and antivirus prompts and verify SHA256 before launching the unsigned installer.
- [ ] Confirm the host firewall prompt/rule on Private and Public profiles, host URL from Settings, and browser access from a second PC.
- [ ] Install the same build on two Client PCs, add records concurrently, test host-unreachable and recovery, and confirm clients have no local production database use.
- [ ] Configure the real ZKTeco Eco at `192.168.1.201`, verify TCP 4370, scheduled polling, time sync, failure recovery and duplicate-free catch-up.
- [ ] Enable start-with-Windows, reboot and verify host/device polling resumes. Close to tray, use Sync now/Backup now/Quit, then test sleep/resume and the prevent-sleep hint.
- [ ] Upgrade an installation containing a verified database, confirm pre-upgrade backup, and restore the old version/data.
- [ ] Test app backup, backup restore and corrupt-database recovery after these are implemented; current embedded package does not bundle `pg_dump`/`pg_restore`.
- [ ] Print and save Arabic PDFs, inspect Arabic shaping and bundled fonts, and export Excel on a clean target PC.
- [ ] Check 100%, 125%, 150% and 200% display scaling and a 1366x768 screen.
- [ ] Build, install and launch macOS DMG and Linux AppImage/DEB; verify offline startup and documented Linux shared libraries.
- [ ] Run packaged Electron UI smoke, offline egress monitor, LAN concurrency, physical device pipeline and clean-machine dependency tests.

- [ ] Test Windows installer EULA language selection in English and Arabic and silent install with `/S`; verify install-mode selection, shortcuts and data preservation.

### Desktop packaging note correction
The older manual-attendance checklist above contains pre-packaging notes. Current desktop defaults are API TCP 43827 and embedded PostgreSQL TCP 43828 (loopback only); use the desktop-specific checks below for packaging validation. The installer is now available, but do not rely on in-app backup/restore or real production payroll until the listed packaging caveats are resolved.

Real-device stability check for fixes round 2: run device polling for at least 30 minutes while repeatedly opening and refreshing Attendance. Record start/end times, terminal model/firmware, poll interval, any terminal disconnect, Tickin Devices status, and API log excerpts. Capture startup diagnostics and any visible error text if the packaged startup error remains.

Packaged startup diagnostics live in the platform data directory under `logs/desktop.log`, `logs/api.log` and `logs/postgres.log`. To capture a remaining startup issue, copy those three logs immediately after launch and record whether the launch used an existing or fresh data directory, device online/offline state, and whether ports 43827/43828 were occupied. The startup log records each initialization stage with timestamps.

Before release, owner checks still required: (1) real-device 30-minute stability while repeatedly opening Attendance; (2) clean-PC install and confirm startup error is gone; (3) Arabic PDF appearance on target printer/viewer; (4) upgrade over current installation with real data and check history, exceptions and rule versions; (5) exercise each effective-date option against a real week.

## fixes-round-2 manual checks (2026-12-23)

- [ ] Install the Windows package and run `Tickin.exe --help`, `--version`, `--list-users`, `--reset-password --generate`, and interactive `--reset` with the app stopped and then running. Verify output / message box, process exit codes, password change at next login, session invalidation, audit entry and correct data directory.
- [ ] Verify a wrong `--data-dir` is rejected while the app is running and that a locked/busy database reports a clear error without changing existing data.
- [ ] Verify administrator temporary password reset, typed and generated values, one-time display/copy, forced change, repeated-login lockout and administrator unlock in the installed UI.
- [ ] Offline recovery key flow is not implemented in the first pass; verify only after it is implemented.

- [ ] **Translation review:** inspect all Rules controls, history and employee exception dialogs in Arabic/French/English and light/dark themes. Review glossary terms, especially overtime, exception and effective date, and verify date/number punctuation.
- [ ] Generate Arabic employee and combined PDFs and Excel exports; verify Arabic shaping, direction, numerals and translated headers. Current browser crawl does not inspect exported artifacts.

- [ ] **Real device probe:** run `node scripts/device_probe.mjs --ip 192.168.1.201 --port 4370` from a Windows PC on the device LAN. Confirm user/log counts, time offset, full-pull duration, Comm Key, connection behavior and profile output. Use `--test-second-session` only during a quiet period. Do not run any write or clear operation.
- [ ] **Real device reliability:** check whether repeated syncs return the full log and are deduplicated; test a large log, unplug/reconnect, device busy period and wrong Comm Key. Confirm fingerprints continue working during all app pulls. Check the device clock across Egypt DST transitions and review repeated-hour timestamps. Verify the actual device does not remain locked after a failed request.
- [ ] **Simulator profiles:** in the development-only simulator, test `SIMULATOR_PROFILE=eco-terminal-strict` and `slow-wifi`; confirm test-session refusal, idle disconnect and large-log retry behavior. Do not enable simulator flags in production.
- [ ] **ADMS:** if this hardware supports ADMS, configure it only in a test environment and verify registration, authenticated serial handling and idempotent `ATTLOG` ingestion; no ADMS simulator is included yet.

- [ ] **Device stability (30 minutes):** on the real Eco device, leave Tickin running and repeatedly open/refresh Attendance, Overview, Live check-ins and Devices. Record device disconnects, busy/errors, sync timestamps and whether manual sync waits behind scheduled work. Confirm the device remains available for fingerprint punches.

- [ ] Verify employee rule exceptions in a live DB: create overrides including zero and false, reload Rules, restart API, confirm Host and Client see the same values, and confirm attendance classification and payroll breakdown identify/use the override. Use reset-all and confirm inherited global values and rule history.

- [ ] **New Windows build startup:** install the rebuilt NSIS build on a clean PC; test first launch, warm launch, reboot, device offline, and another process using the preferred API/DB ports. Confirm no firewall/error dialog appears, sign in and navigate the app. Keep `desktop.log`, `api.log`, `postgres.log`, and Electron console output if any failure remains.

## Effective-dated rule verification
- Exercise current-week, next-week, and custom-date saves in English and Arabic; confirm displayed date, history effective date, and Saturday week boundary on a fresh database.
- Upgrade a copy of an existing database: confirm current settings are preserved as the baseline, legacy history remains, and migration does not remove or rewrite attendance/payroll data.
- Verify attendance on either side of a custom rule date and preview payroll where a rule changes mid-period. Confirm closed payroll snapshots are unchanged and rules cannot be changed inside a closed period.
- Monetary impact preview and audited reopen path are not implemented; review those limitations before production use.

## Duration display verification
- Set the app duration default and then choose different units on Attendance and Reports; reload both screens and confirm independent persisted choices.
- Check 112 minutes as 1.87 hours, 0.23 workdays with the 8-hour fallback, and 1:52. Check Arabic numerals and RTL layout.
- Export CSV, Excel and PDF from Reports with each unit and inspect headings and numbers. Pay breakdown quantity units remain the units used by their formulas.
- Confirm employee-specific shift duration is not yet used as the workday conversion basis; 8 hours is the current fallback.

## History verification
- Save and close a payroll period, browse it in Payroll history, and confirm the snapshot breakdown is read-only after later rule changes.
- Browse the first, middle and last payroll history pages with more than 20 saved periods; verify order and count.
- Verify attendance/punch/rule audits via their existing screens. Unified activity, sync history, attendance date ranges and employee monthly calendars remain incomplete and require follow-up before the full history requirement is considered satisfied.

## Reports visual and accessibility checks
- Review report hub cards and summary bars in light/dark and English/Arabic RTL; verify keyboard activation and screen-reader labels.
- Select each report view and check the employee table, durations and exports for both a normal range and a maximum-size range.
- The automated browser crawl timed out before the dashboard rendered. Capture a screenshot and browser console/logs on a working desktop setup; inspect generated Arabic PDF pages before release.

- Real-device, packaged-app, LAN, database migration and report PDF checks remain mandatory manual/CI release gates because this workspace does not have Docker Desktop running or a reachable ZKTeco terminal.
