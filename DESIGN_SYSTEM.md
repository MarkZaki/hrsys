# Tickin design system

## Tokens

`apps/desktop/src/design-tokens.ts` is the source for theme colors and shared layout values. `styles.css` exposes them as `--tickin-*` custom properties. Components should consume MUI theme palette values or these custom properties, not define one-off colors.

| Meaning | Light | Dark |
|---|---|---|
| Primary / interactive | `#5B5BF0` | `#7777FF` |
| Page | `#F4F2FB` | `#0E0E16` |
| Surface | `#FFFFFF` | `#16161F` |
| Sidebar | `#FFFFFF` | `#12121B` |
| Border | `#E6E3F2` | `#26263A` |
| Main text | `#1B1B2F` | `#F2F2F7` |
| Muted text | `#6B6B85` | `#A1A1B7` |
| Success / on time / positive amount | `#16834A` | `#55D68B` |
| Warning / late / deduction | `#B85C00` | `#FFB15C` |
| Error / absent / destructive | `#C23D4B` | `#FF7C88` |
| Leave / informational | `#3574C4` | `#79B7FF` |
| Day off / neutral | `#737383` | `#A1A1B7` |
| Overtime / early arrival | `#167D8D` | `#5ED6E5` |

The spacing rhythm is 4px. Shared radii are 8px (inputs), 12px (controls), 16px (cards), and pill. The shell uses a 248px sidebar and a 64px top bar. Interaction transitions use 160–180ms ease and reduced-motion preferences are respected. Animate opacity and transform where possible; do not animate layout.

### UI polish sizes

- Use the 4px spacing grid. Numeric MUI spacing is normalized to the nearest 4px; use `layoutTokens` for named values.
- Page padding stays within 24–32px, section gaps are 24px, and card content padding is 20–24px.
- Standard buttons, inputs and selects are 40px high; compact actions are 32px. Icon-only targets remain at least 32px.
- Shared tables use 52px body rows and 42px headers with 16px horizontal cell padding. Give columns a useful minimum width, keep identifiers and numeric values unbroken, and keep table scrolling inside its card. The employee/name and actions columns stay pinned while scrolling.
- Dialogs are capped to the viewport height with a scrolling body and a visible footer; use 24px padding and 12px between footer actions.
- Long names and titles use a one-line ellipsis with a title tooltip where a table needs compact density. Do not truncate currency, time, date or IDs.
- Keep changes in shared tokens and components first. Do not add page-level color, typography or component-shape overrides during a spacing polish pass.

## Typography and icons

Use the local/system stack `Inter, Segoe UI, Noto Sans Arabic, Tahoma, sans-serif`. The app has no remote font or icon loading; Material UI's Outlined icon family is bundled with the installed package. Use 16px inline icons, 18–20px navigation/control icons, and 24px empty-state icons. Icon-only controls need a localized accessible name and tooltip. Mirror directional arrows in RTL. Keep IDs, times, serials and money LTR and use tabular/monospace numerals when presenting dense numeric columns. Arabic follows the browser's locally available Arabic-capable system font. A dedicated bundled font is not yet included.

Use `public/tickin-logo.svg` through the shared `TickinLogo` component. It is the supplied artwork copied unchanged. The same SVG is the browser favicon source; PNG and ICO variants are generated from it for platform icons. Keep its square aspect ratio and preserve the artwork colors so the blue mark remains legible in both themes.

## Shared patterns

- **Shell:** `AppShell` provides persistent navigation, page title/back control, language and theme controls, role, user/logout, and a clickable live device status footer. On narrow screens, navigation becomes a drawer.
- **Cards and stats:** use MUI `Card` with theme border/radius/shadow. Keep a short label, prominent value, and supporting detail for stats.
- **Lists/tables:** use `RecordToolbar` above `RecordTable`; tables own pagination, search, empty and loading states. Keep row actions explicit and accessible.
- **Status:** use the palette mapping above and pair color with visible text. Do not reuse semantic colors decoratively.
- **Forms:** group related inputs into cards, use labels and inline help, and keep save/cancel actions visible. Destructive changes require confirmation.
- **Dialogs and toasts:** use MUI dialogs and the existing toast package; state the consequence for destructive actions.
- **Buttons and inputs:** prefer MUI Button/TextField/Select/Switch with the app theme. Use contained primary for the page's main action, outlined for secondary, and text for low-emphasis actions.

## Layout, RTL, and accessibility

Lists use a compact toolbar and scrollable table. Details start with back/title and summary cards. Forms use grouped sections. Settings use stacked sections. Dashboard uses a responsive KPI row then supporting cards. Use CSS logical properties for new layout rules. Arabic changes document direction and Emotion's RTL cache; keep numeric/identifier values explicitly LTR. Every control needs an accessible name, visible focus, and keyboard operation. Do not rely on color alone. Maintain 32px minimum targets (40px for primary actions), AA contrast, semantic HTML, and reduced-motion support.

## Unseen-screen procedure

Choose the closest reference pattern by purpose, keep its layout and semantic colors, place primary actions at the top/end of the toolbar, and put destructive actions last with confirmation. Add new reusable patterns here before applying them to one-off screens. Keep existing API behavior and features.

## Derived screens

| Screen | Reference pattern used | Notes |
|---|---|---|
| Login, forgot password, set password | Login + form cards | Keep connection mode and recovery flow, use the new palette and field/action hierarchy. |
| Employee and user add/edit | Form sections | Preserve all current fields, role permissions, device ID and rule inheritance. |
| Attendance correction and review | Daily Attendance + dialog | Keep date/status filters and reason-required audit flow. |
| Unmapped punches and incomplete rows | Daily Attendance + empty/review state | Keep raw values visible and give HR a clear mapping/review action. |
| Shifts, leave, vacation and off-day management | Employee/Profile + settings cards | Keep current behavior and avoid branch selectors. |
| Host/client settings and error pages | Settings + dialog/banner | Preserve LAN mode and make offline state explicit. |
| Export and payroll close dialogs | Reports/Payroll + confirmation dialog | Show selected range and consequence before export/locking. |
| First-run, empty and loading states | Dashboard + empty/loading components | Provide a single useful next action and preserve all navigation. |

## Intentional deviations / current limits

- The repository is a data-driven HR system, not the reference's fabricated attendance demo; labels and metrics remain tied to real available API fields.
- The default deployment remains single-branch. Branch navigation only appears when its existing feature flag is enabled.
- There is no bundled licensed font file in the repository. The UI uses local system fonts, including available Arabic fonts, and makes no runtime font request.
- The reference language toggle demonstrates Arabic and English; the existing French language remains available through the preferences UI/API translations.
