# TODO – First Demo Walkthrough

This document outlines every concrete step we need to turn the freshly‑bootstrapped repository into a **working demo** of the HR & Attendance system. Follow the sections in order; each bullet is an actionable task, with enough detail to execute it directly.

---

## 1️⃣ Repository & Basic Setup

- **Initialize Git** – already done (`git init`).
- **Add remote** (optional) – `git remote add origin <your‑git‑url>`.
- **Commit initial files**:
  ```powershell
  git add .
  git commit -m "Initial repo skeleton – README, workspace, Docker config"
  ```
- **Create a `.env` file** from the example (see step 4).

---

## 2️⃣ Workspace Layout

Create the missing top‑level folders and minimal stub files so the monorepo compiles.

| Path                                 | Purpose                                        | Minimal content         |
| ------------------------------------ | ---------------------------------------------- | ----------------------- |
| `apps/api/src/index.ts`              | Fastify entry point                            | see **2.1**             |
| `apps/api/src/routes/iclock.ts`      | Placeholder for device ingestion routes        | export stub function    |
| `apps/desktop/README.md`             | Desktop app placeholder (later)                | simple markdown         |
| `apps/mobile/README.md`              | Mobile app placeholder                         | simple markdown         |
| `packages/shared/README.md`          | Shared types & schemas                         | note about Zod/TS enums |
| `packages/rules-engine/src/index.ts` | Pure payroll/attendance logic stub             | export empty function   |
| `bridge/README.md`                   | Python bridge description                      | brief markdown          |
| `tools/adms-simulator/README.md`     | ADMS simulator description                     | brief markdown          |
| `.env.example`                       | Example environment variables for Docker & API | see **2.2**             |

### 2.1 `apps/api/src/index.ts`

```ts
import Fastify from "fastify";
import swagger from "@fastify/swagger";
import ws from "@fastify/websocket";

const server = Fastify({ logger: true });

// Register plugins (swagger, websockets …)
await server.register(swagger, { routePrefix: "/api/docs" });
await server.register(ws);

// Health check
server.get("/health", async () => ({ status: "ok" }));

// TODO: import actual routes (e.g. ./routes/iclock)

const start = async () => {
  try {
    await server.listen({ port: Number(process.env.PORT || 3000) });
  } catch (err) {
    server.log.error(err);
    process.exit(1);
  }
};
start();
```

### 2.2 `.env.example`

```dotenv
# PostgreSQL connection for Prisma
DATABASE_URL=postgresql://hrsys:secret@db:5432/hrsys?schema=public

# JWT secrets (replace with strong random strings before production)
JWT_SECRET=change_me_jwt_secret
JWT_REFRESH_SECRET=change_me_refresh_secret

# ADMS device allowlist – comma‑separated serial numbers
ADMS_ALLOWED_SERIALS=

# Bridge API key(s) – for LAN bridge authentication
BRIDGE_API_KEYS=

# Backup target (e.g., B2 bucket URL) – optional
BACKUP_TARGET_URL=

# Default locale & timezone
DEFAULT_LOCALE=en
TZ_DEFAULT=UTC
```

---

## 3️⃣ Install Dependencies & Build

```powershell
# From the repo root
pnpm install               # installs all workspace packages
pnpm run -r build          # builds each package (api, shared, rules‑engine)
```

- Verify that `apps/api/dist/index.js` exists.
- Resolve any TypeScript errors (adjust `tsconfig.json` later if needed).

---

## 4️⃣ Docker Compose – Run the Backend Stack

1. **Create `.env`** (copy from `.env.example` and edit values if you want non‑default passwords).
2. **Start services**:
   ```powershell
   cd deploy
   docker compose up -d   # brings up db, api, caddy
   ```
3. **Check health**:
   - `http://localhost:3000/health` should return `{ "status": "ok" }`.
   - `http://localhost:80` (plain HTTP) should return _404_ except for `/iclock/*` which proxies to the API.
4. **Logs** – `docker compose logs -f` to monitor startup.

---

## 5️⃣ API Stubs

