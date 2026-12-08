# HR System

Monorepo for an Arabic/English/French HR and attendance workspace. It contains a Fastify/Prisma API, PostgreSQL data store, React/Vite UI, Mailpit development inbox, and Docker-based host/client workflow.

## Start the system

Install Docker Desktop with Compose and Python 3.10+. No host Node.js or npm installation is needed. From PowerShell at the repository root:

```powershell
py scripts/dev.py
```

The launcher builds and starts the database, API, web UI, Mailpit and scheduled backup containers. It safely syncs the Prisma schema, creates the initial admin only if missing, waits for API and web health, then prints the localhost and LAN links. On the host PC, open the frontend link. On other PCs on the same LAN, choose **Client (connect to host IP)** on the login screen and enter the host's LAN address, or open the printed LAN frontend link directly. All clients use the same API and PostgreSQL database.

If this is a first run, the generated admin login is saved to `.dev/admin-credentials.txt`. Existing admin passwords are never changed by startup. The initial account is `hradmin` unless `SEED_ADMIN_USERNAME` was configured.

See [docs/LOCAL_DEVELOPMENT.md](docs/LOCAL_DEVELOPMENT.md) for LAN/firewall setup, backup and restore commands, and troubleshooting.

## UI development

Read [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) before changing UI. Start the Docker stack with `py scripts/dev.py`, then while signed in open `/__styleguide` to inspect shared UI states in both themes and LTR/RTL. Run frontend tests with `npm test -- --run`. With Docker running and Microsoft Edge installed, run `node scripts/ui_visual_check.mjs` from the repo root to capture 88 screens at 1440px/1100px across light/dark and English/Arabic, check navigation/profile links, external HTTP calls, empty pages, placeholder text, accessible names and horizontal overflow. Screenshots go to `design/after/`; the private run summary is `.dev/ui-visual-check.json`.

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

## Repository layout

- `apps/api` — Fastify API, Prisma schema, seed scripts and Docker image.
- `apps/desktop` — React/Vite UI, Electron shell and Docker image.
- `deploy` — Compose services for PostgreSQL, API, web, Mailpit and scheduled backups.
- `scripts/dev.py` — one-command Docker startup and health checks.
- `scripts/backup.py` — manual database backup and restore.
