# Decisions and assumptions

Each choice below is configurable where practical. Change the relevant environment setting, rule, or schema value where noted.

## UI polish mission (2026-12-10)

- **Offline validation boundary:** Playwright blocked non-loopback requests and observed none while exercising the app; clean Docker images and healthy services were also verified. The Docker bridge and host were not globally disconnected, so keep a real internet-disconnected LAN check in the manual list.
- **Existing Arabic rules keys:** Preserve these untranslated labels rather than invent wording because this mission permits copy changes only for the Tickin rename. Track translation work separately.

- **Branch:** The requested work branch `feature/polishing_main_design` already existed and was checked out at the `feature/meeting_2` commit. Both `feature/meeting_2` and `feature/meeting-2` exist, so keep the exact underscore branch as the base.
- **Spacing:** Reuse the MUI 8 px base scale in 4 px steps (`0.5`, `1`, `1.5`, `2`, `3`, `4`); keep existing palette, font and typography unchanged. If the owner wants a different scale, adjust `DESIGN_SYSTEM.md` and shared components together.
- **Brand scope:** Replace user-facing product labels with `Tickin` in English and Arabic, while keeping internal package, database, service and environment names stable. No About page or installer metadata exists in this checkout; do not invent a new screen or alter package identity to simulate one.
- **Validation fallback:** Use a temporary `npx` Playwright install if available rather than adding a runtime or UI dependency. The Windows packaging command currently lacks `electron-builder`; record this as a caveat instead of changing package dependencies or lockfiles.