- Implement the **ICMS ingestion** routes in `apps/api/src/routes/iclock.ts`:
  ```ts
  import { FastifyInstance } from "fastify";
  export async function iclockRoutes(app: FastifyInstance) {
    app.get("/iclock/cdata", async (req, reply) => {
      // TODO: handshake implementation
      return "OK";
    });
    app.post("/iclock/cdata", async (req, reply) => {
      // TODO: parse ATTLOG lines, store raw punches
      return "OK: 1";
    });
  }
  ```
- Register the router in `index.ts` (`await iclockRoutes(server);`).
- Add a simple **Prisma model** for `raw_punches` (see PLAN section 8) and run migrations later.

---

## 6️⃣ First Demo Goal

The minimal demo we can run today is:

1. **Backend API** up and reachable via Docker.
2. **Health endpoint** working.
3. **ICMS ingestion stub** responding with `OK`.
4. **Dockerised API** serving Swagger UI at `/api/docs`.
5. **Git commit** containing all above artifacts.

---

## 7️⃣ Detailed Milestone Roadmap (high‑level)

| Milestone                   | What must be completed before the next one                                                               |
| --------------------------- | -------------------------------------------------------------------------------------------------------- |
| 0 – Discovery               | Populate `docs/device-notes.md`, `docs/sahl-notes.md`, answer all `OPEN‑*` questions in `QUESTIONS.md`.  |
| 1 – Foundation              | Prisma schema, migrations, auth (JWT), audit log, seed data (3 branches, ~150 fake employees).           |
| 2 – Deploy Skeleton         | VPS (or local Docker), Caddy TLS, backup scripts, hardening checklist.                                   |
| 3 – Punch Ingestion         | Implement `/iclock/*` routes, ADMS simulator, idempotent storage, optional Python bridge.                |
| 4 – Desktop CRUD            | Electron UI with login, i18n (AR/EN RTL), full CRUD for branches/devices/employees/shifts, Excel import. |
| 5 – Rules Engine            | Pure TS `packages/rules-engine` covering all examples in PLAN §9.3/9.3.1 with unit tests.                |
| 6 – Leave / Overtime        | API + UI for leave requests, absence, overtime approvals, rule‑set editor.                               |
| 7 – Weekly Payroll          | Period generation, review, close, snapshot, export (Excel/CSV/PDF).                                      |
| 8 – Live Dashboard + Mobile | WebSocket live feed, desktop dashboard, Flutter Android app.                                             |
| 9 – Sahl Integration        | Spike to decide integration path, implement `AccountingExporter`.                                        |
| 10 – Offline Mode           | SQLite replica, outbox, sync, conflict handling.                                                         |
| 11 – Hardening & Handover   | Pen‑test, load test, full runbook, installer, auto‑update.                                               |

---

## 8️⃣ Immediate Next Commands (run now)

```powershell
# 1. Create missing stub files (already scripted below)
# 2. Install deps & build
pnpm install
pnpm run -r build
# 3. Spin up Docker stack
cd deploy
docker compose up -d
# 4. Verify health
curl http://localhost:3000/health
```

If everything prints `{ "status": "ok" }`, the first demo environment is ready.

---

## 9️⃣ Open Questions Tracker

All open decisions from the plan should be copied into `QUESTIONS.md`. Keep this file updated as you obtain answers (e.g., device model, Sahl API availability, rate unit, etc.).

---

## 📌 How to Use This TODO File

- Keep this file (`TODO.md`) at the repository root – it is the single source of truth for the development path.
- Mark each bullet as completed by adding a `✔️` in front of the line.
- When you finish a milestone, create a Git tag (`v0.1‑milestone‑<num>`) to snapshot the state.

---

_Ready to commit the above files and start the demo?_

- The option to change how to calculate late, early attendaces. early, and late leaves.
  -- d5ol mobaker (ma7sob aw la2)
  -- 5rog mobaker (2 mins)
  -- fatrert sama7 (mn awel 16 d2ee2 e5sm kolo x3mins)
  -- IP ghaz el 5rog
  -- 7dor basma wa7da (nos youm)
  -- weekend is one day of work
  -- no permission absence (1.5 days)
