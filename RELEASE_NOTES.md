# Tickin release notes

## Unreleased — desktop packaging assessment

- Created the `feature/desktop-packaging` work branch and documented the current Electron/API/database boundary.
- No installable artifacts were produced: the present app requires the development PostgreSQL/Compose runtime and its Electron shell does not supervise that runtime. See `DECISIONS.md` and `PROGRESS.md`.

## 0.1.2 — rules overrides, reports redesign, and Docker build fix

- Fixed the `/rules` page crash after saving custom rules by normalizing `effectiveFrom` date serialization (`YYYY-MM-DD`) in `GET /rules` and safely slicing ISO timestamps in `RulesPage`.
- Fixed future-dated employee rule overrides disappearing after save by returning active and scheduled `RuleVersion` rows from `/rules` and `/rules/employees/:id`, displaying scheduled chips and banners, and preserving saved scheduled drafts in the UI.
- Redesigned the Reports page to match Tickin's card and spacing system: fixed the blank Employees dropdown (`displayEmpty`), aligned filter control heights, fixed UTF-8 mojibake characters, added date-range presets, upgraded view selector cards and overview bars, and split employee detail durations into aligned tabular columns with units.
- Switched `apps/api/Dockerfile` to `node:22-alpine` with `postgresql17-client` to avoid the BuildKit empty CA bundle TLS error on `postgres:16-alpine`.

## 0.1.1 — reliability and reporting update

- Paced serialized device polling, added jitter, retry backoff/circuit state, manual sync debounce and page-navigation isolation checks.
- Fixed employee exception controls so inherited values cannot appear editable and be silently discarded.
- Bound the packaged local API to loopback and improved startup diagnostics and packaged smoke logging.
- Added effective-dated rule snapshots, date selection, closed-period protection and per-workday payroll rule resolution without changing calculation formulas.
- Added shared duration conversion and display units for Attendance and Reports, plus unit-aware report export fields.
- Added paginated read-only payroll snapshot history.
- Added focused report views and accessible summary bars.
- Validation caveats: Docker/DB unavailable, packaged smoke and install not run, three baseline API-proxy integration tests still fail without Vite on port 5173, and full history/duration/report requests remain partially implemented. See `PROGRESS.md`.
