# Meeting 2 implementation progress
## UI polish mission (2026-12-10)

- **Branch:** `feature/polishing_main_design` was already checked out and points to the `feature/meeting_2` baseline. Both requested base names exist; the exact `feature/meeting_2` was used. No branch recreation was needed.
- **Baseline:** Docker Compose rebuilt and started API/web/database/Mailpit successfully. Meeting 2 seed completed with eight demo employees and six days of sample attendance. API TypeScript build passed; desktop tests passed **61/61**. Vite production output succeeded; the package script then failed because `electron-builder` is unavailable. This seed is additive; the existing PostgreSQL volume was kept.
- **Audit findings:** Shell gutters were responsive but content lacked a min-width guard; header action/text alignment needed a shared constraint; table gutters varied and wide tables could expand the page. Employee/device/branch search and create controls were visually detached from their data tables. Attendance filters/actions and report filters lacked a section boundary, and attendance/report tables used a second border treatment. User records lacked a card surface. Dashboard stats/content, payroll period and summary, rules groups, backup panels, branch map and simulator panels already use cards. Current development flags show the simulator; branch management is hidden.
- **Before screenshot audit:** At 1366×768, dashboard cards are aligned and readable. Employee and device screens have controls separated from their tables; table rows have ample height but the filter area feels detached. Attendance has loose controls above a long unboxed table, so the scan path is unclear. Reports similarly leave filters and result tables ungrouped. Payroll, rules and backup have clear section cards; the Arabic rules screen includes existing raw translation keys. The user screen is a long flat table. Login is centered with the existing split hero. No screen had document-level horizontal overflow in the tested states. Raw Arabic rules keys are a pre-existing translation issue and are outside the permitted wording scope.
- **Phase A — shared rhythm:** DONE. Main content has a min-width guard, page headers constrain text/action widths, table cells share 12 px vertical/16 px inline padding, and navigation/card spacing follows the shared scale. Responsive layout was checked at 390, 1366 and 1920 px. Theme colors, font, typography and behavior are unchanged.
- **Phase B — section boxes:** DONE. Added `SectionCard` and applied it to employee/device toolbars and tables, attendance filters/table, report filters/results and user table; existing card groups were normalized. Modal and drawer screenshots were reviewed in all four language/theme modes. Screenshot set: 92 before and 92 after images (44 screen states, 44 dialogs and 4 mobile drawers in each set).
- **Phase C — product name:** DONE. Replaced user-visible product labels with `Tickin` in English, Arabic and French, browser title, README, API report/email headers, OpenAPI title, Compose mail sender and launcher/docs. Internal package, database, service and environment identifiers remain unchanged.
- **Validation:** Desktop Vitest **61/61 passed**; API TypeScript build passed; Vite production build passed (existing large-chunk warning). Playwright covered 10 routes in four language/theme modes and at 390/1366/1920 px: zero console errors and horizontal overflow; browser egress interception recorded zero external requests. Modal/drawer screenshots and keyboard Tab/Escape smoke checks passed. Clean no-cache API/web Docker build passed; rebuilt services healthy and demo data remained available on the existing PostgreSQL volume. `git diff --check` passed.
- **Known issues / manual follow-up:** `electron-builder` is absent, so no packaged Windows executable or installer metadata could be validated. Arabic Rules currently exposes pre-existing untranslated keys; these were left unchanged because this mission forbids wording edits beyond the product name. Browser requests were tested with non-loopback egress blocked, but the host OS / Docker bridge was not globally disconnected from the internet. Verify real Windows scaling, printed PDFs and host/client offline use manually.
- **Ordered plan:** A, B and C are complete. Screenshots are in `docs/ui-polish/before/` and `docs/ui-polish/after/`; see `DECISIONS.md` and `MANUAL_CHECKS.md` for scope and owner checks.


Source: `meeting_2.md` and its execution prompt. Earlier meeting work used `feature/meeting-2`; the manual-attendance/simulator mission is on the user's selected `feature/meeting_2` branch.

## Ordered plan

1. Task 1 â€” gate multi-branch UI and use an implicit default branch.
2. Task 2 â€” offline assets, LAN host/client mode, containerized host, backup/restore, Windows packaging.
3. Task 3 â€” ZKTeco adapter, simulator, import fallback, user mapping, polling.
4. Task 4 â€” attendance classification, daily review and audited corrections.
5. Task 5 â€” editable global and per-employee rules with history.
6. Task 6 â€” weekly payroll calculations, period locking and breakdown.
7. Task 7 â€” employee/overall reports and offline-safe PDF/CSV export.

## Baseline

- **Status: DONE-WITH-CAVEATS.** `feature/meeting-2` created. `docker compose -f deploy/docker-compose.yml up -d db mailpit` succeeded. `py scripts/dev.py` started the existing hybrid development app and its readiness check received API health 200; it printed frontend/API/Mailpit links. The existing stack keeps API and UI on the host, so this is not yet an all-container baseline. PostgreSQL and Mailpit are Docker containers.
- **Status: DONE.** API baseline `npm run build` passed.
- **Status: DONE-WITH-CAVEATS.** Frontend build passed when directed to a fresh `.dev/baseline-build` output directory. The default `dist` build path is currently locked by a Windows process and fails during cleanup; retry when stale processes are stopped.
- **Status: DONE.** Installed the missing `vitest` dev dependency and replaced the stale API integration test with current `/api/health` proxy and protected `/api/employees` checks. Baseline `npm test -- --run`: **2 passed** against the running dev app.
- **Status: DONE-WITH-CAVEATS.** Node 24.16, npm 11.13, Python 3.14.6, Docker 29.9.3 and Compose 5.7.0 are present. `pnpm` is not installed; repository packages use npm lockfiles, so use npm rather than changing package management.
- The working tree contained pre-existing edits to `TODO.md`, an untracked `meeting_2.md`, and an untracked hosting estimate. These are preserved; do not discard or silently include unrelated edits in task commits.

