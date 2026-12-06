# Meeting 2 implementation progress

Source: `meeting_2.md` and its execution prompt. Work is on `feature/meeting-2`.

## Ordered plan

1. Task 1 — gate multi-branch UI and use an implicit default branch.
2. Task 2 — offline assets, LAN host/client mode, containerized host, backup/restore, Windows packaging.
3. Task 3 — ZKTeco adapter, simulator, import fallback, user mapping, polling.
4. Task 4 — attendance classification, daily review and audited corrections.
5. Task 5 — editable global and per-employee rules with history.
6. Task 6 — weekly payroll calculations, period locking and breakdown.
7. Task 7 — employee/overall reports and offline-safe PDF/CSV export.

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
| 1. Single branch | DONE | Added `VITE_MULTI_BRANCH_ENABLED` / `MULTI_BRANCH_ENABLED` gates (default off), hid branch navigation, direct branch page, dashboard panels, employee/device selectors and columns, login feature callout, and payroll branch column. API idempotently creates `DEFAULT` / “Main Office” (`Africa/Cairo`) and defaults new employee/device records to it; branch models/data remain untouched. API build, frontend production build, 3 Vitest checks, API health (200), and frontend HTTP (200) passed with Docker Postgres/Mailpit healthy. Commit: pending. | Existing unassigned employees retain their prior null assignment; the implicit default applies to new records. Set both flags to `true` to re-enable multi-branch UI and API assignment. |
| 2. Offline and LAN | TODO | | |
| 3. ZKTeco | TODO | | Physical device is unavailable; use simulator and list manual checks. |
| 4. Attendance vs shift | TODO | | |
| 5. Rules/settings | TODO | | |
| 6. Weekly payroll | TODO | | |
| 7. Reports/PDF | TODO | | Arabic PDF appearance must be manually inspected. |

Update this table after each task and record each task commit hash.
