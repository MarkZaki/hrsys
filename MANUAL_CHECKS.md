# Manual checks for project owner

The real terminal and a second Windows PC are not available in this workspace. Check these before relying on a production rollout.

- [ ] **ZKTeco hardware:** on the Eco terminal, record exact model, serial, firmware, Comm Key, and whether ADMS/Cloud Server is enabled. Configure IP `192.168.1.201` (or the current static IP), verify port 4370 from the host PC, run Test Connection, sync users/time/logs, punch in/out, and confirm deduplication and mapping for a real employee. Confirm night shift and device clock behavior.
- [ ] **Attendance file fallback:** export a small CSV and XLS/XLSX file from the terminal software (and USB if available), import them through Devices, and confirm mapped employees, Cairo-local timestamps, duplicate handling and unmapped PIN review.
- [ ] **Windows installer:** no self-contained Windows installer has been produced yet. When the host installer is available, install on a clean PC with no Node/Python, verify data location and backup/restore, then upgrade/reinstall without losing the database.
- [ ] **LAN sharing:** on the host PC allow TCP 5173 and 3000 through Windows Defender Firewall on the Private network only. From a second PC, connect in Client mode to `http://<host-LAN-IP>:5173`, sign in, create/update an employee on one PC, and verify it appears on the other. The two-client concurrent write/read flow passed on this host; confirm it from a real second PC and verify simultaneous conflicting edits are handled clearly.
- [ ] **Fully offline:** disconnect the host and clients from the internet while keeping LAN enabled. Exercise login, dashboard, employees, devices, attendance, rules, payroll and exports as they become available. Confirm no external DNS/HTTP requests or missing fonts/assets. The map uses an offline coordinate grid and has no geographic tile detail. Then disconnect LAN too and confirm client writes are unavailable as expected.
- [x] **Docker revalidation:** A full no-cache API/web image build completed. API and web containers were recreated; API health returned `{"status":"ok"}` and the web returned HTTP 200. The application suite, Vite build, and API TypeScript build pass.
- [ ] **Arabic PDF:** generate employee and combined PDFs with Arabic names/text, extract text, render pages to images, and visually confirm Arabic shaping, RTL order, numerals, header/footer and page numbering.
- [ ] **Ambiguous rule meanings:** confirm that monthly factor `1.5` multiplies `monthly Ã— 12/52` to get weekly base pay, and that the extra cutoff is additional grace before a full-minute deduction. Confirm six working days/week, eight hours/day and Sunday week start. Update the configurable rules before closing payroll if these assumptions are wrong.
- [ ] Confirm the company's recurring weekly vacation-day convention for overnight shifts: interim behavior ties leave to the shift's start day, so a Friday-start night shift can finish after midnight even when Saturday is an off day.
- [ ] **Backups:** inspect the host backup folder, run a manual backup, restore to a disposable copy/environment, and verify expected employee/punch counts before production data is entered.

- [ ] **Rules settings:** in Arabic, English and French, edit a global rule, set and clear an employee override, check the effective inherited value, and confirm history shows who/when/old/new. Confirm rule changes do not alter a closed payroll period.

## Tickin UI redesign

- [ ] Compare all redesigned screens to `design/screens/` at 1440px and 1100px in light/dark and Arabic/English. Confirm the compact sidebar, table clipping, long names, empty states and forms remain usable.
- [ ] Check Arabic shaping and RTL order on the actual Windows host. Current fonts are local system fonts; no dedicated font files were added.
- [ ] Review employee/combined PDF and print previews in both themes and languages.
- [ ] Confirm the header language and theme controls persist after restart, and the device status link opens Devices with an understandable offline warning.

## Tickin UI polish

- [ ] Review overall spacing and table density at normal HR usage, including pages with unusually wide payroll breakdowns.
- [ ] Check the supplied logo in the sidebar, login/recovery screens, favicon and PWA icons in both themes; inspect the 16px icon in the browser tab.
- [ ] Review Arabic screens on the target Windows machine, especially employee details, tables, dates and directional arrows.
- [ ] Generate and inspect print/PDF reports; current export headers carry text but no logo mark.
- [ ] No packaged desktop executable exists in this repository output. If one is produced later, verify its icon uses the supplied logo.
- [ ] The employee-list shift separator currently renders as `?`. It was preserved because this polish scope forbids changing visible text; replace it only in a separate text/content fix.
- [ ] Payroll-close confirmation and backup-restore confirmation could not be opened safely against the already-closed demo period and without selecting a backup file.
- [ ] Axe contrast findings remain for existing palette colors. Palette changes were explicitly out of scope; review contrast values in a separate color-accessibility pass.