## Tasks

| Task | Status | Work / validation | Known issues |
|---|---|---|---|
| 1. Single branch | DONE | Added `VITE_MULTI_BRANCH_ENABLED` / `MULTI_BRANCH_ENABLED` gates (default off), hid branch navigation, direct branch page, dashboard panels, employee/device selectors and columns, login feature callout, and payroll branch column. API idempotently creates `DEFAULT` / â€œMain Officeâ€ (`Africa/Cairo`), assigns new employee/device records there, and backfills only employees with a null home branch; branch models/data remain untouched. API build, frontend production build, 3 Vitest checks, API health (200), and frontend HTTP (200) passed. Commit: `b159780` plus null-assignment fix `08f37ac`. | Set both flags to `true` to re-enable multi-branch UI and API assignment. |
| 2. Offline and LAN | DONE-WITH-CAVEATS | Added Dockerfiles/Compose services for API, web, database, Mailpit and scheduled backup; `scripts/dev.py` now builds/starts everything, checks health and prints the LAN link. Added login Host/Client selection, configurable LAN URL, local assets/no remote map tiles, admin backup download/restore API and UI, automatic backups, CLI restore with confirmation, Windows firewall docs. Clean image build passed; API/frontend builds and 3 Vitest checks passed. API/web health passed at localhost and LAN IP. Signed admin backup download returned 200/20,430 bytes; restore succeeded with a safety backup retained. Two simultaneous employee writes were visible through localhost and LAN frontend clients; the DB was restored to its pre-test snapshot afterward. Commits: `0aa8474`, `e78c40a`. | Offline behavior was exercised without external assets but Compose egress was not firewall-blocked. No self-contained Windows host installer; LAN browser client works. Actual second PC/firewall verification remains manual. |
| 3. ZKTeco | DONE-WITH-CAVEATS | Added serial-validated ZKTeco ADMS `ATTLOG` ingestion with idempotent raw-punch persistence, branch-local timestamp conversion, scheduled user/PIN synchronization, manual sync status, and CSV/TSV/TXT/DAT/XLS/XLSX import with unmapped PIN preservation. Simulator handshake, duplicate replay, unknown serial/PIN, parser, and import checks passed in the prior Docker session; current local import/device focused tests pass. Commits: `28cf9f7`, `e751c38`. | Physical Eco terminal is unavailable. ADMS path depends on firmware/configuration; direct TCP 4370 pull should be verified on the real unit. Docker is currently unavailable, so latest changes could not be exercised end-to-end. |
| 4. Attendance vs shift | DONE | Shift classification, configurable duplicate window, raw punch preservation, daily review/correction audit, night-shift handling and 27+ table-driven boundary cases are present. Nearby punch deduplication was corrected and tested. Focused local attendance tests pass; prior Docker ADMS duplicate flow passed. Commit: `c97aab5`. | Current Docker outage prevents rerunning the whole-stack validation. |
| 5. Rules/settings | DONE-WITH-CAVEATS | Added validated global defaults and per-employee sparse overrides, inherit behavior, Arabic/English/French RTL-aware settings UI/tooltips, and transactional per-field history. Added additive schema SQL plus rollback. API integration covers defaults, invalid values, edits, inherit and history; Vitest covers rule cases. Prisma validate/generate, API build and frontend production build passed before final integer-boundary tightening; repeat full validation on the final branch. | Existing deployment relies on Prisma `db push`; SQL migration is additive but the repository has no established Prisma migration baseline. Closed payroll period snapshots are handled in Task 6 before rule changes can be guaranteed not to affect already-closed periods. |
| 6. Weekly payroll | DONE | Weekly calculations use global/employee rules, snapshots when closing periods, visible deduction breakdown and day links. Fixed fixtures include hand-checked arithmetic. API build and focused payroll tests pass. Commit: `8f808f2`. | Latest UI build emits an existing large-chunk warning; no runtime issue observed. |
| 7. Reports/PDF | DONE-WITH-CAVEATS | Per-employee/combined PDF, ZIP, CSV and three-sheet Excel exports are implemented; added shift and early-arrival/deduction details. Arabic PDFs were generated, text-extracted and rendered for visual inspection in the previous Docker session. Additive eight-employee/six-day demo seeder is included. Commit: `9d14fdd`. | XLSX endpoint and final report changes could not be runtime-checked after Docker Desktop lost its engine pipe. Recheck on a working Docker host; owner should confirm Arabic PDF rendering on their PC. |

## Final validation (2026-12-08)

- Latest API TypeScript build: passed.
- Focused desktop tests: **28 passed** across attendance import, ZKTeco/device, classifier, rules and payroll suites.
- Full desktop test command: **58 passed, 3 failed**. All three failures are the existing live API proxy integration tests because `localhost:5173` is not running; Docker Engine is unavailable (`dockerDesktopLinuxEngine` pipe missing).
- Desktop Vite production bundle: passed (1,097 modules; 1.3 MB JS chunk warning). The package build script then could not run `electron-builder` because it is not installed, so no Windows installer was produced.
- `git diff --check`: passed before documentation updates.
- Earlier in this turn Docker was healthy long enough to run the ADMS simulator E2E and generate/extract/render Arabic reports. A later image export produced an I/O error; restarting Docker Desktop did not restore the engine.
- Offline egress blocking and a clean from-scratch Docker build remain unverified due the Docker engine failure. See `MANUAL_CHECKS.md`.

