# Local development and LAN hosting

The development launcher runs the complete stack in Docker Compose: PostgreSQL, API, web UI, Mailpit and an automatic backup sidecar. Docker contains Node.js and the npm dependencies; the host needs Docker Desktop and Python only. The first build needs access to package registries and Docker image registries. After images and packages are present, the application itself does not request CDN assets, web fonts, map tiles, telemetry or remote services at runtime.

## Start

```powershell
py scripts/dev.py
```

The script builds and starts containers, waits for Postgres health, lets the API apply the current Prisma schema and seed an initial admin only if missing, then checks the API and web URLs. It prints:

- Frontend on the host PC and its LAN address.
- API address and `/health` endpoint.
- Mailpit at `http://localhost:8025/`.
- The local admin credential file path if this was a new seed.

Press Ctrl+C to stop the containers. The named Postgres volume and backup directory are retained. No `docker compose down -v` is part of the normal flow.

## Host and client PCs

The host PC runs the containers and holds the only database. Clients need no app installation: open the printed LAN frontend URL, or use the login page's **Client (connect to host IP)** mode and enter the host IP. The Vite web container proxies `/api` to the API container; client PCs never connect directly to Postgres. Database writes are handled by PostgreSQL. Refresh a page to see changes made by another client; automatic live push updates are not implemented yet.

The web and API ports default to TCP 5173 and 3000. PostgreSQL (5432), Mailpit SMTP (1025), and Mailpit UI (8025) are bound to localhost only. Allow web and API inbound connections on the Windows host's **Private** firewall profile. In an elevated PowerShell window, if the ports are unchanged:

```powershell
New-NetFirewallRule -DisplayName "HR System LAN" -Direction Inbound -Protocol TCP -LocalPort 5173,3000 -Action Allow -Profile Private
```

Remove the rule when LAN access is no longer needed:

```powershell
Remove-NetFirewallRule -DisplayName "HR System LAN"
```

Use a reserved/static LAN address if clients need a stable bookmark. The launcher identifies the active route address and prints it; set `APP_BASE_URL` in `.env` if invitation emails must use another stable URL. Set `WEB_HOST_PORT` and `API_HOST_PORT` to change the published ports.

## Environment and first admin

For custom settings, copy `.env.example` to `.env` and replace the placeholders with long random values. Never commit `.env`. `py scripts/dev.py` creates `.dev/runtime.env` with private local secrets as needed. The first admin username defaults to `hradmin`; a new generated password is saved to `.dev/admin-credentials.txt`. Startup does not reset existing users or passwords.

The Compose API startup runs `prisma db push --skip-generate` without `--accept-data-loss`, then seeds only when the configured initial username is absent. The project has not yet converted its established schema to versioned Prisma migration history; keep schema changes additive and back up before applying them. No startup command removes existing records.

## Backups and restore

A backup container makes an immediate PostgreSQL custom-format dump and repeats on `BACKUP_INTERVAL_SECONDS` (default 86400 seconds); it removes scheduled dumps older than `BACKUP_RETENTION_DAYS` (default 14). Files are under `.dev/backups` on the host.

Admins can download a point-in-time backup and upload a backup for restore from the **Backup and restore** page. Restore checks the archive and creates a safety dump before changing the database. It uses a single PostgreSQL transaction so a failed restore rolls back. From PowerShell, a manual host-side backup is:

```powershell
py scripts/backup.py backup
```

Restore asks for a typed confirmation and also creates a pre-restore backup:

```powershell
py scripts/backup.py restore .dev/backups/hrsys-<timestamp>.dump
```

The optional `--yes` switch is intended for scripted maintenance after an operator has selected the correct file.

## Seed demo data

The initial seed creates only the admin user. To add the project's demo employees, branches, schedules and devices, run:

```powershell
py scripts/seed_demo.py
```

Demo seed is designed to be rerunnable and does not reset the database. It requires the API dependencies available from the host script's environment; for a fully container-only invocation, use `docker compose --env-file .dev/runtime.env -f deploy/docker-compose.yml exec -T api npm run seed:demo`.

## Validation and troubleshooting

- `docker compose --env-file .dev/runtime.env -f deploy/docker-compose.yml ps` shows service health.
- `docker compose --env-file .dev/runtime.env -f deploy/docker-compose.yml logs -f api web db backup` follows logs.
- `docker compose ... exec api npx prisma db push --skip-generate` applies additive schema state when needed.
- If Docker is not running, start Docker Desktop and retry `py scripts/dev.py`.
- If a port is busy, change `WEB_HOST_PORT` or `API_HOST_PORT` in `.env` and restart.
- If host links work but LAN links do not, verify the IP printed by startup and the Windows Private-profile firewall rule.
- Map views use a local coordinate grid without remote tiles so offline operation does not trigger external tile requests. It does not provide an offline geographic basemap.

## Windows executable status

The Compose host is the supported no-Node setup. The existing Electron shell is not yet packaged as a self-contained Windows host installer: a host installer would need to bundle/manage the API and PostgreSQL lifecycle. The browser client works from any LAN PC. A Windows Electron client installer and a clean-PC host installer still need manual verification and remain a caveat.