| Topic | Decision | Why / how to change |
|---|---|---|
| Branch scope | `meeting_2.md` and this request override the older multi-branch `plan.md`: ship with one implicit default branch, but preserve branch code/data behind `MULTI_BRANCH_ENABLED` / `VITE_MULTI_BRANCH_ENABLED` (default false). | Keep existing rows and branch tables. Set both flags to `true` and rebuild/restart to restore multi-branch UI. |
| Runtime topology | A LAN host PC runs the shared API and PostgreSQL; client PCs connect to the host API over the LAN. Do not expose PostgreSQL to clients. | API/port and client host are configurable. |
| Offline meaning | “Offline” means no internet dependency at runtime; machines on the same LAN still communicate with the host. A LAN partition prevents shared reads/writes until connectivity returns. | Host owns the source of truth; clients do not keep an independent writable database unless an explicit sync/outbox is added. |
| Default time and pay rules | Keep rule values in the database and editable. Initialize prompts' confirmed defaults (late grace 15 min, late ratio 3, overtime ratio 1.5, absence 1/1.5 days, early-departure ratio 2, early-arrival bonus 0, weekly payroll). | Update the global rule set; per-employee override supersedes only fields opted out of inheritance. |
| Grace scope | Apply the 15-minute grace per employee-day. At 15 minutes exactly, no late deduction; once exceeded, use all late minutes × ratio. | Configurable rule scope in settings; default chosen because meeting_2 confirms a 15-minute arrival threshold but not a cumulative weekly scope. |
| Weekly schedule basis | Default workweek = six paid workdays and eight scheduled hours/day; pay week begins Sunday. | Add editable settings for workdays, hours, week start and each employee's actual shift/off days. Change them before payroll if the company's calendar differs. |
| Vacation/day-off boundary | Weekly off days suppress shifts that start on that local weekday. An overnight shift that began the prior workday is allowed to finish after midnight. | Shift-start-day convention avoids truncating a valid night shift. Change coverage calculation if company policy treats any calendar-day overlap as leave. |
| Missing punches | One punch is incomplete/needs review; never infer an absent clock-out or apply money deductions until reviewed. | HR resolves via an audited adjustment. |
| Monthly factor ambiguity | Expose the screenshot's `1.5` as a rule. Interim interpretation: when a monthly rate is entered, convert it to weekly as `monthly amount × 12 ÷ 52 × monthly factor`; the factor defaults to 1.5 and is shown in the calculation explanation. | This intentionally favors the explicit meeting default over the older plan's unset rule. Confirm the intended business meaning and change the formula in the pure rules engine; do not silently alter already-closed periods. |
| Cut-off field ambiguity | Treat the screenshot's final `0` as extra deduction-free minutes after the configured lateness/early-departure grace. If the configured threshold is exceeded, charge the full measured minutes (matching the confirmed late rule when this extra value is zero). | Clearly named and editable. Confirm whether it instead means a rounding/cut-off interval and adjust the rule engine. |
| Early-arrival bonus | Keep default ratio 0; early minutes have no payroll effect unless the ratio is explicitly raised. | Editable global/per-employee rule. |
| ZKTeco protocol | Keep ADMS ingestion and LAN pull behind a `PunchSource` adapter. Do not persist fingerprint templates. Test against a library-level fake/simulator because no physical device is available. | Validate actual model/firmware, Comm Key and ADMS availability against the real terminal before production. |
| Sahl and mobile | Keep clean API/export boundaries; do not build a Sahl integration or mobile client in this scope. | Add adapter/client only after their external contracts are known. |
| Offline map | Remove OpenStreetMap tile requests; use Leaflet's local coordinate grid and local markers instead. | Remote tile images cannot be bundled as a live internet service is unavailable offline. The current grid is approximate and is not a geographic basemap. |
| LAN exposure | Publish only API and web ports on all host interfaces; bind PostgreSQL and Mailpit tools to host loopback. Clients use the web proxy/API and never access the database port. | Windows firewall must allow TCP 5173 and 3000 on the Private profile. Ports are environment-configurable. |
| Host/client mode | Treat the Docker host as the sole database/API owner. The login choice lets a client enter the host IP; the browser web client shares the same host URL and database. | This is a LAN browser client. No offline write queue or automatic cross-client push is added; pages can refresh to read committed shared data. |
| Runtime network policy | Remove all UI runtime CDN, remote font, telemetry, and map-tile references; Compose dependencies are local containers. The default Docker bridge is retained because Docker Desktop did not forward published LAN ports on an `internal: true` network. | Offline app behavior is implemented, but Compose does not firewall arbitrary egress; verify with the host internet disconnected while LAN remains enabled. |
| Backup schedule | Create a full PostgreSQL custom-format backup immediately, then at `BACKUP_INTERVAL_SECONDS` (default one day), keep `BACKUP_RETENTION_DAYS` (default 14). | Scheduled files live in `.dev/backups`; admins can also download a backup, and restore makes a pre-restore safety dump first. |
| Windows packaging | Use the complete Compose stack as the supported host distribution for this iteration; the repository's Electron shell is not yet a self-contained API/Postgres installer. | Add an installer only after bundling host service lifecycle, persistent data location and upgrades. A browser client can connect without a local Node install. |
| Rule storage and units | Store one global JSON rule profile plus sparse per-employee overrides; a missing override field inherits. Store a per-field audit entry for every change. Timed values carry explicit units and are converted by later calculations. | This keeps new rules additive and avoids nullable-column migrations for future policies. `RuleChange` holds old/new values, actor id and timestamp. |
| Rule validation limits | Ratios and multipliers are limited to 0–100; time thresholds to 0–10,080 configured units; absence deductions to 0–365; scheduled hours to 0.25–24; workdays to integer 1–7; week start to 0–6. Device addresses must be IPv4. | Change `numericBounds`/`enumValues` in `apps/api/src/services/rules.ts` if company policy needs a wider range. |
| Rule config client generation | Generate Prisma Client to `apps/api/src/generated-client` because Windows refused unlinking stale files in the previous generated folder. | Generated directories are ignored and recreated by Docker build; imports and Docker ignore rules use the new path. |
| ZKTeco device transport | Support ADMS push ingestion over HTTP with registered serial validation and idempotent raw storage; keep LAN pull adapter/simulator independent. Device timestamps without an offset are interpreted in the device branch timezone. | Device firmware and ADMS settings differ. Validate model, serial, Comm Key and push/pull mode on the actual Eco terminal. |
| Attendance file timestamps | CSV/TSV/TXT/DAT/XLS/XLSX imports accept common headers or headerless ZK rows. Timestamps without a zone use `Africa/Cairo`; numeric PINs without an employee mapping remain importable and reviewable. | Import UI caps files at 25 MB to avoid locking the desktop renderer. Adjust in `DeviceList.tsx` if needed. |
| Spreadsheet library | Use SheetJS `xlsx` 0.20.3 from the official SheetJS CDN tarball, rather than the stale npm registry release. The library is bundled locally; no runtime CDN request is made. | Update package manifests/lockfiles together if upgrading. |
| Meeting 2 demo seed | Provide an additive, idempotent seed with eight employees and six dates (2026-11-30 through 2026-12-05), covering attendance scenarios under the implicit default branch. | Run `npm run seed:meeting-2` inside the API container. Existing records are upserted, not cleared. |
| Legacy employee branch | On default-branch initialization, only employees with a null home branch are assigned to the implicit Main Office; existing non-null branch assignments remain intact. | This avoids overwriting historical assignment data while making unassigned legacy employees usable. |
| Final validation environment | Docker Desktop became unavailable after an image export I/O failure; subsequent CLI calls could not find its Linux engine pipe. Do not repair by deleting or recreating Docker storage. | API/local focused tests and builds were used; rerun full integration suite and clean Docker build when the engine is healthy. |