Update this table after each task and record each task commit hash.


## Manual attendance and simulator mission (2026-12-09)

Branch: `feature/meeting_2`, created from the existing `feature/meeting-2` base per the user's branch correction.

### Ordered plan

1. **Baseline and design** — inspect the selected branch, run Compose/API/web and current tests, record baseline and decisions.
2. **Manual punch foundation** — additive/reversible schema for sourced punches, audited versions/voids and manual status; protect closed payroll periods and preserve device raw rows.
3. **Manual attendance workflows** — quick add, shift fill, bulk/group operations, review/conflict queue, audit visibility and device outage awareness in the existing localized design.
4. **Network simulator** — implement the ZKTeco TCP subset used by the real `@graphland/zkteco` client, expose control API/CLI/scenarios/failure injection, and gate app controls behind a dev flag.
5. **Integration and safety** — reconcile manual/device duplicates, flag mismatches, mark simulator source, warn before closing periods with simulated punches, and add safe simulator-data cleanup.
6. **Docs and validation** — document commands/protocol/manual real-device checks; run tests, Playwright/browser checks, clean build and offline validation where available; record caveats and commit each phase.

### Baseline

- **Status: DONE-WITH-CAVEATS.** Docker stack launched via `py scripts/dev.py`; PostgreSQL, API, web and Mailpit reported healthy. API TypeScript build passed. API/web remain running in the shared Compose stack.
- **Status: DONE.** Frontend test suite after stack readiness: **61 passed**. An initial concurrent run before API/web readiness had three proxy failures (502); rerun after startup passed.
- **Status: DONE-WITH-CAVEATS.** Existing Compose configuration uses `prisma db push`, not versioned production migrations. New schema changes will be additive and accompanied by SQL apply/rollback scripts; clean and rollback validation will be performed against a disposable local test DB where possible.
- Existing model has only device-linked `RawPunch` rows. Daily attendance is derived from those rows plus an `AttendanceRecord`; `/attendance/corrections` directly overwrites the daily punch pair with a single reason audit row. Roles currently authenticate only `admin` and `hr`; no view-only role exists.
- The native driver is `@graphland/zkteco` TCP/UDP client. Device sync downloads user rows and the complete attendance log on each poll, then deduplicates at the database key `(deviceId,pin,punchedAt)`. Simulator target is this actual driver path; simulator protocol scope will be measured from this library's command implementation.
- Existing attendance imports are file parsing in the desktop and upload to `/devices/:id/import-attendance`; imports are currently persisted in `RawPunch` without source metadata. Existing leave is represented in `AttendanceRecord` with `leaveKind`; absence notification is already payroll-aware.

| Phase | Status | Work / validation | Known issues |
|---|---|---|---|
| 1. Baseline and design | DONE | Branch `feature/meeting_2`; baseline commit `87885df`; baseline API build and 61/61 frontend tests recorded above. | |
| 2. Manual punch foundation | DONE-WITH-CAVEATS | Added sourced manual rows, replacement/void audit, direct employee relation, `PunchAudit`, safe guarded SQL rollback, closed-period protection and transactional recompute. API typecheck passes. | Existing correction endpoint remains for compatibility; new attendance UI uses source-preserving punch endpoints. SQL rollback has not been run against a disposable database. |
| 3. Manual attendance workflows | DONE-WITH-CAVEATS | Added quick add/edit/void, assigned-shift fill, bulk preview/import, group day status, conflict review/resolution, audit display and offline-device shortcuts. Desktop builds and 61/61 tests pass. Playwright/Edge attendance and simulator pages render with no page errors; deep links now initialize their date/employee filters before loading and stale fetches are ignored. Screenshot saved under ignored `.dev/manual-attendance-page.png`. | Owner should verify the updated filters and all dialogs at the normal window size and in Arabic RTL. |
| 4. Network simulator | DONE-WITH-CAVEATS | Added an actual TCP simulator/control page+API/CLI, scenarios, failures, persistent state, buffered data chunking, Compose profile and dev-gated app controls. Installed production driver connected and fetched 20,002 logs; app sync fetched simulated users/punches. | `getTime()` in the installed SDK appears to decode the ACK header as time; verify against physical hardware. Simulator does not emulate fingerprints/enrollment or UDP discovery. |
| 5. Integration and safety | DONE-WITH-CAVEATS | Device sync tags simulator data; nearby manual punches link without double counting; mismatch queue is audited; payroll close requires confirmation when sim rows exist; admin cleanup removes only sim source and recomputes affected open days. Manual create/edit/void API flow and audit confirmed. Reports now carry manual/simulator source fields into CSV/XLSX and mark PDF punch sources. | Payroll warning/lock and cleanup endpoint still need end-to-end click-through on final build; simulator cleanup behavior is documented for owner verification. |
| 6. Docs and validation | DONE-WITH-CAVEATS | Added `AGENTS.md`, manual attendance/simulator guides, README references, manual hardware checks, protocol test script. API and Vite builds pass, 61/61 Vitest; production SDK read 20,002 records on host TCP and 6 through Compose TCP, API sync mapped 8 users and inserted 2 simulated punches, manual create/edit/void produced 3 audit actions, Playwright/Edge attendance and simulator pages render without page errors. | Compose services now start healthy. No host-wide offline egress test or physical Eco/second-PC check. Windows installer remains unavailable. SDK `getTime()` decoding still needs real terminal confirmation. Vite reports an existing 1.35 MB JS chunk warning; Electron packaging still lacks `electron-builder`. |

