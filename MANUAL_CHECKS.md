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
- [ ] **Windows installer:** no self-contained Windows installer has been produced yet. When the host installer is available, install on a clean PC with no Node/Python, verify data location and backup/restore, then upgrade/reinstall without losing the database.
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
- [ ] Once packaged runtime exists: run offline egress monitoring, diagnostics export, migration rollback and packaged Playwright smoke suite.
