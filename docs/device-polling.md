# Device polling

Tickin reads device data in the API background poller. Attendance, dashboard, report and device-list reads use the database; only explicit device actions and the background poller access the terminal.

Each terminal's TCP operations are serialized by a process-local queue. Scheduled attendance sync, manual sync, connection test and time sync share the queue. A connection is disconnected in `finally`, including failed requests. The poller checks for due devices every 15 seconds; the default device interval is 60 seconds and configured values are clamped to 15–7200 seconds. Existing rows are deduplicated by the database's device/PIN/timestamp unique key.

This queue coordinates one API process. Deployments that run multiple API replicas need a database-backed lease before enabling polling on more than one replica. Failure backoff, jitter, incremental cursors, circuit breaking and a strict-connections simulator are not implemented yet. Tune `pollSeconds` conservatively for the terminal's firmware and validate the real device with the manual stability check before relying on long-running sync.
