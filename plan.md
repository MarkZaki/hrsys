# PLAN.md — Multi-Branch HR & Attendance System

> Status: v1 draft (2026-11-14). Owner: Mark. Audience: the AI coding agent that will build this project, and the human reviewing it.
> Research dates matter: hosting prices and vendor features were checked in Nov 2026 and change often. Anything marked **VERIFY** must be re-checked before relying on it.

---

## 0. How the agent must use this file

1. Read the whole file before writing code. Then work **milestone by milestone** (section 18). Do not skip ahead.
2. **Never assume.** Section 2.2 lists open decisions (`OPEN-n`). If a task depends on one:
   - make the behavior a **configurable setting** (stored in DB, editable in the UI),
   - leave money-affecting values for that item **unset (NULL = rule disabled)** until the owner confirms,
   - append the question to `/QUESTIONS.md` in the repo and keep going on unrelated work.
3. Values the owner has **confirmed** (section 2.1) are the defaults. They must still be editable settings, never hard-coded constants.
4. Every money calculation lives in one pure, well-tested module (`packages/rules-engine`). UI and API never re-implement rules.
5. Raw punches are **immutable**. Corrections are separate adjustment records with an author and reason (audit trail).
6. "Delete" in the UI means **archive** (soft delete). Hard delete is not exposed.
7. Keep the repo runnable at the end of every milestone: `pnpm install && pnpm dev` and `pnpm test` must pass.
8. Write the real device behavior down. When a real device is available, record observed behavior in `docs/device-notes.md`. Do not trust the protocol notes in section 3 over observed behavior.
9. Definition of done for any task: code + tests + types + i18n strings (ar + en) + short doc note if behavior is non-obvious.

---

## 1. Project summary

A system that turns fingerprint-device punches into weekly payroll inputs for a company with **3 branches and up to ~150 employees**.

Parts:
- **Backend (cloud)** — receives punches from the devices, stores everything, computes attendance and payroll, exposes API + live events.
- **Desktop app (Windows)** — HR / managers / owners: employees, shifts, leave, overtime approval, payroll, reports, settings.
- **Mobile app (Android)** — read-mostly live dashboard across all branches.
- **Branch bridge (optional, per branch)** — small always-on device that relays punches if the fingerprint device cannot push to the cloud itself.
- **Sahl integration** — salaries and loans must end up in the Sahl accounting program (see section 4; the mechanism is an open question).

Scale assumption (from owner): ≤150 employees, 3 branches, 1 device per branch. Roughly 4 punches per employee per day ≈ 600 rows/day ≈ 220k rows/year. This is tiny — any PostgreSQL instance handles it for years.

---

## 2. Requirements

### 2.1 Confirmed by the owner

| Topic | Decision |
|---|---|
| Branches / headcount | 3 branches, max ~150 employees for now |
| Devices | One ZKTeco fingerprint device per branch; device has Wi-Fi |
| Lateness | Late **≤ 15 min** → nothing happens. Late **> 15 min** → count the **total** late minutes and deduct `late_minutes × minute_rate × 3` |
| Overtime | Paid at **1.5 ×** rate. Overtime must be **approved**, but is counted (paid) once approved |
| Salary period | **Weekly** |
| Absence | Pre-notified absence: **1 day** cut from salary. Not pre-notified: **1.5 days** cut |
| Leave | Vacation days, sick days, and approved off days are registered in the system (no deduction when approved — see OPEN-6 for details) |
| Early departure | Must be handled (penalty rule: OPEN-4). Breaks are **not** tracked |
| Modifiability | All thresholds, multipliers and rates must be easily editable in the UI |
| Data management | CRUD must be easy; archiving instead of deleting |
| Users | HR, branch managers, owners — **same access for now** (still model roles so this can change) |
| Offline | Offline capability is a required feature of the desktop app |
| Mobile | Android only, acts as a dashboard for all branches, live data |
| Languages | Arabic + English, full RTL support |
| Desktop OS | Windows |
| Allowed tech | Flutter, Node.js, Electron, React, TypeScript, Python |
| Budget | Hosting must not exceed **$5 / month**; free-then-scalable database preferred |
| Compliance | No special compliance requirement for now |
| Integration | Sahl accounting: salaries and loans handled directly (mechanism OPEN-2) |
| Live data wanted | Who is in right now, who left, who did not attend, plus related stats, across all branches |

### 2.2 Open decisions (do NOT assume — ask / make configurable)

