# ZKTeco behavior notes

Research checked 2026-12-23. Device models and firmware vary; all protocol details below need confirmation on the Eco terminal at `192.168.1.201` before production settings are changed.

| Behavior | Evidence | Confidence | Simulator / driver response |
|---|---|---|---|
| Pull devices use the ZK binary protocol, usually TCP 4370; some clients fall back to UDP after TCP connection refusal. | [`@graphland/zkteco` connect source](https://github.com/graphland/zkteco) and [node-zklib README](https://github.com/caobo171/node-zklib/blob/master/README.md) | VERIFIED in installed SDK; REPORTED in other client docs | Existing protocol simulator speaks TCP framing. UDP fallback not covered. |
| TCP data reads can use a declared-size prepare response followed by fixed-size chunks. The installed SDK times out when a transfer stalls, but parsed records are fixed-width and an incomplete remainder can be ignored by the parser. | `apps/api/node_modules/@graphland/zkteco/dist/transport/tcp.js` and `dist/protocol.js` | VERIFIED from installed source | Sync now compares users/logs received with `getInfo()` counts before any writes. Simulator supports >64 KiB transfer and delayed chunks. |
| The SDK connects, verifies device info, uses Comm Key authentication through transport setup, and has explicit disconnect cleanup. Its `createUser`/`deleteUser` methods disable the device then re-enable in `finally`; this app's read-only pull path never disables it. | Installed `dist/client.js`, `dist/transport/tcp.js` | VERIFIED from source | App serializes its own sessions and always disconnects in `finally`. It has no enable/disable operations on the polling path, so a separate re-enable watchdog is unnecessary for current pull operations. |
| `getAttendances()` downloads the device's full log before filtering; reads do not clear the device. | [node-zklib README](https://github.com/caobo171/node-zklib/blob/master/README.md) and installed SDK `dist/client.js` | VERIFIED / REPORTED | Repeated full pulls remain safe through the unique `(deviceId, pin, punchedAt)` constraint and skip-duplicate writes. Capacity and overwrite behavior require real-device validation. |
| Device attendance timestamps are local calendar values encoded without an IANA timezone or DST-fold marker. | Installed SDK `dist/protocol.js` (`decodeRecordData40`, `parseTimeToDate`) | VERIFIED from source | Keep source timestamp as received and interpret imported ADMS time using branch timezone. Pull SDK `Date` behavior around DST needs a real device check. |
| ADMS is a distinct HTTP push protocol: devices call `/iclock/cdata`, poll `/iclock/getrequest`, and can submit ATTLOG text batches. | [ADMS Go implementation](https://github.com/s0x90/zkteco-adms), [protocol notes](https://github.com/misaalanshori/admsjs/blob/main/PROTOCOL.md) | REPORTED / documented by independent implementations | Existing receiver parses ATTLOG and idempotently inserts into the same source-tagged `rawPunch` table. Simulator does not yet emulate a full ADMS client. |
| Egypt changes clocks seasonally; 2026 spring transition was reported on 24 April and the fall transition on 30 October. | [Egypt State Information Service, fall 2026](https://sis.gov.eg/en/media-center/news/egypt-gets-ready-to-turn-back-the-clocks-as-daylight-saving-time-ends-this-week/) | REPORTED by official source | Tests should use IANA `Africa/Cairo` transitions. Pull protocol cannot disambiguate a repeated wall-clock hour; review these records manually if the device firmware does not include an offset. |

## Driver decisions from research

- A session is serialized per registered device in this API process. Manual test-connection, sync and background polling share that queue.
- The driver reads info, users and all attendance records before inserting anything. If the fixed-width SDK parse result disagrees with device-declared counts, the sync fails and retries later rather than persisting a silently truncated snapshot.
- Pulls do not clear logs. Raw `device` and `simulator` rows remain source-tagged and database uniqueness makes full replays idempotent.
- The app's polling sync does not call disable/enable. The SDK only disables for user-write operations which this app does not expose. If a future write operation is added, it must have a finally re-enable plus startup recovery check.
- Retry waits are process-local exponential backoff (15, 30, 60, 300 seconds with jitter). They reset after a successful poll. No destructive command (clear logs, restart, set time, disable) is used by polling.

## Probe and manual device contract

Run `node scripts/device_probe.mjs --ip 192.168.1.201 --port 4370` from the repo root. It is read-only and writes a profile JSON only to the chosen output path. Do not pass credentials in shell history; the script prompts for Comm Key if needed. Check `MANUAL_CHECKS.md` for physical-device verification.

No sandbox connection to the real terminal was available during this work. TCP refusal/timeout, strict reply validation, UDP-only firmware, Comm Key behavior, actual count semantics, capacity/overwrite, clock offset and session limits remain to be measured on the installed Eco firmware.