## Manual attendance and simulator

| Topic | Decision | Why / how to change |
|---|---|---|
| Working branch | Work on `feature/meeting_2`, created from local `feature/meeting-2`, because the user corrected the mission's initial branch instruction. | The exact underscore branch did not exist at start. This new branch name matches the user's explicit request. |
| Manual punch storage | Store manual punches in `RawPunch`, with nullable `deviceId`, a direct `employeeId`, immutable history through replacement rows, source/reason/actor fields and soft void fields. Keep the existing day-level `AttendanceRecord` for classifications, leave and absence. | This lets device, manual and imported punches flow through the same dedupe/classification code while leaving device rows intact. Manual rows use the employee's device ID or employee code as their local pin label. |
| Existing role policy | Attendance writes follow current API auth: only active `admin` and `hr` users are admitted. | There is no view-only role or attendance-specific permissions model in this branch. Add a permission field only if roles are introduced. |
| Simulator protocol | Use only the TCP protocol subset actually called by the installed `@graphland/zkteco` driver (connect, get info, buffered user/log reads, time, device enable/disable and exit). | UDP is optional per the request. The simulator uses an explicitly configured IP/port and the same production SDK. It does not emulate biometric enrollment or fingerprints. |
| Future manual punches | Reject timestamps in the future for all current roles. | The current app has no separate attendance-admin permission. Relax only after a dedicated, audited setting exists. |
| Closed payroll | Check both the day record lock and containing closed `PayrollPeriod` before manual writes. | Records can exist before their daily row is first materialized, so checking only `AttendanceRecord.closed` is insufficient. |
# Desktop packaging decisions

## 2026-12-12 � packaging architecture
- **What:** Keep the existing Electron shell as the desktop direction; do not claim it is a complete offline installer yet.
- **Why:** The repository's app is React/Vite + Electron and Fastify/Prisma, but Prisma is configured for PostgreSQL (`DATABASE_URL`) and Compose supplies the only documented database runtime. Shipping a client-only Electron build would not provide Host mode or offline storage, while changing to SQLite requires a provider/schema/data migration and broad integration validation. That cannot be safely represented as production-ready by adding installer metadata alone.
- **How to change:** Implement and test a production backend supervisor plus an embedded portable PostgreSQL distribution (including platform lifecycle, backups and upgrades), or migrate the data layer to SQLite with additive migration/rollback and validate payroll/attendance parity before enabling packaged Host mode. Keep Docker/PostgreSQL development behavior intact.