## Desktop packaging mission (2026-12-12)

### Ordered plan
1. Inspect stack, branch from `feature/polishing_main_design`, capture baseline and select packaging architecture.
2. Implement production desktop/backend/data lifecycle and installer configuration.
3. Add hardening, release automation, platform artifacts, smoke and upgrade checks.
4. Complete end-user/developer docs, manual checks, release notes, validation and commit each phase.

### Baseline
- Branch: `feature/desktop-packaging`, based on existing `feature/polishing_main_design`.
- Stack: Electron 31 + React 18/Vite 8 frontend; Fastify 5/TypeScript API; Prisma 6; PostgreSQL 16. Device communication uses `@graphland/zkteco` TCP client; development simulator is in `scripts/simulator` and Compose profile-gated. PDF code uses `pdf-lib`/`rtl-pdf` with bundled Noto Naskh Arabic font. The UI uses Vite `VITE_API_URL` config and API environment variables; Compose supplies PostgreSQL, API, web, Mailpit and daily pg_dump backup.
- Docker baseline: blocked before startup because required `.env` values `POSTGRES_PASSWORD`, `JWT_SECRET`, and `SEED_ADMIN_PASSWORD` are absent; no `.dev/runtime.env` exists.
- Test baseline: blocked because desktop dependencies are not installed (`vitest` unavailable). `npm ci` was started, but has not completed yet.
- Packaging assessment: existing Electron shell is not wired to start an API or database, and `electron-builder` is absent from package dependencies. Existing Docker setup is not a suitable no-Docker/offline installed runtime. See `DECISIONS.md`.

### Status
- Phase 1 inspection/architecture: DONE-WITH-CAVEATS. A complete offline Host installer cannot be safely claimed until the backend/database runtime architecture is implemented and validated.
- Phases 2�4: NOT DONE. No installer artifacts produced. Remaining work requires a substantial portable PostgreSQL/runtime implementation or tested database migration; do not distribute a UI-only package as Tickin desktop.

## Desktop packaging implementation (2026-12-12)

### Ordered delivery plan
1. Baseline and packaging choice � DONE-WITH-CAVEATS; details and runtime credentials issue are recorded above.
2. Electron Host runtime � IN PROGRESS. Added bundled PostgreSQL 16 runtime, Fastify API process lifecycle, generated admin/session secrets, platform data paths, same-origin UI serving, CSP, single-instance enforcement, port selection, close/splash behavior, local logs, rate-limited login, Vite production guard and platform icon assets. Docker development continues to use its existing PostgreSQL service.
3. Installer and CI � IN PROGRESS. electron-builder targets and a Windows/macOS/Linux runner matrix are configured. Windows unpacked app was created. NSIS/portable artifacts are still being built; macOS/Linux builds are not available on this Windows host.
4. Release validation � PARTIAL. Existing Vitest: **64/64 passed** on the running Compose stack. Embedded PostgreSQL + Prisma schema + seed + Fastify + static UI + auth smoke passed, and the same smoke runner now invokes the full **64-test** suite against its disposable embedded database. Production bundle assertion passed. No packaged UI interaction, upgrade/restore, offline egress, LAN concurrency or physical terminal test has passed yet.

### Environment findings
- Compose started successfully with ignored local runtime credentials. Database container was recreated; the named PostgreSQL volume was preserved. Existing dev stack remains available.
- `npm ci` from scratch was slow: API completed in about 4 minutes and frontend in about 6 minutes due package downloads.
- The first electron-builder pass rejected Electron as a production dependency. Electron and the Vite-bundled UI dependencies were moved to dev dependencies and the lockfile was updated.
- The unpacked Windows Electron app builds with x64 PostgreSQL binaries. At the time of this update the Windows installer pass has not completed.
- Native `embedded-postgres` package smoke on Windows launched PostgreSQL 16.16, ran a query, and stopped it successfully.
- Known blocker: bundled API backup endpoints require `pg_dump`/`pg_restore`, absent from the embedded runtime package. Do not treat backups/restores or upgrade rollback as production-ready until fixed.

### Final packaging validation update (2026-12-12)
- Windows artifacts built on this host: `release/Tickin-Setup-0.1.0-x64.exe` (212,496,628 bytes) and `release/Tickin-Portable-0.1.0-x64.exe` (151,266,605 bytes). The release directory is git-ignored. SHA-256 sums and generated release notes are in `release/SHA256SUMS.txt` and `release/RELEASE_NOTES.md`.
- Packaged Electron smoke passed against the unpacked Windows app with an isolated test database: API + UI reachable, static JS/CSS assets served, CSP present. Time to HTTP-usable UI was **7.26 s**. This was a warm-schema test on this host; clean first-run timing and human login flow were not measured.
- `npm run smoke-runtime --prefix apps/desktop`: **64/64 tests passed** using embedded PostgreSQL 16.16, current schema, seeded admin and built UI. Docker dev-stack full suite: **64/64 passed**. Production asset guard passed with no simulator endpoint/flag, styleguide or source maps.
- Prisma package audit: `npm audit --audit-level=high --prefix apps/api` � **0 vulnerabilities** after locked compatible transitive overrides. Prisma generate/build and runtime smoke passed with overrides.
- Artifact caveats: unsigned; SmartScreen warning expected. NSIS has an EULA placeholder and Arabic/English language choices. ARM64 is not built. macOS/Linux are configured in CI but were not built on this Windows host.
- **Overall status: DONE-WITH-CAVEATS, not production-ready.** Major remaining blockers: embedded backup/restore (`pg_dump`/`pg_restore` unavailable); no safe migration backup/rollback or corrupt-database restore; preview Client mode starts a local DB and lacks reconnect UX; no first-run language/mode/company/device wizard; no tray, start-with-Windows control, firewall rule, sleep blocker or diagnostics export; no packaged Playwright user-flow smoke; no clean Windows install/uninstall, real LAN, real ZKTeco, macOS or Linux machine verification. See `DECISIONS.md`, `MANUAL_CHECKS.md` and `docs/DEPLOYMENT_CHECKLIST.md`.

