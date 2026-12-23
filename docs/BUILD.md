# Desktop packaging build

## Stack and runtime

Tickin Desktop uses Electron 31, React/Vite, Fastify, Prisma and PostgreSQL 16. The package includes platform-specific PostgreSQL binaries through `embedded-postgres`; it starts the database, applies the current Prisma schema, seeds the initial admin, and then starts the API. The app serves the built React UI from the Fastify origin. The DB binds to loopback; the API binds to all interfaces for LAN clients at port 43827 by default (with automatic port selection if needed).

Desktop user data never goes in the install directory. Windows uses the per-user `%APPDATA%\\Tickin` path; macOS uses `~/Library/Application Support/Tickin`; Linux follows XDG. `TICKIN_DATA_DIR` overrides the location. Docker/PostgreSQL development remains unchanged.

The embedded PostgreSQL NPM wrapper and current platform packages are beta tagged. The current app path still needs tested automatic backups/restores, installer/uninstaller behavior, first-run mode/language wizard, host URL/firewall setup and sleep/tray integration before a production release. Backup endpoints currently depend on `pg_dump`/`pg_restore`, which are not present in this embedded binary bundle.

## Build commands

Use Node 22+ and npm. The end-user installer contains all runtime dependencies; no Node/Python/Docker is needed to run it.

```powershell
npm ci --prefix apps/api
npm ci --prefix apps/desktop
npm run dist:win --prefix apps/desktop
npm run dist:mac --prefix apps/desktop
npm run dist:linux --prefix apps/desktop
```

`dist:win` creates an NSIS x64 installer and portable executable. `dist:mac` creates a DMG for the runner architecture. `dist:linux` creates AppImage and DEB. Run each target on its native OS runner; the GitHub Actions matrix does so. Release files go to the ignored root `release/` directory.

Before packaging, `build:runtime` generates Prisma, compiles the API, and copies the generated client. `build:web` creates the production Vite bundle and runs a guard that rejects source maps, simulator endpoints/flags and the styleguide. `build:main` bundles Electron main and writes version/build/commit metadata. The Electron renderer has Node integration disabled, context isolation and sandbox enabled, and packaged DevTools disabled.

## Validation

```powershell
npm test --prefix apps/desktop -- --run
npm run smoke-runtime --prefix apps/desktop
```

The full Vitest suite includes live API proxy tests and therefore needs the Docker development stack running when invoked directly. `smoke-runtime` starts a disposable embedded PostgreSQL instance, applies schema, seeds an admin, serves the built UI, checks health/auth rejection, and runs the full Vitest suite against that database. `smoke` launches the unpacked packaged Electron app and checks the local UI assets, health endpoint and CSP. Neither replaces clean-machine installation, LAN concurrency or upgrade/restore tests.

Packaged startup diagnostics are written under the platform data directory's `logs/desktop.log`; PostgreSQL and API output are in `logs/postgres.log` and `logs/api.log`. Startup log entries include timestamps for data/config setup, port selection, database startup, schema/seed application, API readiness and window creation. The embedded API and PostgreSQL bind to `127.0.0.1` only; the desktop runtime does not request LAN firewall access. The packaged smoke test captures Electron stderr/stdout and fails when startup logs record a native error dialog request, renderer load failure, or uncaught main-process exception.

## Signing and release

Set CI secrets `WINDOWS_CERTIFICATE_BASE64`, `WINDOWS_CERTIFICATE_PASSWORD`, `APPLE_CERTIFICATE_BASE64`, `APPLE_CERTIFICATE_PASSWORD`, `APPLE_ID`, `APPLE_APP_SPECIFIC_PASSWORD`, and `APPLE_TEAM_ID`. Electron Builder consumes the Windows `CSC_LINK`/`CSC_KEY_PASSWORD` and Apple signing environment. Signing is skipped when the secrets are absent. Never commit certificates or passwords. Without Authenticode, SmartScreen warns; users should get the build only from the approved source and verify SHA256 before proceeding.

The workflow `.github/workflows/desktop-release.yml` builds on Windows, macOS and Linux, runs unit/runtime smoke checks, uploads artifacts, and creates checksums and build notes. To make a release, update the single package version in `apps/desktop/package.json`, update root `RELEASE_NOTES.md`, and run the matrix workflow. Native modules are rebuilt by electron-builder; Prisma uses its generated Node-API query engine.

`npm audit --audit-level=high --prefix apps/api` passes after locked overrides pin `deepmerge-ts@8.0.2` and `effect@3.22.6` under Prisma 6.19.3; Prisma schema generation, API TypeScript build, embedded runtime smoke and all 64 tests pass with those overrides.