## 2026-12-12 � baseline limitations
- **What:** Use available checks as the baseline and record failures accurately.
- **Why:** Compose lacks `.env`/`.dev/runtime.env` credentials, and the initial desktop install has no local Vitest binary. No secrets will be generated or checked in just to make the baseline green.
- **How to change:** Follow `docs/LOCAL_DEVELOPMENT.md` to create local runtime settings, start Docker and run the documented tests.

## 2026-12-12 � embedded Host runtime
- **What:** Preserve the PostgreSQL Prisma provider used by development and add a platform-specific PostgreSQL 16 runtime under Electron, using `embedded-postgres@16.16.0-beta.19`.
- **Why:** The current data layer depends on PostgreSQL-specific schema types and existing SQL assumptions; swapping to SQLite would risk schema and payroll behavior. PostgreSQL binaries can run offline and support LAN writes while the database remains bound to loopback.
- **How to change:** Replace the beta wrapper only after a supported production-grade manager provides bundled platform binaries, persistent lifecycle, migration/backup handling and clean-machine tests. Docker Compose remains the development stack and keeps PostgreSQL behavior.
- **Ports/data:** API defaults to TCP 43827 on LAN; DB defaults to TCP 43828 on loopback. If occupied, an available nearby port is selected and saved in `config/desktop.json`. Windows per-user data goes under `%APPDATA%\\Tickin`; `TICKIN_DATA_DIR` overrides it.
- **Current caveat:** Existing backup routes call `pg_dump`/`pg_restore`, which the embedded binaries package does not ship. In-app backup and restore must be implemented/validated before any production-data release.

## 2026-12-12 � installer scope
- **What:** Configure NSIS x64, Windows portable, macOS DMG, Linux AppImage and DEB builds, plus a native-runner GitHub Actions matrix.
- **Why:** electron-builder can produce the existing Electron app packages across the supported OS runners while preserving the same Prisma/PostgreSQL runtime.
- **How to change:** Use the documented `npm run dist:* --prefix apps/desktop` commands; signing comes only from CI secrets. The current local Windows run is still validating NSIS/portable output; macOS/Linux artifacts require the workflow runners.

## 2026-12-12 � Prisma CLI audit fixes
- **What:** Added npm lockfile overrides for `deepmerge-ts@8.0.2` and `effect@3.22.6` while retaining Prisma 6.19.3.
- **Why:** `npm audit` identified four high-severity findings in Prisma CLI transitive config dependencies. Forcing Prisma 7 would be a breaking upgrade and outside the safe packaging scope.
- **How to change:** Keep the overrides only while Prisma 6.19.3 API/schema generation, TypeScript compilation and runtime smoke continue to pass; remove the overrides when Prisma ships a compatible fixed Prisma 6 dependency range. Both API audit (including dev deps) and runtime smoke currently pass.

## 2026-12-12 � preview release caveats
- **What:** Produce Windows preview artifacts while documenting blockers to general production use.
- **Why:** The bundle now launches, but automatic backup/restore, Host/Client wizard and DB-less client mode, tray/firewall/autostart/sleep controls, upgrade rollback, diagnostic export and clean-machine deployment have not been completed or tested.
- **How to change:** Complete the outstanding items in `MANUAL_CHECKS.md` and `docs/DEPLOYMENT_CHECKLIST.md` before calling this production-ready or entering real payroll data.

### CI packaged smoke decision
The macOS and Linux matrix jobs invoke the same packaged-app startup smoke as Windows; Linux wraps Electron in Xvfb because hosted runners are headless. The current smoke validates startup, static assets, health and CSP, not interactive business workflows.

### Arabic documentation correction
The previous Arabic installer license and install guide contained invalid replacement characters. Replaced them with UTF-8 Arabic, added a separate Arabic install guide, and linked it from the English guide. This remains a preview translation and needs native-speaker legal/product review before public release.

## Fixes round 2 decisions

