# Tickin UI polish audit

Baseline captured on 2026-12-09 from the seeded Docker app, before polish changes. Each reference is a 1× screenshot; the full light/dark and English/Arabic matrices are in `before/` at 1024, 1366, 1536, and 1920px. There are 224 page screenshots plus 60 form, drawer, menu, no-results, and API-error state screenshots. The baseline browser check found no runtime exceptions, external requests, document-level horizontal overflow, raw placeholders, or missing accessible names. These checks do not yet cover every kind of clipping or overlap.

## Cross-screen findings

- The shell and pages mix Material `Rounded` and `Outlined` glyph variants. The language chip uses a text glyph instead of the icon family. The sidebar and login draw the logo with a generic check glyph instead of the supplied SVG.
- Small fractional MUI spacing values produce 2px, 6px, 10px, and 14px gaps alongside the 4px rhythm. Normalize shared MUI spacing to the nearest 4px token without changing page order or typography.
- Default, small, and icon-only controls do not share consistent heights. Standardize to 40px, with 32px compact actions; preserve existing labels and action placement.
- Record tables compress columns at 1024px. Text wraps in serials, shifts, and pay values; employee titles wrap word-by-word and inflate rows. Keep wide content inside its table viewport, retain readable identifiers/money/times, and keep the name and action edges available while scrolling.
- Reports and payroll toolbar buttons shrink until labels break onto several lines. Let the toolbar wrap by row while keeping actions in their existing order and location.
- Arabic employee-profile detail values touch their labels when mixed-direction values share a row. Add reliable isolation and spacing without changing the detail order.
- Page screenshot states show no horizontal document overflow at the tested widths. Add checks for clipped text, off-viewport overlays, and overlapping siblings, and review any deliberate inner table scrolling separately.

## Screen audit

| Screen | Baseline reference | Audit |
|---|---|---|
| Login | [light EN 1024](before/login-light-en-1024.png) | Replace both hand-drawn check marks with the supplied logo. Header controls and sign-in fields are otherwise aligned. Capture invalid-credentials alert. |
| Forgot password | [light EN 1366](before/forgot-password-light-en-1366.png) | Add the shared logo alongside the existing wordmark. Form spacing is comfortable; capture submitted/error alert. |
| Set password | [dark AR 1024](before/set-password-dark-ar-1024.png) | Add the shared logo alongside the existing wordmark. Verify long reset-token/error content stays inside the card. |
| Dashboard | [dark EN 1366](before/dashboard-dark-en-1366.png) | KPI values and supporting text align; compact sidebar/footer is stable. Standardize icon family/size and capture quick-search dialog plus 1024px navigation drawer. |
| Devices | [light EN 1024](before/devices-light-en-1024.png) | Serial numbers and action labels wrap inside narrow columns. Preserve full serials and give the table its own horizontal scroll. Capture add/edit form, archive prompt, and protocol menu. |
| Employees | [light EN 1024](before/employees-light-en-1024.png) | Job titles and pay units split across lines; shift times show a replacement separator; rows are taller than needed. Keep IDs, times, and money intact, reduce unnecessary vertical padding, and allow internal table scrolling. Capture create/edit and archive dialogs, plus no-match state. |
| Employee profile | [dark AR 1024](before/employees-45b21013-a083-44ba-96e7-fac12583e08e-dark-ar-1024.png) | Mixed-direction labels and shift/pay/date values visually touch. Add a larger grid-aligned gap and isolate LTR values. Capture edit dialog. |
| Daily attendance | [light EN 1024](before/attendance-light-en-1024.png) | Filters align and roughly ten rows remain visible. Keep the compact row rhythm. Capture correction dialog and employee/status dropdowns. |
| Reports | [light EN 1024](before/reports-light-en-1024.png) | Export buttons shrink and wrap labels into several lines beside filters. Let them wrap onto a second toolbar row at the same height. Keep summary/table alignment. Capture filter dropdown and export menu if present. |
| Payroll | [light AR 1024](before/payroll-light-ar-1024.png) | Period dates and actions compete for one row; action labels wrap into narrow tall buttons. Wrap controls cleanly and align button heights. Breakdown cells are dense; keep values unbroken and compact. Capture close-period confirmation without confirming it. |
| Rules | [dark EN 1366](before/rules-dark-en-1366.png) | Three-column controls align; small info icons sit inconsistently against labels. Standardize inline icon size/alignment and capture select menus. |
| Backup and restore | [light EN 1366](before/backup-light-en-1366.png) | Cards and full-width actions are aligned. Keep button sizes consistent; capture restore confirmation without selecting or restoring a file. |
| User management | [light EN 1366](before/users-light-en-1366.png) | Table fits and actions align. Add consistent tooltip coverage to icon-only row actions and capture create/edit/action menus. |
| Style guide | [dark AR 1366](before/__styleguide-dark-ar-1366.png) | Reusable examples fit. Standardize icon sizing in controls and retain the existing examples. |

## State capture limits

- Search dialog, narrow navigation drawer, reports/rules select menus.
- Employee/device/user forms, attendance correction, employee archive confirmation.
- Employee no-results and API-error states. Offline devices are present in the device list screenshots.

The current rules screen has no employee-exception dialog. The seeded payroll period is already closed, so its close confirmation is disabled; a safe draft period was not created. Restore confirmation requires selecting a backup file. The zero-employee API response is not yet separately mocked. These states are recorded for QA follow-up. State screenshots do not submit, archive, close payroll, restore backups, or mutate demo data.