### Desktop packaging status correction (2026-12-12)
The earlier assessment and intermediate “in progress”/“not produced” statements above are historical and are superseded by the implementation update below. The Windows x64 NSIS and portable builds were completed; see final artifact sizes and checksums in the final validation entry after the current rebuild. Packaging and validations remain DONE-WITH-CAVEATS, not production-ready, for the limitations listed there.

### Final artifact refresh (2026-12-12)
- Packaged metadata identifies version `0.1.0`, build `local`, application source commit `e6c52c0503a64576dfbaf236a0317a19094ab5f6`.
- Final Windows x64 outputs: `Tickin-Setup-0.1.0-x64.exe` 212,421,370 bytes; `Tickin-Portable-0.1.0-x64.exe` 151,268,062 bytes; blockmap 208,020 bytes. SHA-256 values are generated in `release/SHA256SUMS.txt`; generated notes are in `release/RELEASE_NOTES.md`.
- Final packaged startup smoke: PASS; 6.88 seconds to HTTP-usable UI on this host with the isolated, already initialized test database. This does not measure a clean first run or perceived window readiness. Installer cold start is not measured.
- GitHub Actions now invokes the packaged launch smoke on Windows, macOS and Linux (Linux under Xvfb); only Windows was run locally.
- Branch commit for app/package implementation: `e6c52c0`. Subsequent CI smoke portability adjustment is committed separately; the desktop payload hash intentionally names the app source commit above.

### Final Windows rebuild after Arabic localization fix (2026-12-12)
- Final package payload metadata: version `0.1.0`, build `local`, source commit `fdd18bbd48999a80a263e79a3b5eb796f51b3c5e`.
- Final artifacts: NSIS installer **212,421,380 bytes**, portable executable **151,271,664 bytes**, blockmap **208,024 bytes**. Hashes in `release/SHA256SUMS.txt`; release notes in `release/RELEASE_NOTES.md`.
- Packaged app smoke passed after this rebuild; startup to HTTP UI was **7.23 seconds** with the initialized disposable test DB. Clean first-run startup, window-ready timing, memory and report performance remain unmeasured.
- The Arabic installer EULA and Arabic install guide are now valid UTF-8. macOS/Linux jobs are CI-configured but not run from this Windows environment.

## Fixes round 2 (2026-12-21)

- Branch `feature/fixes-round-2` was created from `feature/desktop-packaging` as requested.
- Baseline: API TypeScript build passes. Desktop Vitest: **61 passed, 3 failed**; all three are existing API proxy integration checks refused by absent `127.0.0.1:5173` service. The focused ZKTeco suite passes **8/8** after the first fix.
- **Item 1 � DONE-WITH-CAVEATS.** Reproduction/root cause: inspection found the API poll loop wakes every 15 seconds and has one loop-wide guard, while manual connect/test/sync/time-sync paths opened independent sessions. Added a per-device serialized queue used by all four explicit connection endpoints and scheduled sync, kept cleanup in `finally`, changed the default due interval to 60 seconds and accepted 15-second minimum configuration. Regression test runs 20 concurrent operations on one device and asserts maximum concurrency 1. API build and focused device suite pass. Remaining requested jitter/backoff/circuit breaker/progress/status history, strict simulator and 24-hour test are not implemented; see `docs/device-polling.md` and `MANUAL_CHECKS.md`.
- Items 5, 7, 6, 2, 3 and 4 have not yet been implemented or validated in this execution.

- **Item 5 � DONE-WITH-CAVEATS.** Reproduction attempt: added an authenticated API integration test that creates a temporary employee, writes multiple overrides, reloads them, inherits one field, and confirms another override remains. This passes against the embedded PostgreSQL runtime. The reported UI failure was not reproduced; no unsupported root cause is claimed. UI state sends explicit null for inherited fields, and API validation/upsert persists and audits them. Docker is unavailable, so Compose/Host-Client persistence and payroll-use checks remain unverified.
- **Item 7 � DONE-WITH-CAVEATS.** Reproduction: the existing packaged smoke test launched `release/win-unpacked/Tickin.exe`, served the UI and health endpoint, with startup time **5.65 seconds**; no startup failure was observed. Hardened main-process startup with timestamped diagnostics for data/config, port selection, embedded DB, schema/seed, API readiness and window creation; API timeout now points to log paths; unhandled rejections are logged with details. Main-process build passes. Renderer console capture, offline-device/port-busy/fresh-install cases, and a newly rebuilt installer have not yet been tested.