- Branch from `feature/desktop-packaging` because it exists and was the first base named in the mission.
- The current API is a single process per deployment. A process-local per-device queue prevents collisions inside that process; multi-replica deployments require a database lease and are unsupported for device polling until then.
- Default new-device polling interval is 60 seconds, matching the requested gentle default; the existing `pollSeconds` field remains the configuration source and is clamped to 15�7200 seconds.
- The first iteration prioritizes serializing actual device sessions and adding a concurrency regression test. The requested retries/backoff, cursor, circuit breaker and strict simulator remain explicit caveats rather than being represented as complete.

## fixes-round-2 decisions (2026-12-23)

- Password CLI flags are parsed by a pure helper because Electron's packaged `argv` omits the development script argument; the CLI mode skips the app single-instance lock and requests the already-running local API directly. A different `--data-dir` is rejected while another app is active.
- Password policy for interactive self-change and local/admin temporary resets follows the current task's explicit 8-character minimum; the existing email invite/reset link retains its existing 12-character policy. Password hashes continue to use the app's bcryptjs cost 12 implementation.
- Password changes increment `tokenVersion`; temporary passwords require a change before other authenticated API routes work. Generated/temporary plaintext is shown once and never written to the reset log.
- Offline recovery key was not implemented in the first A pass. Do not describe it as available. Implement it in this branch or leave A as DONE-WITH-CAVEATS and list it for manual follow-up.

## Fixes round 2 — B decisions (2026-12-23)
- Arabic number formatting defaults to `ar-EG` Arabic-Indic digits; the UI exposes a Western-digit preference. This follows the requested locale-correct formatting and keeps conventional Arabic display by default.
- The translation crawl covers every registered route in English and Arabic, but does not claim to exhaust every nested dialog or export artifact. PDF/XLSX text and Arabic glyph shaping remain manual review points.
- API responses preserve existing error text for compatibility while the desktop UI maps HTTP error codes to localized messages. New client surfaces should use `apiErrorKey` and avoid rendering server prose directly.
- Rules currently have no effective-date dialog/workflow. Existing shift assignments have effective dates; rules are currently versioned by history and apply to future calculations under existing payroll-close protections.

## Fixes round 2 — C decisions (2026-12-23)
- The SDK count fields are treated as completeness signals only when they are present as non-negative integers; a mismatch fails the whole snapshot before persistence. This is safer than accepting the SDK parser's fixed-width partial result. If a real firmware reports a capacity rather than actual count, inspect its info response and adjust this guard for that model.
- The app's pull-only sync does not disable the device. A re-enable watchdog was not added because no polling, test-connection or sync path issues disable commands. Any future device mutation must restore enabled state in `finally` and add startup recovery.
- Simulator default profile is `eco-terminal-strict`, with a one-session limit, 250 ms connect spacing and 200 ms inter-chunk latency. These are simulation assumptions, not measurements from the Eco firmware. `slow-wifi` provides slower chunks, shorter idle timeout and clock offset/drift metadata.
- An ADMS receiver already exists and routes ATTLOG to source-tagged raw punches; a simulated ADMS terminal and transparent TCP fault proxy were deferred. The simulator's direct protocol fault modes cover timeout, truncation, corruption, auth failure, offline, slow, flapping and reboot only.
- Probe is read-only and by default only queries connect, device info, users, attendance and clock. Optional `--test-second-session` attempts one additional read-only session. Probe does not disable, clear, restart or set the terminal.

## Desktop reliability round — item 1 decisions (2026-12-24)
- New devices default to 60 seconds; existing saved intervals are retained. Poll startup waits one jittered configured interval so restarting the API does not immediately reconnect to every terminal.
- Poll jitter is ±10%, with a hard 15-second floor. Manual sync is debounced for five seconds and shares the same process queue and retry circuit as background sync.
- ZKTeco's installed SDK returns full attendance snapshots and does not expose a durable incremental cursor. Keep full reads and idempotent database deduplication; do not invent a cursor that could skip punches.
- Device read-only UI refreshes expose process-local retry state with DB status. A distributed lease/live notification channel is required before running multiple poller replicas or claiming immediate cross-client live status.

