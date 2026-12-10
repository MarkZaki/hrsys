# ZKTeco TCP simulator

The simulator speaks the TCP subset used by the installed `@graphland/zkteco` client, so the normal device connection and pull path can be exercised without a physical terminal. It serves test user identities and attendance logs, supports buffered responses for large logs, and implements device info, clock, enable/disable, refresh, clear and exit commands. It does not emulate fingerprints, enrollment, UDP discovery or vendor-specific firmware behavior.

## Start

Enable both development flags in `.dev/runtime.env`:

```dotenv
SIMULATOR_ENABLED=true
VITE_SIMULATOR_ENABLED=true
```

Then rebuild/restart the application and run the profile service:

```powershell
docker compose --env-file .dev/runtime.env --profile simulator -f deploy/docker-compose.yml up -d --build simulator
```

The app talks to the simulator using the Compose network alias `simulator:4370`. The TCP port is published as `127.0.0.1:4371`; the control UI/API is at `http://localhost:8787/`. Both host ports bind to loopback. Mark the corresponding device as simulated in Devices; simulator logs then retain source `simulator`. Simulator controls appear only in the development web UI when `VITE_SIMULATOR_ENABLED=true`.

The simulator state file is `.dev/simulator/state.json`; it is separate from PostgreSQL and can be reset from the control UI or CLI. To make a test device, use serial `SIM-MEETING2-PULL`, IP/hostname `simulator`, port `4370`, and the simulated-device checkbox. Do not point a non-test attendance device at this service.

## Control examples

```powershell
node scripts/simulator/cli.mjs state
node scripts/simulator/cli.mjs scenario normal-week
node scripts/simulator/cli.mjs failure offline
node scripts/simulator/cli.mjs failure none
node scripts/simulator/cli.mjs reset
```

Scenarios include normal-week, boundary-day/late arrivals, early departure, overtime, night shift, one/missing punch, duplicate punches, unknown IDs, off-day work, employee rule override, large log, load test and chaos day. Failure injection includes offline, timeout, slow response, truncated/corrupt response, authentication failure, flapping and reboot. `POST /api/punch`, `/api/bulk`, `/api/users`, `/api/scenario`, `/api/failure`, `/api/clock`, `/api/clear`, `/api/reset`, `/api/snapshot` and `/api/restore` are available on the local control service.

The initial eight device IDs are 9001–9008, matching `npm run seed:meeting-2`. Add the additive seed from the API container if those demo employees are not in the database. It preserves existing rows. Payroll close presents an explicit warning when simulated punches fall in the selected period; cleanup from the app removes only simulator-tagged raw rows and preserves real device, imported and manual rows.

## Real terminal follow-up

Simulator success does not certify physical device compatibility. Use [MANUAL_CHECKS.md](../MANUAL_CHECKS.md) to verify model, firmware, Comm Key, push/pull mode, real clock, mapping and duplicate behavior on the Eco terminal.