Validation update: the rebuilt packaged app smoke test also passed, with startup-to-UI **6.57 seconds**. Windows NSIS and portable artifacts were rebuilt; startup renderer console capture and fresh-data/offline-device/occupied-port variants are still outstanding.

Correction to the earlier status line above: Item 5 now has authenticated API persistence coverage and Item 7 now has startup diagnostics and a rebuilt packaged smoke pass, both with the stated caveats. Items 2, 3, 4 and 6 remain unimplemented.

Item 1 follow-up: scheduled poll failures now use a jittered retry backoff (15, 30, 60, then 300 seconds, capped) and clear retry state after success. Added table/consequence tests. API build and focused ZKTeco suite **9/9** pass. Incremental cursor, circuit breaker, strict simulator and 24-hour test remain unimplemented.

Latest validation after device retry update: `npm run smoke-runtime --prefix apps/desktop` passed **67/67 tests** (9 test files). `npm run dist:win --prefix apps/desktop` rebuilt NSIS and portable x64 artifacts; packaged smoke passed in **12.79 seconds**. Updated `release/SHA256SUMS.txt` for both installers. The package build still warns about a 1.35 MB JS chunk; no build failure resulted.

## fixes-round-2 mission (2026-12-23)

### Baseline and plan

- **Branch:** `feature/fixes-round-2` is checked out; no new branch was created.
- **Baseline:** `npm test -- --run` in `apps/desktop` reported **66 passed, 1 skipped, 3 failed**. The three failures are the existing proxy integration tests because `127.0.0.1:5173` is not running.
- **Plan:** A password recovery, then B translation audit and tooling, then C ZKTeco research, simulator and driver hardening.

### A — password recovery — IN PROGRESS

- Reproduction: `apps/desktop/src/main.ts` had no CLI argument parsing, and normal startup acquired the single-instance lock before any recovery processing. There was no logged-in change-password UI.
- Added packaged/development CLI parsing (`--reset-password`/`--reset`, `--list-users`, `--help`, `--version`, `--user`, `--password`, `--generate`, `--data-dir`) and an isolated CLI process path that can use a running local API without the GUI app's single-instance lock. Local recovery uses the configured app data directory and local-only API key. Passwords are omitted from the CLI result log.
- Added additive user security fields, a password audit table and guarded rollback SQL. Added self-change, admin temporary-password reset, forced next-login change, session invalidation, account lockout policy and admin unlock support. The API refuses other authenticated routes until the temporary password is changed.
- Added English/French/Arabic password UI copy and a bilingual end-user guide at `docs/PASSWORD_RESET.md`.
- **Validation:** API TypeScript build passed; Vite production bundle and Electron main bundle passed; 6 targeted CLI/data-path tests passed. Full desktop suite remains blocked only by the three baseline tests needing the web proxy. Embedded runtime smoke first revealed a stale generated Prisma client; after rebuilding runtime artifacts, a retry exited without diagnostics, so API reset through the packaged executable and real Windows console behavior remain unverified.
- **Caveats:** Offline recovery key / first-run recovery-key wizard and packaged Windows running/stopped executable smoke are not complete. Continue to close these before marking A complete.

## Fixes round 2 — B: translations (2026-12-23)
- Status: DONE-WITH-CAVEATS. Completed the rules-page language sweep, filled missing rule-unit/help and French simulator/attendance translations, localized backend error codes on the client, table labels, enum/status labels, dates, numbers and Arabic digit preference. Added terminology glossary plus key parity, plural category and JSX-literal checks.
- Validation: `npm run check:i18n` passes (575 keys); `npm run check:ui-literals` passes; Playwright/Edge crawl passes 10 routes in English and Arabic with no raw keys, page errors or external requests; web production build and bundle safety assertion pass; 69 unit tests pass and 1 is skipped.
- Caveat: full dialog-by-dialog crawl and PDF/XLSX rendered-language inspection are not automated. Full test command still has 3 pre-existing API proxy integration failures because it expects Vite at `127.0.0.1:5173`; these are environment-dependent and unrelated to translation changes.

## Fixes round 2 — C: ZKTeco device reliability (2026-12-23)
- Status: DONE-WITH-CAVEATS. Researched installed SDK framing/session/data behavior, independent TCP/UDP clients, ADMS push endpoints and Egypt 2026 DST reporting. Added `docs/device-behavior.md`, read-only `scripts/device_probe.mjs`, simulator profiles (`eco-terminal-strict`, `slow-wifi`, contract test), per-socket session ids, max-session/idle/connect-interval behavior, configurable chunk size/latency and control-plane profile/session reporting.
- Driver fix: sync and polling now fetch info/users/all attendance before persistence, then reject a snapshot whose parsed counts do not match device-declared `userCounts`/`logCounts`. Existing queue remains per-device, raw punch uniqueness/idempotence remains intact, and failed transfers enter exponential retry. App pull paths never disable the terminal.
- Validation: API TypeScript build passes; simulator contract test passes against the production SDK for handshake, users, empty and 10,001-record chunked reads, repeated full reads, concurrent-session refusal, and truncated/corrupt/auth/timeout faults; API safety unit tests pass (3), locale/format tests pass (3); Node syntax checks pass.
- Caveats: no connection to the physical Eco device was possible. Full transparent fault-injecting TCP proxy, full ADMS device simulator, UDP loss/reorder and hardware calibrated profile are not implemented. The SDK has an observed issue when multiple large response frames coalesce; simulator chunk timing is spaced to exercise its supported path. Device counts, idle expiry, Comm Key, actual concurrency, clock/DST and real firmware behavior require the read-only probe/manual checks. Full desktop test suite still has 3 environment-dependent API proxy failures; a simultaneous Vite build/crawl attempt also hit host memory exhaustion, while the prior standalone web build passed.
- Additional environment note: Docker Compose image builds were attempted with a repo-local Docker config to avoid user-profile files, but the Docker engine named pipe `//./pipe/docker_engine` is absent; container build/start validation could not run in this turn.

