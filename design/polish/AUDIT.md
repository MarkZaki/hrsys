# Tickin UI polish audit

Baseline captured on 2026-12-09 from the seeded Docker app, before polish changes. Each reference is a 1× screenshot; the full light/dark and English/Arabic matrices are in `before/` at 1024, 1366, 1536, and 1920px. There are 224 page screenshots plus 60 form, drawer, menu, no-results, and API-error state screenshots. The baseline browser check found no runtime exceptions, external requests, document-level horizontal overflow, raw placeholders, or missing accessible names. These checks do not yet cover every kind of clipping or overlap.

## Cross-screen findings

- Mixed icon weights, the text glyph in the language control, and drawn check marks were replaced with the supplied SVG and one bundled outline family.
- Fractional shared spacing was normalized to the 4px grid; shared controls and table dimensions now use common tokens.
- Record tables retain internal horizontal scrolling and pinned name/action edges. Employee/device identifiers and pay values remain unbroken; long names/titles use an ellipsis and tooltip.
- Reports and payroll controls wrap without shrinking button labels or changing action order.
- Arabic employee-profile details now have a grid-aligned gap, protected labels, and isolated LTR values.
- Automated checks now inspect visible clipping, viewport-bound overlays, and overlapping interactive siblings. The full after matrix currently reports none of these issues.

## Screen audit

| Screen | Baseline reference | Audit |
|---|---|---|
| Login | [light EN 1024](before/login-light-en-1024.png) | Replace both hand-drawn check marks with the supplied logo. Header controls and sign-in fields are otherwise aligned. Capture invalid-credentials alert. |
| Forgot password | [light EN 1366](before/forgot-password-light-en-1366.png) | Add the shared logo alongside the existing wordmark. Form spacing is comfortable; capture submitted/error alert. |
| Set password | [dark AR 1024](before/set-password-dark-ar-1024.png) | Add the shared logo alongside the existing wordmark. Verify long reset-token/error content stays inside the card. |
| Dashboard | [dark EN 1366](before/dashboard-dark-en-1366.png) | KPI values and supporting text align; compact sidebar/footer is stable. Standardize icon family/size and capture quick-search dialog plus 1024px navigation drawer. |
| Devices | [light EN 1024](before/devices-light-en-1024.png) | Fixed: wide serial/actions remain intact in the table's own scroll area. Add/edit/archive states captured. |
| Employees | [light EN 1024](before/employees-light-en-1024.png) | Fixed: title/pay wrapping and dense rows. Long text has a tooltip; edge data captured. Existing `?` shift separator is visible in source and remains unchanged under the no-text-changes rule; owner may choose a replacement separately. |
| Employee profile | [dark AR 1024](before/employees-45b21013-a083-44ba-96e7-fac12583e08e-dark-ar-1024.png) | Fixed: mixed-direction labels/values use a larger gap and isolated LTR values. Edit dialog captured. |
| Daily attendance | [light EN 1024](before/attendance-light-en-1024.png) | Filters align and roughly ten rows remain visible. Keep the compact row rhythm. Capture correction dialog and employee/status dropdowns. |
| Reports | [light EN 1024](before/reports-light-en-1024.png) | Fixed: filters/exports wrap at control min widths, preserving action order and labels. Filter menu captured. |
| Payroll | [light AR 1024](before/payroll-light-ar-1024.png) | Fixed toolbar wrapping and unbroken numeric values. The closed demo payroll period does not offer a close confirmation. Wide breakdown content remains internally scrollable and needs owner review at actual data volume. |
| Rules | [dark EN 1366](before/rules-dark-en-1366.png) | Three-column controls align; small info icons sit inconsistently against labels. Standardize inline icon size/alignment and capture select menus. |
| Backup and restore | [light EN 1366](before/backup-light-en-1366.png) | Cards and full-width actions are aligned. Keep button sizes consistent; capture restore confirmation without selecting or restoring a file. |
| User management | [light EN 1366](before/users-light-en-1366.png) | Table fits and actions align. Add consistent tooltip coverage to icon-only row actions and capture create/edit/action menus. |
| Style guide | [dark AR 1366](before/__styleguide-dark-ar-1366.png) | Reusable examples fit. Standardize icon sizing in controls and retain the existing examples. |

## State capture limits

- Search dialog, narrow navigation drawer, reports/rules select menus.
- Employee/device/user forms, attendance correction, employee archive confirmation.
- Employee no-results and API-error states. Offline devices are present in the device list screenshots.

The current rules screen has no employee-exception dialog. The seeded payroll period is already closed, so its close confirmation is disabled; a safe draft period was not created. Restore confirmation requires selecting a backup file. Zero and 150-employee responses are mocked through CDP without modifying the database. State screenshots do not submit, archive, close payroll, restore backups, or mutate demo data.

## Final automated QA (2026-12-09)

- Playwright + local Microsoft Edge captured all 224 route/theme/language/viewport combinations (14 routes × 4 modes × 4 widths) into `after/`; `after/text-manifest.json` is the normalized visible-text record.
- Browser scan reported 0 page errors, console errors, external requests, document overflow, visible clipping, offscreen overlays, interactive overlaps, placeholders, basic accessibility-name issues, or text-parity differences.
- Axe ran on all 56 route/theme/language combinations at 1366px: 44 serious `color-contrast` instances and 0 critical violations. These palette findings are logged for a separate color-accessibility pass because color changes were out of scope.
- The state runner captured 68 safe dialog/menu/empty/error/edge-data states; the 150-employee and zero-row API responses were intercepted in-browser and runtime errors were 0. Payroll-close and restore confirmations remain unopened because the seeded period is already closed and restore requires a selected file.
- Desktop tests: 61/61 passed. Vite production build and API TypeScript build passed. A no-cache Docker web build and container recreation passed; full all-service no-cache build is in progress.
- The browser request monitor observed no external requests. A physical internet-disconnect test was not performed.
