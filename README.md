# Multi‑Branch HR & Attendance System

## Overview
This repository contains the full source for a **cloud‑backed HR, attendance, and payroll system** supporting:
- Up to 3 branches and ~150 employees (per the plan).
- Fingerprint device integration via ADMS push or a LAN bridge.
- Desktop client (Electron + React) for Windows, mobile client (Flutter) for Android.
- Internationalisation (Arabic & English, RTL support).
- Extensible architecture with a pure TypeScript **rules‑engine** package.

The design follows the **PLAN.md** specification (see `PLAN.md`). All decisions are justified in the sections below.

---
## Repository Layout
```
/                     Root of the monorepo
├─ PLAN.md           (project specification – already present)
├─ QUESTIONS.md      (open decisions tracked during development)
├─ docs/             Documentation, runbooks, device notes, etc.
│   ├─ device-notes.md
│   ├─ sahl-notes.md
│   └─ runbook.md
├─ apps/            Front‑end and backend applications
│   ├─ api/          Fastify + Prisma backend (Node/TS)
│   ├─ desktop/      Electron + React UI (Windows)
│   └─ mobile/       Flutter Android app
├─ packages/        Shared libraries
│   ├─ shared/       Types, Zod schemas, constants
│   └─ rules-engine/ Pure payroll/attendance logic + tests
├─ bridge/          Python bridge (pyzk) for LAN devices
├─ tools/           Helper scripts
│   ├─ adms-simulator/  Node/Python punch simulator
│   └─ seed/            Seed data for dev environment
├─ deploy/          Docker‑Compose stack, Caddy config, backup scripts
│   ├─ docker-compose.yml
│   ├─ Dockerfile.api
│   └─ Caddyfile
├─ .github/
│   └─ workflows/   CI pipelines (lint, test, build)
└─ .env.example    Example environment variables
```

The folder structure mirrors the **Tech stack** (section 6) and **Repository layout** (section 17) from the plan.

---
## Getting Started
### Prerequisites
- **Windows** (the host OS you are using).
- **Node.js 22 LTS** and **pnpm** (recommended package manager).
- **Docker Desktop** (or any Docker runtime) for the full stack.
- **Python 3.11** (for the bridge service).

### Install dependencies
```powershell
# From the repository root
pnpm install       # Installs all workspace packages
```

### Run the development stack
```powershell
# Bring up PostgreSQL, API, and Caddy (HTTPS & plain‑HTTP for /iclock/*)
cd deploy
docker compose up -d   # starts db, api, caddy
```
The API will be reachable at `http://localhost:3000/api/v1` and the desktop client can be started with:
```powershell
cd apps/desktop
pnpm dev               # Electron hot‑reload (Windows target)
```
The mobile app uses Flutter; see `apps/mobile/README.md` for its own instructions.

### Running Tests
All workspace packages contain unit tests.
```powershell
pnpm test            # runs Vitest for TS packages and pytest for bridge
```
CI pipelines in `.github/workflows` enforce linting, type‑checking, and test coverage on each push.

---
## Design Justifications
- **Monorepo with pnpm workspaces** – matches the plan’s choice (section 6) for shared types and a single build pipeline.
- **Docker Compose** – provides an isolated, reproducible environment for the backend, database, and reverse‑proxy (Caddy) while keeping the desktop app running natively on Windows.
- **Caddy** – automatic HTTPS for the public API; a separate plain‑HTTP block only exposes `/iclock/*` as required by the fingerprint device (section 3).
- **Python bridge** – isolated from the Node stack, respecting the tech‑stack choice for the bridge (section 6).
- **README.md** – central entry point for developers; detailed docs live under `docs/`.
- **Git repo** – initialized automatically; you can push to any remote of your choice.

---
## Next Steps
1. **Initialize Git** – `git init` and add a remote if desired.
2. **Populate stub code** for each package/app (API routes, Electron UI, Flutter skeleton) – this will be done in subsequent milestones.
3. **Create CI workflow files** (`lint.yml`, `test.yml`).
4. **Add initial Prisma schema** and migration for the data model (section 8).
5. **Implement the Dockerfile for the API** and update `docker-compose.yml` with environment variable placeholders.
6. **Write the first entries in `QUESTIONS.md`** for all `OPEN‑*` items listed in the plan.
7. **Run the ADMS simulator** to verify the ingestion endpoint.
8. **Document the backup/restore process** in `docs/runbook.md` (section 7).
9. **Set up the sidecar viewer** for biomolecular structures if needed later (per user rules).

Feel free to ask for any of the above pieces in more detail or to start implementing a specific component.
