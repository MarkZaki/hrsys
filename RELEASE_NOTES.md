# Tickin release notes

## Unreleased — desktop packaging assessment

- Created the `feature/desktop-packaging` work branch and documented the current Electron/API/database boundary.
- No installable artifacts were produced: the present app requires the development PostgreSQL/Compose runtime and its Electron shell does not supervise that runtime. See `DECISIONS.md` and `PROGRESS.md`.

## 0.1.1 â€” reliability and reporting update

- Paced serialized device polling, added jitter, retry backoff/circuit state, manual sync debounce and page-navigation isolation checks.
- Fixed employee exception controls so inherited values cannot appear editable and be silently discarded.
- Bound the packaged local API to loopback and improved startup diagnostics and packaged smoke logging.
- Added effective-dated rule snapshots, date selection, closed-period protection and per-workday payroll rule resolution without changing calculation formulas.
- Added shared duration conversion and display units for Attendance and Reports, plus unit-aware report export fields.
- Added paginated read-only payroll snapshot history.
- Added focused report views and accessible summary bars.
- Validation caveats: Docker/DB unavailable, packaged smoke and install not run, three baseline API-proxy integration tests still fail without Vite on port 5173, and full history/duration/report requests remain partially implemented. See `PROGRESS.md`.
