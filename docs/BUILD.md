# Desktop packaging build

## Current status

There is no supported production build command yet. The existing `apps/desktop` scripts build the Vite UI and invoke `electron-builder`, but `electron-builder` is not a declared dependency, the Electron main process is TypeScript source, and no production API/database supervisor or embedded database is configured. Adding installers before solving those points would produce a nonfunctional desktop application.

## Required architecture work

1. Select and validate embedded Host database/runtime (portable PostgreSQL or a carefully migrated embedded provider).
2. Bundle/transpile Electron main/preload, API, Prisma schema/client, native modules and fonts for each target.
3. Keep renderer Node integration disabled, use context isolation/sandbox, restrict navigation and validate IPC.
4. Implement user data paths, migrations/backups, process lifecycle and LAN Host/Client flow.
5. Add electron-builder targets, CI matrix and platform smoke/upgrade tests only after the runtime starts reliably from a clean machine.

Development prerequisites and Docker workflow are in [LOCAL_DEVELOPMENT.md](LOCAL_DEVELOPMENT.md). Signing secrets must be supplied from CI environment secrets; never commit certificates/passwords.
