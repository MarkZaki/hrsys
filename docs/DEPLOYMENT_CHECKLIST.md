# Desktop release checklist

- [ ] Full frontend tests pass against the running Docker stack.
- [ ] Embedded PostgreSQL/API/static UI smoke and production-bundle guard pass.
- [ ] Packaged Electron first-run/login/close/relaunch smoke passes on clean Windows.
- [ ] Windows 10/11 install, SmartScreen, shortcuts, firewall, LAN client and scaling checks pass.
- [ ] Backup, integrity, migration, upgrade and rollback can be restored with company data.
- [ ] Two LAN clients can write concurrently and recover after host sleep/restart.
- [ ] Physical ZKTeco Eco at `192.168.1.201` sync and duplicate recovery are verified.
- [ ] Arabic PDF shaping and Excel export are inspected on a clean packaged machine.
- [ ] macOS DMG and Linux AppImage/DEB start on clean machines; dependencies are documented.
- [ ] Installer preserves data on uninstall and never writes into its install folder.
- [ ] SemVer, build number, commit hash, release notes, third-party notices and SHA256 checksums are present.
- [ ] Windows/macOS signing state is documented and secrets remain in CI only.
