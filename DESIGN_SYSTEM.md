# Tickin design system

## Spacing

Use the shared 4 px spacing rhythm: 4, 8, 12, 16, 24 and 32 px. In MUI `sx`, use the matching theme spacing values (`0.5`, `1`, `1.5`, `2`, `3`, `4`). Keep page gutters responsive at 16 px on narrow windows, 24 px at medium widths and 32 px on wide screens. Use logical properties such as `paddingInline` and `marginBlock` when writing custom CSS so Arabic RTL mirrors correctly.

## Sections and cards

Use the shared `SectionCard` for page groups such as filters, tables, charts, forms and settings. Keep existing theme colors and typography. Cards use the shared theme radius, border and surface; use 16 or 24 px content padding and a 16 or 24 px gap between page sections. Do not nest cards more than one level or wrap single controls. Keep headings only where the existing interface already has a heading.

## Tables and controls

Use consistent 12 px vertical and 16 px inline table cell padding. Keep dense operational tables compact and let wide tables scroll inside their own section rather than expanding the page. Align form controls and action buttons in responsive rows, with related controls grouped together.