| ID | Question | Blocks | Interim handling |
|---|---|---|---|
| OPEN-1 | Exact device model, firmware, serial, and whether **ADMS/Push** is enabled on it | Device ingestion path (section 3) | Build both paths behind one `PunchSource` interface; decide after device check |
| OPEN-2 | Sahl edition/version, and what integration surface exists (API? import? database?). What flows: net salary only, or deductions/overtime/loan installments as separate entries? One-way or two-way (loans from Sahl back to HR)? | Section 4 | Milestone 9 starts with a spike; until then payroll exports to Excel/CSV |
| OPEN-3 | What is "the rate" per employee: hourly, daily, or weekly salary? How are day-rate and minute-rate derived (hours per day, days per week)? | All payroll maths | Store `rate_amount` + `rate_unit`; derivation formula is a setting, unset until confirmed |
| OPEN-4 | Early-departure penalty: grace minutes? multiplier? | Early-leave deduction | Detect and display early departures; money effect disabled until set |
| OPEN-5 | Missing punch (forgot to punch out/in): how to treat? | Daily computation | Flag day as "needs review"; no money effect until HR resolves it manually |
| OPEN-6 | Leave details: paid or unpaid? Yearly balances per type? Do approved off days count against anything? Public holidays? | Leave module | Register leave with type + dates; no balance enforcement until defined |
| OPEN-7 | Shifts: one fixed shift per employee, per branch, multiple shifts, flexible hours, night shifts crossing midnight? | Lateness/overtime/early-leave | Model shifts as data (start, end, days); support crossing midnight in the schema |
| OPEN-8 | Overtime: minimum threshold, rounding, counted only after shift end? Who may approve? | Overtime | Approver = any HR/manager/owner user; threshold/rounding settings unset |
| OPEN-9 | Is the 15-minute grace evaluated **per day** or **cumulative per week**? | Lateness | Setting `late_grace_scope` (`per_day` / `per_week`), unset until confirmed |
| OPEN-10 | Loans: how are they repaid (fixed weekly installment deducted from salary)? Where is the source of truth — Sahl or this system? | Loans, Sahl | Loans table exists; deduction logic disabled until defined |
| OPEN-11 | Which weekday does the pay week start/end on, and which day is payday? | Payroll periods | Setting `week_starts_on` unset until confirmed |
| OPEN-12 | Currency, timezone per branch, DST handling on devices | Display + time conversion | Branch has `timezone` field; currency is a setting |
| OPEN-13 | Can an employee work at several branches / transfer between branches? | Data model | `employee.home_branch_id` + per-day `branch_id` on attendance (supports both) |
| OPEN-14 | Record retention / archive policy | Archiving | Archive only; no purge job |
| OPEN-15 | Android minimum version; push notifications wanted? | Mobile | Target a recent Android baseline; notifications deferred |

---

## 3. The fingerprint device

### 3.1 What we know

- The photo shows a **ZKTeco "eco" series** unit: small color screen with Arabic UI, a keypad (1, 2ABC, 3DEF, ESC, ▲, ▼, M/OK, etc.), and a fingerprint reader. The look and keypad layout are consistent with the **ZKTeco K40**, but **this is not confirmed** — the exact model is not readable from the photo (OPEN-1).
- ZKTeco K40 published specs (from vendor leaflet/resellers, **VERIFY against your unit**): 2.8" TFT screen, ~3,000 fingerprint capacity (1,000 with the optional SSR function on), transaction capacity 80,000–200,000 depending on source/version, communication **TCP/IP + USB host**, **optional Wi-Fi**, built-in battery. The leaflet lists **ADMS, Webserver, DNS** as *optional functions* — so ADMS support depends on the exact firmware/license of your unit.

### 3.2 How to identify the exact device (Phase 0, 5 minutes)

On the device: `Menu → System Info → Device Info` (names vary by firmware). Record in `docs/device-notes.md`:
- Device name/model, serial number (SN), firmware version, algorithm version
- Network settings: IP, subnet, gateway, Wi-Fi SSID
- Under `Menu → Comm` (communication): is there a **Cloud Server Setting / ADMS** screen? Is there a **Comm Key**?
- Record capacity and current record count
- Punch status behavior: does it have an "automatic status switch" schedule configured?

### 3.3 Two supported ways to get punches (both must be possible)

**A. ADMS / iClock Push — the device pushes to our server (preferred when available)**

The device calls HTTP endpoints on our backend. Confirmed endpoints (from several open-source ADMS servers, **VERIFY on the real device**):

| Method | Path | Purpose |
|---|---|---|
| GET | `/iclock/cdata?SN=<serial>&options=all&pushver=<ver>` | Handshake — device asks for options; server replies with config text |
| POST | `/iclock/cdata?SN=<serial>&table=ATTLOG` | Attendance upload. Body is text lines, **tab-separated**: `PIN \t YYYY-MM-DD HH:MM:SS \t status \t verify [\t …]` |
| POST | `/iclock/cdata?SN=<serial>&table=OPERLOG` | Operator log upload (enrollments, admin actions) |
| GET | `/iclock/getrequest?SN=<serial>` | Heartbeat + command polling (server returns `OK` or a command) |
| POST | `/iclock/devicecmd?SN=<serial>` | Device reports command results |
| POST | `/iclock/fdata` | Template/photo upload (**we will not accept/store fingerprint templates**) |

- Reply to an ATTLOG upload with `OK: <number of lines accepted>`; if the server does not acknowledge, the device keeps and re-sends — this is what gives loss-free delivery. Therefore **store first, then acknowledge**, and make ingestion **idempotent** (unique key on `device_sn + pin + timestamp`).
- Device setup: `Menu → Comm → Cloud Server Settings` → server address/port; enable "domain name" if using a hostname; choose protocol ADMS; set Comm Key if used.
- **Security caveat:** many ZKTeco firmwares speak **plain HTTP** (no TLS) and some require port 80. Therefore the VPS must accept HTTP on `/iclock/*` only. Mitigations: allowlist device SNs (unknown SN → accept nothing), rate-limit, never expose other routes on plain HTTP (redirect everything else to HTTPS), store no biometrics.
- Handshake reply content (option names like stamps, delay, error delay, transfer times/interval, transfer flag, realtime, timezone) differs between firmware versions. **Do not hard-code from memory** — capture a real handshake from the device and mirror what working servers return. Keep a device simulator (section 13) for development.
- Known quirk (reported on a different model): some firmwares always send the same punch state and carry the real in/out choice in the verify field. **Therefore do not trust the `status` column for in/out** — derive in/out from time ordering (section 9.1).

**B. Pull over LAN via the native ZK protocol (fallback)**

