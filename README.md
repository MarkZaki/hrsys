# Tickin

Monorepo for an Arabic/English/French HR and attendance workspace. It contains a Fastify/Prisma API, PostgreSQL data store, React/Vite UI, Mailpit development inbox, and Docker-based host/client workflow.

## Start the system

Install Docker Desktop with Compose and Python 3.10+. No host Node.js or npm installation is needed. From PowerShell at the repository root:

```powershell
py scripts/dev.py
```

The launcher builds and starts the database, API, web UI, Mailpit and scheduled backup containers. It safely syncs the Prisma schema, creates the initial admin only if missing, waits for API and web health, then prints the localhost and LAN links. On the host PC, open the frontend link. On other PCs on the same LAN, choose **Client (connect to host IP)** on the login screen and enter the host's LAN address, or open the printed LAN frontend link directly. All clients use the same API and PostgreSQL database.

If this is a first run, the generated admin login is saved to `.dev/admin-credentials.txt`. Existing admin passwords are never changed by startup. The initial account is `hradmin` unless `SEED_ADMIN_USERNAME` was configured.

See [docs/LOCAL_DEVELOPMENT.md](docs/LOCAL_DEVELOPMENT.md) for LAN/firewall setup, backup and restore commands, and troubleshooting.

## Developer services

| Service | Host URL |
| --- | --- |
| Web UI | `http://localhost:5173/` |
| API | `http://localhost:3000/` |
| API health | `http://localhost:3000/health` |
| Mailpit inbox | `http://localhost:8025/` |

## Configuration and data

- Copy `.env.example` to `.env` for custom ports, credentials and mail settings. The launcher also generates private runtime values under the ignored `.dev` folder when needed.
- The login screen displays the host's LAN address. Override it with `HOST_LAN_URL` when the PC has several network adapters or a reserved address.
- PostgreSQL data lives in the named Docker volume. Normal Ctrl+C stops services while preserving the volume.
- Automatic backups are written to `.dev/backups` daily (retention is configurable). Admins can download/restore from the UI. CLI commands: `py scripts/backup.py backup` and `py scripts/backup.py restore <file>`.
- To add the larger branch-management sample set, run `py scripts/seed_demo.py`. To seed the single-branch Meeting 2 sample with eight employees and six days of punches, run `docker compose --env-file .dev/runtime.env -f deploy/docker-compose.yml exec -T api npm run seed:meeting-2` while the app is running. Both seed commands are additive and preserve existing records.
- Set both `MULTI_BRANCH_ENABLED=true` and `VITE_MULTI_BRANCH_ENABLED=true` to restore branch management UI. The default deployment hides it and assigns new employees/devices to the implicit Main Office branch.
- Manual attendance actions are audited and protected by closed payroll locks. See [docs/manual-attendance.md](docs/manual-attendance.md).
- The optional development-only ZKTeco TCP simulator is documented in [docs/simulator.md](docs/simulator.md). It is off by default; enable both simulator flags in `.dev/runtime.env` before starting its Compose profile.
- Device polling defaults to 60 seconds and serializes API sessions per terminal. See [device polling](docs/device-polling.md) for current behavior and limitations.
- ZKTeco protocol research, simulator profiles and the strictly read-only probe are documented in [device behavior](docs/device-behavior.md). Run `node scripts/device_probe.mjs --ip 192.168.1.201 --port 4370` for a real-device profile; from `apps/api`, run `npm run test:simulator` for the SDK-level simulator contract.

## Repository layout

- `apps/api` — Fastify API, Prisma schema, seed scripts and Docker image.
- `apps/desktop` — React/Vite UI, Electron shell and Docker image.
- `deploy` — Compose services for PostgreSQL, API, web, Mailpit and scheduled backups.
- `scripts/dev.py` — one-command Docker startup and health checks.
- `scripts/backup.py` — manual database backup and restore.

## Desktop packaging status

The repository contains an Electron shell, but it is not yet a self-contained production desktop application: it does not launch the API or PostgreSQL database. The Docker/Compose host/client workflow remains the supported deployment. See [desktop packaging assessment](docs/BUILD.md) before attempting to distribute an Electron package.

## Desktop preview builds

An Electron Host runtime and installers are being added. See [docs/INSTALL.md](docs/INSTALL.md) for the current preview boundary, [docs/BUILD.md](docs/BUILD.md) for native build commands, and [PROGRESS.md](PROGRESS.md) for validation. Do not move production payroll data to a preview build until backup/restore, upgrade rollback and clean-machine installation have been verified.

## Recent reliability and reporting work

The current desktop patch includes device polling behavior in [docs/device-polling.md](docs/device-polling.md), effective-dated rules in [docs/effective-dated-rules.md](docs/effective-dated-rules.md), duration display choices in [docs/duration-display.md](docs/duration-display.md), and implemented history/report scope in [docs/history-and-audit.md](docs/history-and-audit.md) and [docs/reports.md](docs/reports.md). Full round status and known gaps are tracked in [PROGRESS.md](PROGRESS.md); real-device and install steps are in [MANUAL_CHECKS.md](MANUAL_CHECKS.md).
