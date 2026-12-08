# UI implementation rules

Before writing or changing any UI, read `DESIGN_SYSTEM.md`. Use only design tokens and shared components. Follow the unseen-screen procedure. Support light/dark and LTR/RTL. Run the Playwright visual and click-through checks.

For every UI change, use only spacing and size tokens. Prevent overflow. Keep one icon family. Run the overflow and visual checks before finishing.

- Preserve existing features, API contracts, business calculations, database semantics, and offline/LAN behavior during UI work.
- Keep all UI assets local; do not add runtime CDN calls.
- Keep single-branch mode as the default and do not expose branch selectors in that mode.
- Update `PROGRESS.md`, `DECISIONS.md`, and `MANUAL_CHECKS.md` as applicable.