- Native TCP/UDP protocol on **port 4370**, with an optional communication password (default `0`). Open-source clients: **pyzk** (Python) and Node packages such as **node-zklib / zkteco-js** (**VERIFY** current maintenance before choosing).
- Needs something on the same LAN as the device, because devices are behind each branch's NAT/router and cannot be reached from the internet. This is the **branch bridge**:
  - Primary recommendation: a tiny always-on box per branch (Raspberry Pi / mini PC / even an existing Windows PC) running a Python service with pyzk. It polls the device (or listens for realtime events), keeps a local queue (SQLite), and uploads to the backend over HTTPS with retries.
  - **ESP32 (owner's cheap option):** feasible as a store-and-forward relay, but it is a **spike**, not a commitment. Two ways: (1) ESP32 speaks the ZK TCP protocol itself and polls the device; (2) the device pushes ADMS to the ESP32 on the LAN, and the ESP32 forwards over HTTPS to the cloud while buffering to flash. Constraints: memory, no ready-made maintained ZK library confirmed, TLS cost, OTA updates, debugging effort. Decide after Milestone 3's device test; default to a Pi/PC bridge.
- Why a bridge can still be worth having even when ADMS works: it can buffer when the internet is down and it lets us use HTTPS from the branch to the cloud.

### 3.4 Decision procedure (Milestone 3)

1. Check the device menu for Cloud Server/ADMS (3.2). If present → try path A against the dev backend (use a temporary public tunnel or a VPS).
2. If the device does not support ADMS → path B with a bridge.
3. Whichever is chosen, both feed the same internal `PunchSource` → `raw_punches` pipeline.
4. Record the outcome in `docs/device-notes.md` and update this plan.

### 3.5 Employee enrollment

Enroll fingerprints directly on the device (device PIN/User ID = employee code in our system). The system stores the **mapping** `(device, PIN) → employee`, never fingerprint templates. A later enhancement could push user records to devices via ADMS commands.

---

## 4. Sahl integration

### 4.1 What was found (research, Nov 2026)

- Sahl (`getsahl.com`, by Justagain, Cairo) is a **Windows desktop** inventory/accounting program for stores and warehouses: sales, purchases, customer/supplier accounts, cash drawer ("الخزينة"), payments & expenses, expense analysis (which includes salaries as an expense category), multi-store, multi-user with permissions.
- It supports **linking branches over the internet**, **exporting reports to Excel**, and **backups** to a file. Invoice print templates are customized through Excel.
- **No public API, SDK, or documented import interface was found** on the site's public pages (home, learn index, payments page). Absence of evidence is not proof — the vendor may offer something privately.

### 4.2 Consequence

Direct "API integration" cannot be assumed. Candidate integration paths, in order of preference (**all unverified**):

1. **Official path:** ask Sahl support (`getsahl.com/support`, ticket) whether any of these exist: import of payments/expenses from Excel/CSV, an API, a database schema document, or a partner program. Ask specifically about **employee salaries** and **loans/advances (سلف)** handling and which Sahl version/edition the company has.
2. **File-based:** our app exports a file in exactly the layout Sahl can import (if Sahl has an import feature).
3. **Guided manual entry:** our app produces a clean weekly "payment voucher" report (per employee: net salary, deductions, overtime, loan installment) that the accountant keys into Sahl; the system marks each line "posted to Sahl" by hand.
4. **Direct database / UI automation:** technically possible but fragile and potentially unsupported — **only with the vendor's blessing**, never writing to Sahl's data files directly without a backup and explicit owner approval.

### 4.3 Plan

- Milestone 9 begins with a **1-day spike** answering OPEN-2 and picking from 4.2.
- Build an `AccountingExporter` interface (`exportWeeklyPayroll(period): ExportResult`) so the chosen path is a plug-in. Ship the **Excel/CSV + printable voucher** exporter first; it is useful regardless.
- Loans: until OPEN-10 is answered, loans are tracked in our DB (principal, installment, balance) and exported; the source of truth is not changed.

---

## 5. Architecture

```
 Branch A device ─┐  ADMS push (HTTP :80) ──────────────┐
 Branch B device ─┤                                      ▼
 Branch C device ─┘                           ┌─────────────────────┐
        │  (if no ADMS)                        │  Backend (Node/TS)  │
        ▼ ZK TCP :4370 (LAN)                   │  • /iclock/*  ingest│   ┌───────────┐
 Branch bridge (Python/pyzk or ESP32) ──HTTPS─▶│  • REST API         │──▶│ PostgreSQL│
        (SQLite queue, retries)                │  • WebSocket live   │   └───────────┘
                                               │  • jobs (pg-boss)   │
                                               └───────┬─────────────┘
                                   HTTPS + WSS         │
                         ┌─────────────────────────────┴───────┐
                         ▼                                     ▼
              Desktop app (Electron, Windows)         Mobile app (Flutter, Android)
              local SQLite cache + outbox (offline)   live dashboard
                         │
                         ▼
               AccountingExporter → Sahl (see section 4)
```

Principles:
- **One source of truth:** the cloud PostgreSQL. Clients never connect to the DB directly.
- **Event-sourced punches:** `raw_punches` is append-only; `attendance_days` is a derived, recomputable table.
- **Recomputation is safe:** changing a rule or approving an adjustment recomputes affected days; **closed payroll periods are snapshots** and are not changed by later rule edits.
- **Single backend instance** (enough for this scale). Live updates via in-process event bus + WebSocket/SSE; no Redis.

---

## 6. Tech stack

| Layer | Choice | Why |
|---|---|---|
| Language | **TypeScript** everywhere except bridge (Python) and mobile (Dart) | One language for backend + desktop; shared types/validation |
| Monorepo | **pnpm workspaces** (+ Turborepo optional) | Shared `rules-engine` and `shared` packages |
| Backend | **Node.js 22 LTS + Fastify** + **zod** validation | Fast, small, good for plain-text ADMS bodies and JSON API |
| ORM / migrations | **Prisma** (or Drizzle — pick one at Milestone 1 and stick to it) | Typed schema + migrations an agent can maintain |
| Database | **PostgreSQL 16** (self-hosted in Docker on the VPS) | Free, standard, scales vertically for years; trivially movable to a managed Postgres later |
| Jobs / scheduling | **pg-boss** (Postgres-backed queue) | No Redis; nightly recompute, backups, digest jobs |
| Realtime | Fastify WebSocket (`@fastify/websocket`) or SSE | Live "who is in" dashboard |
| Auth | Email/username + password (argon2), short-lived JWT + refresh token; role claim | Same access for now, roles modeled for later |
| API docs | OpenAPI via `@fastify/swagger` | Generate the Dart client for the Flutter app |
| Desktop | **Electron + React + Vite + TypeScript**, TanStack Query/Table, i18next, Tailwind (logical properties for RTL) | Windows target, known stack, good table/report UX |
| Desktop local store | **SQLite (better-sqlite3)** for offline cache + outbox | Offline requirement |
| Desktop packaging | electron-builder (NSIS installer) + electron-updater | Auto-update on Windows |
| Mobile | **Flutter (Android)**, Riverpod, `intl` ARB (ar/en, RTL), generated OpenAPI client | Dashboard + live data; owner already knows Flutter |
| Branch bridge | **Python 3.11 + pyzk** + SQLite queue + `requests`/`httpx`; run as service (systemd/NSSM) | Mature ZK client library; simple |
| Reverse proxy / TLS | **Caddy** | Automatic HTTPS for API; separate plain-HTTP site block for `/iclock/*` only |
| Tests | Vitest (TS), Playwright (desktop e2e, later), `pytest` (bridge), Flutter test | Rules engine needs heavy unit coverage |
| CI | GitHub Actions: lint, typecheck, test, build | — |
| Container | Docker Compose for prod (caddy + api + postgres) | Provider-agnostic hosting |

---

## 7. Hosting, database, backups (budget ≤ $5/month)

### 7.1 Findings (VERIFY at deploy time — prices moved a lot in 2026)

- **Hetzner Cloud** was the usual budget answer, but sources in Oct–Nov 2026 report price increases in 2026 (the 2-vCPU/4 GB CX23 around **€5.5–6/month incl. IPv4**) and that the cost-optimized CX/CAX plans showed as **not orderable** on several check dates (Sept–Oct 2026). → **Not recommended** for this budget right now.
- **Oracle Cloud Always Free:** reported as free indefinitely with an ARM allowance of up to 4 OCPU / 24 GB RAM and 200 GB block storage (also two small AMD micro VMs). Caveats: requires a credit card for sign-up, home-region/capacity availability can block creating ARM instances, and idle instances may be reclaimed (**VERIFY** current terms). Best option if sign-up works.
- **Paid cheap VPS around $4–5/month:** e.g. Linode/Akamai ($5 plan), Kamatera (from ~$4, custom config), Contabo, IONOS (the very cheap IONOS tier appears to have been removed/changed in 2026). Compare **renewal** price, not the promo price; check that port 80 is open and IPv4 is included.
- Managed free-tier databases (Supabase, Neon, etc.) exist, but their current limits were **not** verified in this research. They are an alternative, not the default (see below).

### 7.2 Recommendation

1. **Primary:** Oracle Always Free ARM VM running Docker Compose (Caddy + API + Postgres). $0.
2. **Fallback:** any ~$4–5/month VPS with ≥1 GB RAM (2 GB preferred), IPv4, running the identical Compose file.
3. **Database:** Postgres in the same Compose stack. At ~220k punches/year the data stays well under 1 GB for years. Because it is plain PostgreSQL, scaling later = move the same dump to a managed Postgres (Neon/Supabase/DO/etc.) by changing `DATABASE_URL`. No code change.
4. **Backups (mandatory):** nightly `pg_dump` (compressed, encrypted) pushed to free object storage (e.g. Backblaze B2 or Cloudflare R2 free tiers — **VERIFY** limits) + keep 14 daily / 8 weekly. Monthly **restore test** documented in `docs/runbook.md`. A single VPS is a single point of failure; backups are the safety net.
5. Domain: cheap domain or a free DNS name; needed for HTTPS and for the device to call the server by name.

### 7.3 Server hardening (checklist in Milestone 2)
Firewall allowing only 22 (key-only SSH, preferably restricted), 80, 443; fail2ban; unattended security upgrades; Postgres not exposed publicly; secrets in `.env` outside the repo.

---

## 8. Data model (initial — PostgreSQL)

All tables: `id` (uuid), `created_at`, `updated_at`, `archived_at` (nullable; archive = soft delete), `created_by` where relevant. Money as `numeric(12,2)`. Timestamps `timestamptz` (UTC); a branch has an IANA `timezone` for local-day logic.

- **branches**: name, code, timezone, address, active.
- **devices**: branch_id, serial_number (unique), model, firmware, protocol (`adms` | `bridge`), last_seen_at, last_ip, comm_key (encrypted, nullable), status.
- **employees**: employee_code (unique, = device PIN), full_name, phone, national_id (optional, sensitive), hire_date, home_branch_id, job_title, status (`active`/`archived`), rate_amount, rate_unit (`hour`/`day`/`week` — OPEN-3), notes.
- **device_pins**: device_id, pin, employee_id (maps device user → employee; supports same person on several devices).
- **shifts**: name, start_time, end_time, crosses_midnight, break_minutes (stored but not tracked), active.
- **shift_assignments**: employee_id, shift_id, weekdays (bitmask/array), valid_from, valid_to.
- **weekly_off_days / off_day_rules**: employee_id, weekday, valid_from, valid_to (modifiable days off).
- **holidays** (OPEN-6): date, name, branch_id nullable.
- **raw_punches** (append-only): device_id, pin, punched_at (UTC), status_raw, verify_raw, payload_raw, received_at, unique(device_id, pin, punched_at).
- **punch_adjustments**: employee_id, branch_id, punched_at, direction, reason, created_by (manual corrections, e.g. missing punch).
- **attendance_days** (derived): employee_id, branch_id, work_date (local), shift_id, first_in, last_out, late_minutes, early_leave_minutes, overtime_minutes_detected, worked_minutes, status (`present`/`absent`/`leave`/`off`/`holiday`/`needs_review`), review_reason, computed_at, rule_set_id.
- **leave_types**: name (vacation/sick/approved_off/…), paid (nullable until OPEN-6), active.
- **leave_requests**: employee_id, leave_type_id, from_date, to_date, notes, approved_by, approved_at, pre_notified (bool for absences), status.
- **absence_records**: employee_id, work_date, pre_notified (bool), source (`auto`/`manual`).
- **overtime_approvals**: employee_id, work_date, approved_minutes, approved_by, approved_at, note.
- **rule_sets** (effective-dated, versioned): effective_from, late_grace_minutes (default 15), late_multiplier (3), overtime_multiplier (1.5), absence_prenotified_days (1), absence_unnotified_days (1.5), late_grace_scope (OPEN-9, nullable), early_leave_* (OPEN-4, nullable), rate derivation settings (OPEN-3, nullable), week_starts_on (OPEN-11, nullable), rounding settings, currency.
- **payroll_periods**: start_date, end_date, status (`open`/`reviewed`/`closed`/`exported`), closed_by, closed_at, rule_set_id.
- **payroll_lines**: period_id, employee_id, base_pay, late_deduction, early_leave_deduction, absence_deduction, overtime_pay, loan_deduction, adjustments, net_pay, **snapshot_json** (all inputs and intermediate numbers, so a closed line can be explained later).
- **loans**: employee_id, principal, issued_on, installment_amount, balance, status (OPEN-10).
- **loan_transactions**: loan_id, date, amount, kind (`issue`/`repayment`/`adjustment`), payroll_line_id nullable.
- **sahl_exports**: period_id, kind, file_path/hash, exported_at, exported_by, status (`generated`/`posted_manually`/…).
- **users**: username, password_hash, role (`owner`/`manager`/`hr`), branch_scope (nullable = all), language, active.
- **audit_log**: actor, action, entity, entity_id, before_json, after_json, at. Written for every change to employees, rules, rates, leave, overtime, adjustments, payroll status.
- **sync_outbox / change_feed** (offline support): see section 16.

---

## 9. Business rules engine

Lives in `packages/rules-engine` (pure functions, no I/O). Inputs: punches for a day, shift, off-days, leave, approvals, rule set, employee rate. Outputs: `attendance_day` computation and `payroll_line` numbers, **plus an explanation object** (every number traceable).

### 9.1 Daily computation
1. **Group punches per employee per local work-date** (use branch timezone; a shift crossing midnight belongs to the date it started on).
2. **Debounce:** ignore duplicate punches within a configurable window (default setting; the device may double-record).
3. **In/out derivation:** first valid punch of the work day = check-in; last = check-out (if ≥2 punches). Ignore the device's `status` flag for direction (see 3.3). If exactly 1 punch → `needs_review` (OPEN-5).
4. **Late minutes** = `max(0, first_in − shift_start)` in whole minutes (rounding setting).
5. **Early-leave minutes** = `max(0, shift_end − last_out)` (money effect gated by OPEN-4).
6. **Overtime detected** = `max(0, last_out − shift_end)` (threshold/rounding gated by OPEN-8). **Paid overtime = only the approved minutes** (`overtime_approvals`).
7. **Day status:** off day → `off`; leave → `leave`; no punches on a working day with no leave → `absent` (then pre-notified or not per record); else `present`.

### 9.2 Money formulas (parameters come from the active `rule_set`)

Let `minute_rate` and `day_rate` be derived from the employee's rate per OPEN-3 (formula is a setting; **unset = payroll cannot be finalized and the UI says why**).

- **Lateness deduction** (confirmed): if `late_minutes > late_grace_minutes (15)` → `late_minutes × minute_rate × late_multiplier (3)`; otherwise `0`. Note: when exceeding the grace, **all** late minutes count (not just the excess). Scope per day vs per week is OPEN-9.
- **Overtime pay** (confirmed): `approved_overtime_minutes × minute_rate × overtime_multiplier (1.5)`.
- **Absence deduction** (confirmed): pre-notified → `1 × day_rate`; not pre-notified → `1.5 × day_rate`.
- **Early-leave deduction:** OPEN-4 (disabled until set).
- **Loan deduction:** OPEN-10 (disabled until set).
- **Net pay** = base weekly pay − late − early_leave − absence − loan_deduction + overtime + manual adjustments (adjustments need reason + author).

### 9.3 Worked examples (use as unit tests; numbers are abstract units, rate derivation is illustrative only until OPEN-3 is answered)

Assume `minute_rate = 1.00`, `day_rate = 400`, grace 15, late ×3, OT ×1.5.

| Case | Input | Expected |
|---|---|---|
| Within grace | late 10 min | deduction 0 |
| At grace boundary | late exactly 15 min | deduction 0 (rule is "more than 15") |
| Just over | late 16 min | 16 × 1.00 × 3 = **48** |
| Over | late 20 min | 20 × 1.00 × 3 = **60** |
| Overtime approved | 90 approved min | 90 × 1.00 × 1.5 = **135** |
| Overtime not approved | 90 detected, 0 approved | **0** |
| Absence, notified | 1 day | **400** |
| Absence, not notified | 1 day | **600** |
| Single punch day | 1 punch | status `needs_review`, no deduction |
| Duplicate punches | 2 punches 30 s apart | treated as one |

### 9.3.1 Edge cases the tests must cover
Shift crossing midnight; punches at exactly shift start/end; DST change day; employee archived mid-week; rule set changed mid-week (use the rule set effective on each day); leave covering part of a week; approved overtime on a day with no punches (reject); manual adjustment after period closed (must reopen with audit).

---

## 10. Features

### MVP (Milestones 1–8)
- Branch, device, employee CRUD + archive/restore; bulk import from Excel/CSV
- Device→employee PIN mapping
- Shift templates, assignment, weekly off days
- Punch ingestion (ADMS and/or bridge), idempotent, with device health (last seen)
- Daily attendance computation with "needs review" queue and manual adjustments
- Leave and absence registration (vacation, sick, approved off; pre-notified flag)
- Overtime approval workflow
- Configurable rule sets (effective-dated) editable in UI
- Weekly payroll preparation, review, close, snapshot
- Reports (weekly payroll, attendance, lateness, overtime, absence) → Excel / PDF / print
- Live dashboard (desktop + Android): per branch and all branches — present now, left, not yet arrived, absent, late today
- Arabic/English UI with RTL
- User accounts and roles, audit log
- Backups and runbook

### Phase 2
- Offline mode with sync (section 16)
- Sahl exporter beyond Excel (after OPEN-2)
- Loans module with installments (after OPEN-10)
- Mobile push notifications (late arrivals, device offline) (OPEN-15)
- Branch-bridge fleet monitoring; ESP32 relay if the spike succeeds
- Employee self-service view (read-only) — only if requested

### Not in scope (until requested)
Breaks tracking, fingerprint template storage in cloud, face recognition, tax/insurance calculation, shift scheduling optimization.

---

## 11. User stories (with acceptance criteria)

Roles: **Owner**, **Manager**, **HR**. (Same permissions for now.)

**Employees & setup**
- US-1 As HR, I add an employee with code, name, branch, rate and shift so that punches map to them. *AC:* employee code is unique; PIN mapping can be added per device; every field editable; change is audited.
- US-2 As HR, I archive an employee who left and can restore them. *AC:* archived employees disappear from daily lists but remain in history/reports; punches from their PIN are kept and flagged "archived employee".
- US-3 As HR, I import employees from Excel. *AC:* preview with row errors; no partial silent failures.
- US-4 As Owner, I add a new branch and register its device. *AC:* device appears with online/offline status after its first heartbeat.
- US-5 As HR, I define shifts and off days per employee. *AC:* supports shifts that cross midnight; changes apply from a chosen date.

**Attendance**
- US-6 As a Manager, I see who is in my branch right now. *AC:* list updates within seconds of a punch (live); shows time in, shift, late status.
- US-7 As an Owner, I see all branches on one screen: present, left, not yet arrived, absent. *AC:* counts per branch and total; tap/click through to names.
- US-8 As HR, I review days marked "needs review" (missing punch) and fix them with a reason. *AC:* fix creates an adjustment (original punches untouched), audit entry shows who/why.
- US-9 As HR, I register vacation, sick leave, and approved off days for employees. *AC:* date range, type, note; affected days show as leave, not absence.
- US-10 As HR, I record an absence as pre-notified or not. *AC:* deduction differs (1 vs 1.5 days) and is shown in the payroll line.

**Overtime & rules**
- US-11 As a Manager, I approve overtime minutes per employee/day. *AC:* only approved minutes are paid; approval is audited; cannot approve more than detected without an override reason.
- US-12 As Owner, I edit grace minutes, multipliers and absence days. *AC:* new values take effect from a chosen date; closed payroll is not affected; the change is audited.

**Payroll**
- US-13 As HR, I generate the weekly payroll for all or one branch. *AC:* per-employee breakdown with an explanation of every deduction; blocked with a clear message if a required setting (OPEN-3/OPEN-11) is missing.
- US-14 As Owner, I review and close the period. *AC:* closed periods are immutable snapshots; reopening requires reason and is audited.
- US-15 As HR, I export the payroll for the accountant (Excel/CSV/printable voucher), later directly toward Sahl. *AC:* export is reproducible; export history recorded.

**Mobile**
- US-16 As an Owner, on my Android phone I open a dashboard with all branches' live status. *AC:* works on mobile data; shows last-updated time and a clear "live/disconnected" indicator.
- US-17 As an Owner, I tap a branch to see who is in, who left, who has not attended. *AC:* names + times, search, Arabic/English.

**Reliability / admin**
- US-18 As an Owner, I'm warned if a branch device has not reported for N minutes. *AC:* device status visible on dashboard; N configurable.
- US-19 As an admin, I can restore from backup. *AC:* documented, tested procedure.
- US-20 As HR on a branch PC with a poor connection, I keep working offline and my changes sync later (Phase 2). *AC:* see section 16.

---

## 12. API surface (outline — REST/JSON, versioned `/api/v1`)

- Auth: `POST /auth/login`, `/auth/refresh`, `/auth/logout`
- CRUD (+ `POST /:id/archive`, `/:id/restore`): `/branches`, `/devices`, `/employees`, `/shifts`, `/shift-assignments`, `/off-days`, `/holidays`, `/leave-types`, `/leave-requests`, `/absences`, `/overtime-approvals`, `/rule-sets`, `/users`
- Attendance: `GET /attendance/days?from&to&branch&employee`, `POST /attendance/adjustments`, `POST /attendance/recompute`
- Live: `GET /live/summary`, `GET /live/branches/:id`, WebSocket `/live/stream` (events: `punch`, `device_status`, `day_updated`)
- Payroll: `POST /payroll/periods`, `GET /payroll/periods/:id`, `POST /payroll/periods/:id/close|reopen`, `GET /payroll/periods/:id/export?format=xlsx|csv|pdf`
- Loans: `/loans`, `/loans/:id/transactions`
- Reports: `/reports/{lateness|overtime|absence|attendance|payroll}`
- Device ingestion (no auth token; device-SN allowlist): `/iclock/*` (section 3)
- Bridge ingestion (HTTPS, per-bridge API key): `POST /bridge/punches` (batch, idempotent)
- OpenAPI document at `/api/docs`; Flutter client is generated from it.

Standards: cursor pagination, ISO-8601 UTC timestamps, error shape `{code, message, details}`, idempotency key on writes from offline clients.

---

## 13. Device simulator (needed from Milestone 3)

`tools/adms-simulator` (Node or Python script) that behaves like a device:
```
# handshake
curl "http://localhost:8080/iclock/cdata?SN=DEMO-01&options=all&pushver=2.4.1"
# push one punch (tab-separated PIN, time, status, verify)
curl -X POST "http://localhost:8080/iclock/cdata?SN=DEMO-01&table=ATTLOG" \
  -H "Content-Type: text/plain" --data-binary $'1001\t2026-11-16 09:05:00\t0\t1'
# expected reply: OK: 1
# heartbeat
curl "http://localhost:8080/iclock/getrequest?SN=DEMO-01"
```
It must also replay a day of realistic punches for 150 employees across 3 branches (seed script) so dashboards and payroll can be developed without hardware. Add a test that replays the same batch twice and asserts no duplicates.

---

## 14. Security & privacy

- Passwords hashed with argon2; JWT access (short) + refresh tokens; rate-limited login; optional 2FA later.
- Role-based checks on every route even though roles currently share access; `branch_scope` supported.
- Device endpoints: SN allowlist, optional Comm Key, payload size limits, per-IP rate limit, no other route reachable over plain HTTP.
- No fingerprint templates or photos stored; only punches and the device-PIN mapping.
- Sensitive fields (national ID, salary rates) hidden from API responses for roles that lack permission; all payroll/rate changes audited.
- TLS for API/WebSocket; DB not publicly exposed; encrypted backups.
- Personal data of employees is still personal data: keep access logs, and keep a documented retention approach (OPEN-14).

---

## 15. Internationalization (Arabic + English, RTL)

- All UI strings in i18n files (`ar`, `en`); no hard-coded text. Language switchable per user.
- Desktop: `dir="rtl"` for Arabic; use CSS **logical properties** (`margin-inline-start`, etc.); mirror icons/layouts; test tables and forms in RTL.
- Mobile: Flutter `intl` + ARB; `Directionality` follows locale.
- Dates/numbers: configurable numerals (Western vs Arabic-Indic); Gregorian dates by default; week start per setting (OPEN-11).
- Reports/PDF/Excel: Arabic fonts embedded; RTL sheet direction option.
- Employee names may be Arabic or Latin: search must be diacritic- and hamza-tolerant where practical.

---

## 16. Offline & sync (Phase 2 — scoped here so earlier code does not block it)

What "offline" must mean (confirm with the owner; **assumption flagged**): the desktop app stays usable for viewing and data entry when the internet is down, and synchronizes later.

- Punches are **not** at risk when the internet is down: ADMS devices retain unsent records and resend; a bridge queues in SQLite. Document this guarantee.
- Desktop keeps a local SQLite replica of the data it needs (employees, shifts, last N weeks of attendance) fed by a server **change feed** (`updated_at` + tombstones via `archived_at`).
- Offline writes go to a local **outbox** with client-generated UUIDs and idempotency keys; replay on reconnect.
- Conflicts: server timestamp wins for ordinary fields; **conflicting edits to rates, rule sets, and payroll are never auto-merged** — they are queued for review.
- Operations that require being online: closing payroll, changing rule sets, exporting to accounting.
- Design consequences for earlier milestones: UUID primary keys, `updated_at` everywhere, soft deletes only, idempotent write endpoints.

---

## 17. Repository layout & conventions

```
/
├─ PLAN.md                  (this file)
├─ QUESTIONS.md             (open questions raised by the agent)
├─ docs/
│  ├─ device-notes.md       (real device findings)
│  ├─ sahl-notes.md         (integration findings)
│  ├─ runbook.md            (deploy, backup, restore, rotate secrets)
│  └─ decisions/            (ADR-style short notes)
├─ apps/
│  ├─ api/                  (Fastify backend)
│  ├─ desktop/              (Electron + React)
│  └─ mobile/               (Flutter, Android)
├─ packages/
│  ├─ shared/               (zod schemas, types, constants)
│  └─ rules-engine/         (pure payroll/attendance logic + tests)
├─ tools/
│  ├─ adms-simulator/
│  └─ seed/
├─ bridge/                  (Python pyzk relay)
├─ deploy/                  (docker-compose.yml, Caddyfile, backup scripts)
└─ .github/workflows/
```

Conventions: strict TypeScript; ESLint + Prettier; conventional commits; every migration reviewed; env vars documented in `.env.example`:
`DATABASE_URL`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, `ADMS_ALLOWED_SERIALS`, `BRIDGE_API_KEYS`, `BACKUP_TARGET_URL`, `DEFAULT_LOCALE`, `TZ_DEFAULT`.

---

## 18. Roadmap

Each milestone ends with a runnable build, tests, and a short demo note.

| # | Milestone | Deliverables | Done when |
|---|---|---|---|
| 0 | **Discovery (human + agent)** | Identify device (3.2), photograph menu screens, ask Sahl support, answer OPEN-1/2/3/9/11 where possible | `docs/device-notes.md` + `docs/sahl-notes.md` + answered questions in `QUESTIONS.md` |
| 1 | **Foundation** | Monorepo, CI, Docker Compose dev stack, Prisma schema v1, auth, audit log, seed data (3 branches, 150 fake employees) | `pnpm dev` runs API + DB; migrations apply from scratch |
| 2 | **Deploy skeleton** | VPS + Caddy + Postgres + backups + hardening, HTTPS API, plain-HTTP `/iclock/*` block | Health endpoint public; backup + restore verified |
| 3 | **Punch ingestion** | `/iclock/*` endpoints, simulator, idempotent `raw_punches`, device status; **real-device test**; bridge (Python) if needed | A real punch appears in DB; duplicate replay creates no duplicates; device-notes updated |
| 4 | **Core CRUD (desktop)** | Electron shell, login, i18n ar/en + RTL, branches/devices/employees/shifts/off-days CRUD + archive + Excel import | All entities manageable from the UI in both languages |
| 5 | **Rules engine + daily attendance** | `packages/rules-engine` with all examples in 9.3 as tests; nightly + on-demand recompute; needs-review queue; adjustments | 100% of 9.3 cases pass; day view explains every number |
| 6 | **Leave, absence, overtime** | Leave/absence registration, overtime approval, rule-set editor (effective-dated) | Rule edits change future days only; audited |
| 7 | **Weekly payroll** | Period generation, review, close/reopen, snapshots, Excel/CSV/PDF export, printable voucher | Closed period reproducible exactly later |
| 8 | **Live dashboard + Android app** | WebSocket live feed; desktop dashboard; Flutter app (login, all-branches live, branch drill-down, ar/en) | Punch at device appears on dashboard in seconds |
| 9 | **Sahl integration** | 1-day spike (OPEN-2) → chosen exporter plug-in; loans module (OPEN-10) | Accountant can get weekly figures into Sahl with the agreed method |
| 10 | **Offline mode** | Local replica, outbox, sync, conflict queue (section 16) | Airplane-mode test: edit offline, reconnect, no data loss |
| 11 | **Hardening & handover** | Pen-test checklist, load test (150 employees), docs, installer + auto-update, runbook | Owner sign-off |

---

## 19. Testing strategy

- **Rules engine:** table-driven unit tests from 9.3/9.3.1; property tests (net pay never silently negative without a warning; recompute is idempotent).
- **Ingestion:** replay tests, malformed lines, out-of-order punches, device clock drift, timezone/DST day.
- **API:** integration tests against a real Postgres (Testcontainers).
- **Desktop:** Playwright e2e for the main flows in **both** languages and RTL screenshot checks.
- **Mobile:** widget tests + golden tests for RTL.
- **Backup/restore:** scripted drill.
- **Load:** simulate 3 devices × 150 users morning peak.

---

## 20. Risks & mitigations

| Risk | Mitigation |
|---|---|
| Device lacks ADMS / differs from expected | Dual ingestion paths + bridge (3.3, 3.4) |
| Device clock wrong / DST drift | Compare device time vs server on every heartbeat; alert on drift; allow time-sync command via ADMS later |
| Plain-HTTP device traffic | SN allowlist, no biometrics, only `/iclock/*` open on HTTP, limit payload |
| Sahl has no integration surface | Excel/CSV + voucher path works without it; vendor conversation first |
| Hosting price/availability changes | Provider-agnostic Compose; Oracle free + $5 fallback; recheck prices at deploy |
| Single server failure | Nightly encrypted offsite backups + tested restore; documented rebuild < 1 hour |
| Rules misunderstood (e.g., 15-min grace scope) | Explanations on every number; OPEN items surfaced; effective-dated rule sets |
| Payroll disputes | Immutable snapshots + audit log + raw punches retained |
| Offline conflicts | Never auto-merge money-related edits |
| Scope creep | Out-of-scope list (section 10) |

---

## 21. Sources used in research (all accessed Nov 2026)

- ZKTeco K40 / K40 Pro leaflet and reseller specs (TCP/IP, USB host, optional Wi-Fi, optional ADMS/Webserver): zkteco.com.eg product page; K40 Pro leaflet PDF; reseller listings.
- ADMS / iClock push protocol implementations (endpoints, payload format, device setup): `tanemrahman/zkteco-adms` (Packagist), `BNet.ZKTecoADMS` (NuGet), `dewanlab/laravel-zkteco-adms-core`, `athwari/laravel-zkteco-adms-server`, `django-fingerprint-attendance` (PyPI).
- Native pull protocol on TCP/UDP 4370 and LAN bridge pattern: `zkteco-lan-agent` (PyPI), `imrandevbd/laravel-attendance-hub`.
- Sahl: getsahl.com home, `/learn`, `/learn/payments` (no public API found).
- Hosting: Bitdoze, Better Stack, ComparEdge, findstack and other 2026 pricing write-ups on Hetzner price changes/availability; Oracle Always Free summaries; assorted cheap-VPS roundups. **All prices VERIFY before purchase.**

---

## 22. Immediate next actions (human)

1. At the device: record model, serial, firmware, and whether a **Cloud Server / ADMS** menu exists (3.2). Photograph the Comm menu screens.
2. Open a support ticket with Sahl asking about import/API for salaries and loans; note the Sahl version.
3. Answer OPEN-3 (what "rate" means and how day/minute rate are derived), OPEN-9 (grace per day or per week), OPEN-11 (pay week), OPEN-4 (early departure penalty).
4. Decide hosting (Oracle free vs ~$5 VPS) and buy a domain.
5. Give the agent this file and start at **Milestone 1** (Milestone 0 runs in parallel).
