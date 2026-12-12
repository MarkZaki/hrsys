# Tickin Desktop installation

## Build status

The desktop Host runtime now starts a bundled PostgreSQL 16 database and the Fastify API; no Docker, Node, Python or network is needed at runtime. A Windows x64 installer build is configured and being validated. Until a clean Windows install, migration backup/restore, LAN firewall, and real-device checks pass, treat this as a preview build rather than a supported production release.

## Install and first launch

1. Run `Tickin-Setup-<version>-x64.exe`. The assisted installer offers per-user or per-machine scope and an install folder. Windows data currently remains per-user under the signed-in account. The current build is unsigned unless release signing secrets are configured, so Windows may show SmartScreen; select **More info**, verify the publisher/build source, then **Run anyway** only for a build you trust.
2. Launch Tickin from Start or the desktop shortcut. On the first launch, the app creates its private database and shows the administrator username and generated temporary password once. Save it, sign in, then change it.
3. The host API listens on TCP 43827 by default; if occupied, Tickin chooses the next available port and records it in its config. PostgreSQL listens only on loopback at 43828 (or the next available port). Allow Tickin through Windows Firewall on the trusted Private profile when Windows asks.
4. On another PC, install Tickin and choose **Client (connect to host IP)** on the login screen. Enter the host address; include `:port` if the host had to choose another port. The host and client must be on the same trusted LAN. A browser can also open `http://<host-address>:43827`. **Preview limitation:** this build still starts a local database on a client PC before the login screen; the full DB-less Client mode and friendly reconnect screen are not implemented yet.

## Data and backup

- Windows per-user: `%APPDATA%\\Tickin`
- macOS: `~/Library/Application Support/Tickin`
- Linux: `$XDG_DATA_HOME/tickin` or `~/.local/share/tickin`
- Override the location before launching with `TICKIN_DATA_DIR`.
- Data subfolders are `db`, `backups`, `logs`, `config`, `exports`, and `attachments`. Uninstall preserves data by default.

The current backup UI uses PostgreSQL command-line tools that are not included in this preview runtime. Do not rely on in-app backups yet; make a full copy of the data folder with Tickin closed and verify a copy before using real company data.

## Updating and uninstalling

Install a newer version over the previous one to retain the data folder. Before upgrades, close Tickin and copy the complete data folder. Uninstall keeps the folder; remove it yourself only when you intend to erase the database and local settings. Silent install uses NSIS `/S`; silent install/uninstall data behavior still needs a clean Windows verification.

## Troubleshooting

- **Host cannot start / port conflict:** close the other program or check `%APPDATA%\\Tickin\\config\\desktop.json` for the selected port.
- **Client cannot connect:** confirm both PCs are on the same LAN, the host is awake, and Windows Firewall permits inbound TCP on the host port.
- **Fingerprint device:** add its LAN address in Devices and test TCP 4370 from the host. Keep the host awake while syncing.
- **SmartScreen:** unsigned releases are expected to show a warning. Obtain the installer from the approved release source and verify its SHA-256 checksum before choosing Run anyway.

Arabic guide: [INSTALL.ar.md](INSTALL.ar.md)