# Desktop reliability round (2026-12-24)

Baseline before this round's changes: full desktop Vitest reported 69 passing, 3 failing API-proxy integration tests because the expected Vite proxy at `127.0.0.1:5173` was not running, and 1 skipped. Device-specific tests existed for the process queue and retry delays. Docker Desktop engine was unavailable (`//./pipe/docker_engine` missing). Existing unrelated working-tree changes to `apps/api/src/services/user-actions.ts`, `docs/HOSTING_COSTS.md`, `docs/LOCAL_DEVELOPMENT.md`, and `scripts/dev.py` were preserved.

## Item 1 — device sync and page isolation
- Status: DONE-WITH-CAVEATS.
- Reproduction: source audit confirmed that UI mounts use database GET routes and do not call the physical-device driver; only explicit buttons call `/devices/:id/sync`, `/test-connection`, or `/sync-time`. The previous poll scheduler used a fixed 15-second loop and process queue but manual sync did not enter retry/backoff state. Simulator/SDK contract can reproduce contention with a strict single-session profile.
- Root cause: there was no manual-sync debounce/backoff, initial background poll scheduling was not jittered, and the list UI collapsed in-progress/retry state to online/offline. Repeated 15-second scans could synchronize terminals soon after startup.
- Fix: enforce a 60-second new-device default (15-second minimum), schedule first and later polls with ±10% jitter, skip queued devices, share capped retry/circuit state with manual sync, debounce duplicate manual sync within five seconds, and expose syncing/retrying/circuit-open state on the database-backed Devices page. Existing serialized queues and finally-disconnect behavior remain. Playwright route crawl now fails if page navigation posts a device I/O action.
- Validation: API build passes; 14 device safety/backoff/debounce tests pass; SDK contract passes single-session refusal and normal/full replay/fault scenarios; English/Arabic 10-route Playwright crawl passes with zero page-triggered device I/O.
- Caveats: no actual API+PostgreSQL full sync was exercised against the simulator because Docker Desktop is unavailable. There is no database push channel, cross-process lease for multiple API replicas, real-device 30-minute run, or 24-hour/60x accelerated pipeline test. Strict simulator busy responses are currently connection refusals, not a separate protocol busy ACK.

## Item 5 — employee rule exceptions
- Status: DONE-WITH-CAVEATS.
- Reproduction: UI audit showed every employee field remained editable while `Inherit global` was checked. The payload builder intentionally submitted `null` for inherited fields, so edits entered without first switching to override were silently discarded. The existing DB-backed persistence integration test is conditional and skipped without `DATABASE_URL` plus seed credentials.
- Root cause: UI allowed editing state that the payload explicitly excludes; the API's merge logic also lived inline and lacked focused tests for falsy values.
- Fix: disable inherited controls, preserve explicit `0` and `false` through a shared API merge helper, and add an immediate, translated reset-all-to-global action. Existing transaction + `RuleChange` audit write and attendance/payroll override application remain.
- Validation: 17 rules and exception tests pass, including zero, false, null inheritance, unrelated-field retention and change detection. API TypeScript build passes. Live persistence/restart/Host-Client/payroll verification remains blocked by unavailable Docker/DB.
- Caveats: there is no separate employee profile page in this repository, so the same exception values cannot yet be browsed from a profile screen. Effective dates are not implemented by this item and remain item 6.

## Item 7 — packaged startup error
- Status: DONE-WITH-CAVEATS pending rebuilt-package smoke.
- Reproduction: the previously built `release/win-unpacked` app predates this round and no exact startup dialog text was supplied. Source audit found the packaged API explicitly bound to `0.0.0.0`, which can trigger Windows Defender Firewall prompts for a desktop-local service. Startup also waited the full 60 seconds after an early child-process exit and did not catch renderer `loadURL` rejection.
- Root cause candidate: unnecessary all-interface API bind and incomplete failure reporting. This is a strong candidate, not a confirmed reproduction of the user's exact message.
- Fix: packaged API/PostgreSQL now bind only on loopback; Electron only permits local app URLs; readiness exits promptly if API spawn/process fails and includes the API log tail; renderer console warnings/errors and navigation failures are timestamped; load failures are caught and actionable. Packaged smoke captures Electron output and checks new startup log entries for dialog requests, startup failure, renderer load failure and uncaught exceptions.
- Validation: loopback host test and targeted desktop path/exception tests pass; Electron main bundle builds. Docker remains unavailable. Packaged artifacts have not yet been rebuilt and the enhanced packaged smoke has not been run against a fresh executable.
- Manual check: install the rebuilt Windows setup, launch after fresh install and after reboot, with no device/network connection and with an occupied neighboring port. If an error still appears, attach `%APPDATA%\\Tickin\\logs\\desktop.log`, `api.log`, `postgres.log`, and `.dev\\desktop-runtime-smoke\\electron-console.log` from the smoke run.