## Desktop reliability round — item 5 decisions (2026-12-24)
- An inherited rule input is read-only until its per-field switch is changed to override. This prevents a value that looks editable from being omitted as `null` on save.
- Reset-all writes null for all known rule fields through the existing authenticated rules API and records inheritance changes in the existing `RuleChange` audit. It is an immediate persisted action, not an unsaved draft.
- Existing global/employee override storage and payroll formulas remain untouched. The repository has no employee-profile route; this round does not create a new profile information architecture solely to duplicate rule controls.

## Desktop reliability round — item 7 decisions (2026-12-24)
- Packaged Tickin is a per-user local desktop app. Its embedded API and database bind only to loopback; Host/Client LAN service belongs to the Docker deployment, not the packaged runtime. This removes unsolicited inbound firewall prompts and narrows local API exposure.
- The exact user-visible startup message was not provided, and the existing built executable predates current source. Treat `0.0.0.0` binding as a verified unsafe configuration and plausible cause, not proof of the reported dialog. The new smoke logs catch known dialog paths; collect the documented logs if a different error remains.

## Desktop reliability round — item 6 decisions (2026-12-24)
- Rule versions store full value snapshots per scope and effective date. Same-date later edits take precedence by creation timestamp; a change never overwrites an earlier version.
- Attendance and payroll use each work date's applicable version. Payroll base amounts are apportioned by day using the unchanged weekly-rate and payroll math; line items are merged by type/rule/source/unit after each day is calculated.
- A migration cannot infer historical values from old audit timestamps; current persisted values are installed as a baseline effective 1970-01-01. Earlier history rows keep a null effective date.
- Saturday is the default payroll week start for new installations as requested. Existing stored week-start preferences are retained because an old Sunday value may be intentional.
- The effective-date dialog defaults to next week. Closed periods are protected, but no audited reopen UI is present, so affected dates are refused. Impact preview currently reports affected active employee count only and explicitly discloses that a monetary dry-run is unavailable.

## Desktop reliability round — item 2 decisions (2026-12-24)
- Durations remain stored/calculated in the existing canonical minute fields; conversions are display/export only.
- The app-wide unit default and per-screen overrides use local preferences. Per-screen choice takes precedence, preserving user choice independently between Attendance and Reports.
- A workday displays as 480 minutes until a caller supplies shift length; the configurable employee-shift-derived day length is a follow-up.
- Payroll breakdown rows keep their calculation unit so quantity and formula remain auditable. Report attendance quantities use the selected unit, with that unit named in PDF text and CSV/XLSX column names.
- Existing rule value/unit pairs were preserved because changing their storage representation risks altering established calculations.

## Desktop reliability round — item 3 decisions (2026-12-24)
- Expose closed payroll periods as immutable, read-only saved snapshots; do not recalculate them in the history detail view.
- Paginate payroll history at 20 rows, cap requested page size at 100, and preserve the existing current-period route contract.
- Existing entity audit models are not sufficient evidence for a complete activity ledger. Document missing audit categories and do not label them as implemented.
- Preserve all history indefinitely; no retention or cleanup job is added.

## Desktop reliability round — item 4 decisions (2026-12-24)
- Build the report hub from report types supported by existing attendance/payroll endpoints; do not suggest unsupported department comparison or device audit data is available.
- Use bundled MUI progress bars as small accessible summaries to preserve offline operation and avoid adding an unneeded network-dependent chart package.
- Keep the existing PDF/Excel/CSV and daily employee report flows while improving their selection and summary presentation. Do not alter report or payroll formulas.
- The attempted Playwright crawl timed out at initial dashboard navigation; treat browser accessibility, screenshots and visual PDF checks as unverified.

## Desktop packaging follow-up
- Electron `userData` (Chromium profile and instance lock) is explicitly resolved to the same app data root used for DB/config before `requestSingleInstanceLock()`. This makes packaged `--data-dir` and isolated smoke runs use a writable, consistent profile.
- `smoke-runtime` now preloads the API's existing Node user-info shim; Node 24 on this restricted Windows runner otherwise throws `uv_os_get_passwd ENOMEM` before the disposable database starts.
