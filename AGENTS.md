# Repository instructions

## UI and UX changes

Read [docs/design-system.md](docs/design-system.md) before changing any UI, CSS, layout, icon, chart, dialog, filter or report.

The design standard is the source of truth for readability, spacing, icon alignment, color and review. In particular:
- All readable text is at least 14 CSS px. Do not solve overflow by shrinking fonts.
- Preserve the card inset and use the shared, slightly smaller icon-to-title gap token (18 px at regular desktop widths, 16 px at intermediate widths, 14 px on small screens; compact KPI gaps are 14/12 px). Standard two-line headers use a 48 px icon container and a vertically aligned title/subtitle block (24 px + 3 px + 20 px line rhythm); let wrapped text grow.
- Keep top-level KPI cards compact and larger cards balanced; avoid excess empty space.
- Use restrained semantic color and consistent outline icons.
- Preserve approved sections and remove unnecessary labels without losing accessibility.
- Reuse existing shared components and styles rather than stacking competing overrides.
- Review desktop, laptop and mobile layouts, hover/focus states, long labels and the exact device drill-through.
- Maintain the design document whenever an approved design decision changes.

Run the production build and regression tests before publication. Test changes in the preview environment and obtain review before merging to production. Report actual verification status; a successful CI build is not visual approval.

## Data handling

Keep inventory processing local to the browser. Do not commit real customer exports, device/user identifiers or sensitive screenshots. Use synthetic/demo data in tests and shared examples. Preserve the same inventory scope, assessment date, classification and calculations across Dashboard, Device Explorer and Reports.
