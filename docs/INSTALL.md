# Tickin Desktop installation

## Current status

A production desktop installer is not available yet. The checked-in Electron shell is not a self-contained app: it does not launch Fastify or PostgreSQL, and requires the Compose development stack for its API/database. Do not use it as an offline Host installation.

When a release is published, its signed installer and platform-specific instructions will be listed here. For current development host/client setup, see [LOCAL_DEVELOPMENT.md](LOCAL_DEVELOPMENT.md).

## Intended data locations

The desktop release must keep user data outside the install folder. Planned locations are `%ProgramData%\\Tickin` for machine-wide Windows installs, `~/Library/Application Support/Tickin` on macOS, and `~/.local/share/tickin` on Linux. Uninstall must preserve data unless the user explicitly opts in to removing it.
