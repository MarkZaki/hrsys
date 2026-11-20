# HR System

Monorepo for the HR, attendance, and payroll system. It contains a Fastify/Prisma API and a React/Vite web UI.

## Getting started

Install Node.js 22 LTS, Python 3.10+, and Docker Desktop with Compose. Then, from the repository root, run:

```powershell
py scripts/dev.py
```

The launcher installs missing npm packages, starts PostgreSQL and Mailpit in Docker, syncs the development schema, seeds an admin account if needed, and starts the API and web app locally. It prints the app links when ready. The first npm install needs internet access.

The API and web app run on the host because Docker Desktop on some machines can fail while exporting custom images with a missing containerd snapshot. PostgreSQL and Mailpit use their official Docker images and run as containers.

See [docs/LOCAL_DEVELOPMENT.md](docs/LOCAL_DEVELOPMENT.md) for setup details, credentials, and troubleshooting.

## Repository layout

- `apps/api` — Fastify API, Prisma schema, and admin seed script.
- `apps/desktop` — React/Vite web UI and Electron shell.
- `deploy` — PostgreSQL and Mailpit Compose services.
- `scripts/dev.py` — one-command development launcher.
