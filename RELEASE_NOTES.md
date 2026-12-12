# Tickin release notes

## Unreleased — desktop packaging assessment

- Created the `feature/desktop-packaging` work branch and documented the current Electron/API/database boundary.
- No installable artifacts were produced: the present app requires the development PostgreSQL/Compose runtime and its Electron shell does not supervise that runtime. See `DECISIONS.md` and `PROGRESS.md`.
