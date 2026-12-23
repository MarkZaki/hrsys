# Repository implementation notes

- The product name is Tickin. Use the shared spacing scale and Card component.

- Preserve business rule calculations and closed payroll snapshots unless the task explicitly changes them. Reuse the existing attendance classifier.
- Keep raw punch evidence source-tagged. Never rewrite or delete real `device`, `import` or `manual` evidence as a side effect of simulator setup/cleanup. Manual edits are replacement rows plus audit history.
- The simulator is development-only and loopback-published by Compose. Gate UI/device registration/cleanup behind the simulator flags. Never enable it in a production deployment.
- Keep schema changes additive and provide a guarded rollback when introducing new persisted attendance data. Do not delete or recreate the PostgreSQL volume.
- Preserve the current admin/HR auth policy; do not invent roles.
- Follow the npm lockfiles and PowerShell/Windows host workflow documented in README and `docs/LOCAL_DEVELOPMENT.md`.
- UI pages read device state from the database; physical device I/O belongs to the API poller or explicit device actions and is serialized per device.
- Every displayed duration must include its unit; rule versions must be effective-dated and never overwritten.
- Run the packaged startup self-test before release.
- Preserve per-screen duration-unit choices and include the selected unit in duration export columns and PDF summaries.
- Keep payroll history snapshot views read-only. Do not add cleanup paths for raw punches, audits or closed payroll snapshots.

## Packaging and production safeguards

- Never write user data into the installation directory; use the platform data directory and preserve it on uninstall by default.
- Never enable simulator/dev flags, devtools, debug endpoints or source maps in a production build.
- Run packaged-app smoke tests and clean-machine install checks before any release.
