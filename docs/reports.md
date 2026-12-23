# Reports improvements

The existing Reports screen now provides four focused views (attendance summary, lateness, absence, payroll summary), a selectable duration unit, accessible progress-bar summaries, and the existing employee-level daily detail and exports. Filters remain the date range and employee selector. Reports use existing API aggregation and do not query the device.

The UI uses bundled MUI components and theme tokens; no external chart assets or runtime requests were added. PDF/Excel/CSV generation continues through the local API. The date range is capped at 367 days by the existing API.

This is an incremental redesign. Department/shift/status filters, previous-period comparisons, saved reports, column chooser/grouping, drill-down charts/heatmap, export preview dialog, combined-PDF layout inspection, and large data performance testing remain future work. The charts are accessible summary bars, not the full interactive chart set originally requested.