## Item 6 — effective-dated rule changes
- Status: DONE-WITH-CAVEATS.
- Reproduction: rule saves overwrote current global/employee values and only wrote an audit change timestamp, so a rule could not reliably be selected for an arbitrary historical work date. Payroll selected one rule set at period start.
- Root cause: no effective-date version store; classification and payroll queried only current settings/overrides.
- Fix: added additive `RuleVersion` storage and `RuleChange.effectiveFrom`, immutable full-scope snapshots, a Rules save dialog (current week / next week / custom), date validation, affected-employee count, closed-period guard, local-date conversion and versions resolved by attendance work date. Payroll now resolves rules per payroll day, retaining the same calculation function and line formulas. Fresh-install week start defaults to Saturday; current explicit user settings are preserved. Added English/French/Arabic strings and migration plus guarded rollback.
- Validation: Prisma client generation and API TypeScript build pass; web production build and i18n/literal checks pass; 20 rules, exception and payroll unit tests pass. Existing Docker/PostgreSQL unavailable, so migration, persisted history selection, closed-period guard and actual payroll preview were not exercised end-to-end.
- Caveats: monetary impact dry-run is not implemented (dialog explicitly says unavailable); no audited UI path to reopen a closed period exists, so a date in one is safely rejected. Existing databases have no historical versions: first access captures the persisted current values as a 1970 baseline, and does not invent effective dates for legacy RuleChange records. Full existing suite, Docker migration/upgrade/rollback and packaged tests remain outstanding.

## Item 2 — duration units
- Status: DONE-WITH-CAVEATS.
- Reproduction: Attendance displayed bare minute numbers; Reports mixed bare minute totals with an ad-hoc overtime hours conversion. Export files had minute-specific columns regardless of display selection.
- Root cause: formatting and conversion were embedded in individual components and exports.
- Fix: added a shared duration formatter/parser for minutes, hours, days and h:mm, with two-decimal hour/day rounding and no decimals for minutes. Added a persisted app default and per-screen unit selectors for Attendance and Reports. Their table cells, report summary chips, PDF attendance details, and CSV/XLSX duration columns use the selected unit; table headers/column names identify it.
- Validation: API TypeScript build, production web build, i18n and UI literal checks pass; 9 shared conversion/format tests pass.
- Caveats: 8 hours is the current day fallback; employee shift length is not wired to display conversion. Rule inputs retain the existing numeric-plus-unit storage to avoid changing rule semantics. Other pages and every PDF/payroll line have not all been converted to the screen selection; full app-wide duration lint/Playwright coverage is not implemented. DB-backed export integration and UI interaction tests were unavailable.

## Item 3 — record history
- Status: DONE-WITH-CAVEATS.
- Reproduction: existing schema retained attendance/punch/rule audits and closed payroll snapshots, but payroll UI had no historical list and there was no unified history screen or persisted device sync-run table.
- Root cause: history was implemented only as entity-specific audit tables/endpoints; payroll periods were fetched only for current-period selection.
- Fix: added a paginated read-only payroll history API and UI with snapshot detail dialog. Existing date picker supports arbitrary past dates; existing per-day attendance/punch audit and Rules history remain. Closed payroll snapshots are read-only.
- Validation: Prisma generate, API build, desktop production build, i18n and UI-literal checks pass. History UI/API could not be exercised against PostgreSQL because Docker is unavailable.
- Caveats: unified searchable Activity page, device sync history, attendance range UI, employee monthly history calendar, history exports, audit completeness for login/backup/restore/settings, and long-term performance tests are not implemented. Existing attendance/rule history endpoints also have fixed result limits. See `docs/history-and-audit.md`.

## Item 4 — reports redesign
- Status: DONE-WITH-CAVEATS.
- Reproduction: Reports presented filters and tables only, with no report hub or visual period summary; important duration columns were difficult to compare.
- Root cause: one basic overall report view exposed existing API data without report-specific presentation.
- Fix: added four selectable report cards (attendance, lateness, absence and payroll), theme-aware accessible summary bars, explicit duration-unit handling, and retained the detailed employee/day view and export actions. No remote chart dependency was introduced.
- Validation: API build and production web build pass, as do i18n and UI-literal checks; targeted duration/payroll tests pass. Browser crawl timed out on navigation to dashboard at 30 seconds; no screenshot/axe/PDF visual suite was completed. Docker unavailable.
- Caveats: this is a partial redesign; it does not add department/shift/status filters, comparison trends, saved reports, column selection/grouping, detailed interactive charts, export preview, cross-report PDF visual verification or 150-employee performance numbers. See `docs/reports.md`.

## Round validation status
- Desktop full Vitest: 77 passed, 3 failed, 1 skipped. The three failures are existing `apiIntegration.test.ts` checks that require Vite proxy at `127.0.0.1:5173`; the baseline had the same 3 failures.
- Focused duration/rules/payroll tests pass (duration 9; rules and exception 17; payroll 3; grouped runs included 20 and 12 passing). API TypeScript build, Prisma generation, desktop web build, i18n check and production bundle check pass.
- Playwright i18n crawl was attempted but timed out after 30 seconds on initial dashboard navigation. Docker engine is unavailable, so DB integration, LAN/offline Compose, migration upgrade/rollback and packaged runtime smoke were not run.
- Packaged artifacts were not rebuilt. Release installers/checksums and clean-machine install checks remain outstanding.

- Additional packaged verification: Windows electron-builder completed the NSIS installer and began/continues the portable target. Packaged smoke found Electron's default Chromium profile lock attempted a non-writable default path in this sandbox and exited 0 before startup. Source now sets Electron `userData` to the same resolved per-user/TICKIN_DATA_DIR root before acquiring the lock. A rebuilt package and rerun smoke are pending.
