# IntuneInventory design system

Status: working design standard for the preview branch, established during the December 2026 UI review. Apply to the homepage, Dashboard, Device Explorer, Reports, dialogs and generated reports. Values below describe the current design direction; legacy components must be brought into line during their own review. Do not redesign already approved sections without a reason.

## 1. Design intent

- Calm, spacious, modern and professional; information density must never compromise readability.
- Prefer consistent components, explicit design tokens and visual hierarchy over ad hoc CSS overrides.
- White cards on a soft, continuous page surface. Use restrained, meaningful color, not a monochrome or washed-out interface.
- Every card must have a clear purpose; avoid repeated information, unnecessary labels and decorative complexity.

## 2. Typography

| Role | Target CSS size |
| --- | --- |
| Page title | 32 px |
| KPI value | 30 px |
| Section title | 22 px (20 px on compact screens) |
| Card title | 19 px (18 px for compact variants) |
| Attention panel title | 20 px |
| KPI and group label | 15 px |
| Normal content, chart legends, controls and tables | At least 14 px |
| Supporting text, percentages, captions, footnotes and secondary metadata | At least 14 px |
| Report body | 14–15 px or larger as appropriate |

Section titles must be visually stronger than card titles. Use a short, 3 px blue section accent; do not introduce oversized headings.

14 px is the minimum for all readable UI text, including homepage previews, dropdowns, tooltips, navigation, badges and device details. Never reduce font size to force content into a card. Wrap text, shorten redundant copy, or adapt the layout. Use intentionally hidden text rules only for content that is not meant to be visually read; preserve accessible names. Keep adequate contrast: target at least 4.5:1 for normal text. Use regular/medium weight for body text and semibold for titles and important counts. Avoid excessive uppercase, bold or low-contrast gray. Use tabular numerals for comparable values.

The PostCSS rule in `vite.config.ts` enforces a 14 px floor for common CSS font-size declarations. This is a safeguard, not a substitute for inspecting rendered text; inline styles, SVG text, browser scaling and inherited styles still need review. Standalone HTML report styles must apply the same floor independently.

## 3. Spacing and alignment

| Element | Desktop baseline |
| --- | --- |
| Standard insight card inset | 24 px |
| Standard icon-to-title gap | 18 px |
| Compact insight card inset | 22 px at intermediate widths; 18 px on small screens |
| Compact insight icon-to-title gap | 16 px at intermediate widths; 14 px on small screens |
| KPI card inset | 18 px (16 px on small screens) |
| KPI icon-to-title gap | 14 px (12 px on small screens) |
| Space between dashboard cards | 20 px |
| Header-to-content rhythm | 22 px for insight cards (including Health & Security) |
| Attention panel inset | 28 px |
| Attention group gap | 26 px |
| Attention item padding | 15 px vertical / 18 px horizontal |
| Attention item gap | 12 px |
| Interactive status row padding | 10 px vertical / 12 px horizontal |
| Distribution and signal row gap | 8 px |
| Single-line legend or signal row height | 42 px minimum; wrap when necessary |
| Donut-to-legend gap | 18 px |
| Distribution and signal row inset | 10 px vertical / 12 px horizontal |
| Scope bar padding | 16 px vertical / 22 px horizontal |
| Standard card radius | 16 px |
| Interactive finding radius | 12 px |

**Icon alignment rule:** the left edge and top edge of the icon container sit one card inset from the inner card boundary. The gap between the icon container and the title block uses the separate shared icon-gap token, slightly smaller than the card inset, so the icon and text read as a connected group. Keep the card inset unchanged. Measure the icon container, not the SVG path. Apply this to standard insight cards. For headline KPI cards, retain the left inset and separate icon gap, but vertically center the icon container within the full card. Keep the text blocks aligned at their top inset so differing subtitle lengths do not shift headline values.

**Vertical header alignment:** a standard two-line card heading uses a 48 px icon container, a 24 px title line height, a 3 px interline gap and a 20 px subtitle line height. Center the text group within that 48 px height so its line boxes align with the icon's upper and lower edges. Keep title and subtitle visually connected; remove default heading margins. If text wraps, allow the header to grow and keep the icon top-aligned. Never shrink fonts to make the block fit.

Align sibling card headers, values and comparable rows. Preserve generous breathing room around content, but keep headline KPI cards compact. Equal heights within a row are acceptable when driven by the content; do not impose excessive minimum heights. A long label may wrap rather than clip. Hover backgrounds must have comfortable padding on all sides and never shift text or bars on hover. Use consistent vertical rhythm across sections. Adjust responsive grids rather than squeezing columns or reducing readable fonts.

## 4. Icons and color

Use consistent outline SVG icons with semantic meaning, a 24 × 24 viewBox and approximately 1.7–1.8 stroke width. Standard card icons render at 24 px inside a 48 px container; headline KPI containers are 48 px with approximately 26 px artwork; findings use 20 px artwork. Keep shape, border radius and baseline alignment consistent within a component family.

- Primary text: #0b1f44. Secondary text: #425b79 or #526b85 on suitable light surfaces.
- Page surface: #f4f7fb; the Dashboard uses a continuous #eef3f8 canvas shared with its sticky context, without separate gradients or a decorative grid behind the controls. Cards: subtle vertical gradient from #ffffff to #f8fbff, shared by standard insights, headline KPIs and Attention required. Dashboard card borders: #cddbea. Finding surfaces: #eff4fa. Inner data, legend, status and finding rows use a very subtle 1 px outline (`rgba(82,107,133,.075)`), allowing the background and chart to lead; semantic status tints are unchanged. Interactive hover: #e3eefc with #b4cbe6 borders where applicable. Use subtle shadows to distinguish surfaces, not strong gradients.
- Category accents: blue for inventory/compliance/activity, teal for encryption and integrity, violet for certificates. Use soft tinted icon containers. Category color is not a health verdict.
- Status/chart palette: good #12855c, bad #c74450, warning #bb7c14, neutral #8796a8.
- Status semantics: green for healthy/confirmed positive status, red for an explicit adverse finding, amber for warning or grace period, gray for unknown/other where appropriate. Never treat missing data as healthy or unhealthy by default.
- Keep chart segment colors consistent with the legend. Do not assign severity colors by arbitrary sort order. Use text labels and icons as well as color.
- Prefer white surfaces with restrained accents in icons, graphs and borders. Do not paint entire cards yellow or red just to indicate an exception.

## 5. Interaction and responsive layout

- Remove redundant visible control labels when the selected value communicates the purpose (e.g. All platforms and All activity states). Retain programmatic accessible names and keyboard focus.
- Maintain consistent dropdown sizes, alignment and placement. Keep menus above surrounding cards.
- Clickable findings, chart rows and relevant status labels lead to the matching devices in the Explorer with the same scope. Do not imply clickability when no action is available.
- Allow content to reflow on small screens. No horizontal page overflow, overlap, truncated critical labels or clipped counts. Tables may scroll within their container.
- Maintain a visible focus indicator and meaningful keyboard navigation. Test normal and hover/focus states. Use native accessible controls where possible.
- Keep Dashboard, Explorer and Reports consistent in platform/activity scope and assessment timestamp. Use shared calculation/classification logic; distinguish unknown, unsupported and explicitly negative results.
- Report output should be self-contained, readable, accurate and explicit about source, scope, assessment date and limitations. Do not infer policy failures, vulnerabilities or hardware age from insufficient source fields.
- Never commit actual customer inventory exports, identifiers or screenshots containing personal information. Use demo or synthetic test data.

## 6. Implementation and review

Existing references:
- `src/InsightCardHeader.tsx`: shared dashboard card header with semantic icon library. Use this for new insight cards; do not create an independent header.
- `src/dashboard-finalization.css`: current reading scale, common card header geometry, health cards, overview and spacing.
- `src/HealthSecurity.tsx`: status palette, card headers and exact device drill-through.
- `src/AppV2.tsx`: KPI, scope and attention overview.
- `vite.config.ts`: minimum font-size build rule.
- `scripts/windows-reference.test.mjs`: existing regression coverage, including font rule.

Reuse the shared styling and components before adding rules. Consolidate legacy CSS as sections are revisited; do not introduce a new competing style layer for each review. Maintain this document when a design decision changes. Values above are design baselines, not a claim that every legacy component currently meets them.

### Required review checklist

- [ ] No readable text below 14 px; no clipping or faint secondary text.
- [ ] Card insets, icon gaps and comparable alignments follow the same tokens.
- [ ] A normal two-line card heading aligns vertically with its icon container; wrapped subtitles remain readable.
- [ ] KPI cards remain compact; larger cards have balanced whitespace.
- [ ] Status colors and icons have consistent meaning and contrast.
- [ ] Hover/focus backgrounds have adequate padding; interaction remains accessible.
- [ ] No redundant labels, duplicate cards or unnecessary decoration.
- [ ] Scope, counts, denominators, unknown values and drill-through agree.
- [ ] Check the full page at representative desktop, laptop and mobile widths (e.g. 1920, 1440, 1280 and 390 CSS px), including browser zoom and long labels.
- [ ] Run the build and regression tests; visually verify on preview with demo data and, where appropriate, a private local import.
- [ ] Obtain review before promoting changes to production.

Documentation does not replace testing. Preview deployment success alone is not visual approval.

Health & Security chart refinements: 9 px status tracks; all visible dashboard donuts share a 160 px diameter on wide viewports (1600 px and above) and 146 px at other sizes. Preserve the semantic amber grace-period category in both overall and activity-group compliance. Group counts must partition their own denominator exactly. Card footnotes should clarify the denominator or interpretation rather than repeat Attention required findings.

### Dashboard, homepage, navigation and management reports

- Use the shared dashboard header contract throughout. Reflow distributions into a label, count and percentage on one line with a 9 px track below; wrap long labels rather than shrinking text. Neutral composition bars use blue; warning, expired, unknown and positive status bars use semantic colors. Every visible donut is centered above its full-width legend, including wide cards; label, count and percentage align in shared columns. Do not convert approved Windows composition bars into donuts.
- Let card height follow real content and use adaptive one-, two- and three-column grids. Avoid oversized empty platforms/cards. Every expandable dashboard list (including version distributions, lifecycle combinations, signal and metric lists and status legends) initially shows at most five entries. The shared native button exposes all remaining entries and announces the total; collapse returns to the first five. Sort the entire dataset before choosing the first five; counts, chart segments and denominators never change when collapsing.
- Windows release lifecycle partitions the selected registrations by reported edition family and assessment date; unknown and specialist editions remain unknown. Drill-through selects the exact group of device IDs, not every edition from the release.
- The homepage uses a distinctive, heavy display headline with a blue-to-teal gradient fitted to the actual emphasized text across both lines, the compact OSDStage-inspired blue-dot “From Intune inventory to insight” eyebrow (5 × 12 px inset, 14 px minimum text), a short, regular-weight intro in secondary blue-gray (#526b85) explaining on-device inventory processing and no device/user data upload (no redundant metadata row beneath the actions), clearly prioritized text-only export/demo actions and an accurately labeled demo summary. The homepage hero headline uses one introductory line and two emphasized lines where space permits. The quieter illustration uses two borderless headline metrics, a flat Windows version distribution, and one gently elevated encryption card with a complete count legend. The latest version rows are explicitly labeled, and English number formatting is consistent within the illustration. Derive every count, percentage and chart segment from `demoPreviewStats`; use shared semantic colors and do not imply the three newest versions represent the entire Windows estate. Reflow charts and metrics instead of shrinking text; on small screens the encryption card returns to normal document flow. The illustration is deliberately noninteractive; the demo action opens the actual dashboard. Keep the export/demo hero as the primary start point. Follow it with the secondary “One inventory. Three perspectives.” section for Dashboard, Device Explorer and Reports, with a centered heading, a softly contrasting full-bleed surface (#edf3f8 to #eaf1f7) and generous vertical inset (36–54 px above, 44–64 px below on desktop; 26/36 px on mobile). Keep the normal hero-to-section gap and preserve the previous generous clearance to the heading. The pale section transitions directly into the navy workflow band without an intervening strip. Feature cards have a concise single description, uniform restrained blue outline icons, semibold headings and bottom-aligned text actions separated by a subtle line. Avoid redundant section copy and bullet lists. The full card is clickable via one native button with a stretched hit target and a card-level keyboard-focus outline; disable entry points while inventory is importing. The three homepage feature cards use a static, slightly richer blue-white gradient (#fbfdff to #e8f1fb); do not change background, border, shadow, position, icon or action styling on pointer hover. Keep the pointer cursor and keyboard-focus outline. Cards preserve the shared radius, 24 px inset (22/18 px responsive), 18/16/14 px icon-to-title gap and 20 px grid gap (16 px on small screens), with equal heights driven by content. The following “From export to insight.” workflow is a full-bleed navy contrast band (#102b50 to #153950) aligned to the same content width as the homepage, with centered light title and supporting copy, four light non-interactive ordered step cards in a responsive 4/2/1-column grid, normal-weight descriptions and 54–80 px vertical desktop inset (42 px on mobile). Keep the four stages and local-processing explanation accurate; no decorative links or duplicate calls to action. After the navy workflow band, use the light two-column “A report worth sharing.” section with practical assessment benefits and a restrained editorial report excerpt. The sample shows aggregated active compliance and encryption findings from the same demo generator, not device records or a duplicate dashboard. The single action opens Reports with the demo or current inventory. Stack at 1000 px and below, wrap labels, keep all report text at least 14 px and keep the privacy section below. The shared footer uses the workflow's navy gradient, the same 1400 px content width, a concise brand description, working Explore navigation, project links, and a short privacy reassurance; omit redundant feature lists and repeated repository links. Use 15 px body/navigation text, 17 px brand, 14 px minimum legal/version line, sufficient contrast, and a responsive 4/2/1-column layout. The desktop header follows the OSDStage layout in Inventory blue: brand at left, centered navigation (Dashboard, Device Explorer, Reports, FAQ), Share / GitHub utilities at right, without an inventory-dependent action. Use the measured OSDStage 82 px bar (3 px top accent and 1 px bottom border), 35 px brand mark with an 11 px gap to the 750-weight wordmark (up to 21.6 px), 44 px navigation controls with 16.32 px labels and spacious gaps, and a 48 px utility group containing 40 px controls and 20 px Share/GitHub icons. Keep the desktop Share icon-only with an accessible label and tooltip, FAQ as text, strong dark navigation text, a subtle gradient/shadow and identical soft tinted backgrounds for hover and active states, without underlines. Allow the long wordmark to wrap without colliding with the navigation at constrained desktop widths; keep a compact two-line brand at 1021–1279 px; use the mobile menu at 1020 px and below, retaining a labeled Share item and FAQ. The header never changes its actions based on inventory session state. Manage inventory in the session strip or homepage actions instead.
- Reports are editorial management documents, not dashboard replicas: concise conclusions, an executive key-figure strip, compact tables of supporting aggregate indicators, prioritized findings and recommended actions. Executive priorities are a bounded selection of existing inventory findings, sorted first by existing severity and then by count. No device identities or model lists are rendered. Preview and standalone HTML use the same escaped content, scope, timestamp and document styles. Print layout retains readable text and allows normal page breaks. The report tables explicitly wrap text within every cell (including long contextual breakdowns); do not inherit the Explorer's single-line table behavior. All content must remain readable without clipping or horizontal overflow in preview, standalone HTML and A4 printing. The Report Builder uses the shared 16 px card surface and responsive spacing, functional topic icons, regular-weight descriptions, visible native checkboxes with all eight topics selected initially, a select-all/clear-all control and a separate export toolbar. Topic cards have a concise naturally wrapping description (typically two lines), aligned with the title and extending underneath the right-aligned checkbox to use the available width. Use compact insets and equal height in four- or two-column grids without forced line breaks, reserved empty lines or truncation. Fleet composition uses the dashboard's platform groups and inferred hardware types: show the operating system mix, laptop/desktop share, smartphone/tablet share and any remaining or unknown form factors, all calculated from the selected registrations. The on-screen report aligns with both edges of the Report Builder at every responsive width; only the printed document is sized to A4 with print margins. The report itself uses an editorial title, explicit scope and assessment metadata, subdued tables with readable indicators and concise recommended actions. Render only relevant Windows/Android servicing indicators, explicitly distinguish no matching data and no applicable platforms, and include aggregate ownership coverage without device identities. Do not duplicate dashboard charts or repeated row icons in the report. 
- Cross-surface rules are grouped in `src/experience-polish.css`; the underlying dashboard card system remains in `src/dashboard-finalization.css`.

- A single responsive card-gap token controls both axes and the space between sibling card grids: 20 px at regular desktop widths, 24 px on wide desktop (1600 px and above), 16 px on mobile. Compact mobile KPI cards retain their 12 px gap. Do not mix 16 px group gaps with 20 px card gaps at desktop widths.

- Distribution and signal row surfaces must retain the shared `--dash-content-row-inset` (10 px vertical / 12 px horizontal on desktop, 10 px all around on mobile). The entire row and bar must sit inside that inset. Donut legends now use the same inset as other single-line status rows; Windows composition bars retain the standard bar-row rhythm. Legacy flat bar selectors must exclude `.unifiedDistribution` to prevent zero padding or shorter tracks from overriding the shared contract.

- Shared OS-version sort selects use a native accessible select with a 14 px outline chevron inset 11 px from the right and 34 px reserved for the indicator; preserve visible focus and clear spacing around the button.

- Prefer short, informative one-line card subtitles at desktop sizes so header and data-row starts align. Allow natural wrapping on small screens rather than truncating or reducing the type size. Keep qualifying context in a normal-weight footnote where needed.
- Expandable lists show the total in their toggle and announce the displayed count through the accessible name; remove redundant separate “Showing X of Y” text. Fleet cards include a concise, normal-weight contextual share and count of unknown classifications, with denominators made explicit.

- Do not repeat a single-color status bar's color as a decorative dot beside its label. Align the label and the full-width bar at the shared row inset. Retain the dots where they form a functional legend for donut or multi-segment charts.

- Separate the main card from its content: row outlines are deliberately much softer than the outer card border, with a stronger blue outline and background only for actionable hover/focus feedback. Preserve the existing one-pixel border geometry, gradient, spacing, and all chart colors so no text or bar moves between states.

- Windows lifecycle uses the same subtle, rounded status-row frames as the rest of the Dashboard, including the shared padding, gap, border, gradient and hover/focus feedback. Preserve the six clearly aligned fields (release, edition, devices, end of support, support remaining, share) on wide cards; use labeled responsive grids inside each row on narrow cards instead of horizontal scrolling. Devices and its header are left-aligned with tabular values; Share remains right-aligned on wide cards. All six headers sort ascending/descending with outline direction indicators, never underline (including hover and focus); on narrow cards expose equivalent select and direction controls. Default to earliest end-of-support date; sort all combinations before applying the five-row limit. Unknown release, edition and support dates remain last in either direction. Color is localized to the support-remaining indicator; do not underline release names, including on hover. The header counts unique mapped releases, not release/edition rows; qualify the count when unmapped versions exist. A native full-row button selects the exact edition-specific device group.

- Apple mobile version distributions use separate iPhone and iPad cards in the same responsive grid, with distinct device icons, family-specific OS labels and counts/shares within each family. Do not duplicate these distributions in a combined versions card. A group with unidentified hardware remains separate instead of assuming iPhone from a generic iOS/iPadOS export. All observed version rows are accessible through the shared five-row expansion; unknown versions remain included. The section sort applies to every version card and sorts the full dataset before truncation. Clicking a version uses the exact family/version device IDs.

### Dashboard chart and icon selection

- Use donuts only for broad whole-scope composition or headline status: Compliance status, Encryption status, OS breakdown, Primary user coverage and overall Ownership. Every platform-specific categorical comparison (including Device family, Cellular capability, Supervision and Storage availability) is a horizontal distribution. No duplicate/hidden charts. Ordinal age/patch/version and detailed state distributions use bars. Counts without a common denominator use metric/signal rows (e.g. distinct versions per OS in Version fragmentation; a donut would wrongly imply part-to-whole shares); compliance by activity uses segmented bars because it compares partitions for each activity group.
- Neutral bars are blue; unknown/unreported values are gray. Semantic status colors are green #12855c, amber #bb7c14, red #c74450 and gray #8796a8. Nominal donut categories use distinct blue, cyan and violet/slate hues; do not imply health with category colors. Use the same exact palette for donut slices and functional legend markers. No dot in a single-color bar row; multi-segment legends retain dots.
- All dashboard card headings (including Attention required) have a meaningful 48 px icon container with the shared outline glyph library. The topic determines the tint, independent of OS: blue for neutral inventory/hardware/software, teal for encryption, integrity and connectivity, violet for certificates, data quality and management, amber for attention signals. KPI/finding icon tints may reflect actual severity. Headline KPI icons use slightly richer, softly graded status tints and matching one-pixel card borders. Managed devices remains informational blue; compliance, encryption and inactivity follow their existing data-driven tone rules (blue/green/amber/red/gray as appropriate). Keep the KPI card surfaces neutral and text unchanged. Row-level identity glyphs are reserved for categories where a visual cue clarifies the meaning: operating systems, form factors, Models, Apple device families, primary users, user density and ownership. OS breakdown and Version fragmentation share the same 18 px blue-gray OS glyphs; dots appear only as chart keys. Manufacturers use plain names only (including unknown manufacturers), with no row logos, monograms, generic factory glyphs or empty icon slots; retain the card's topic icon. Models use the same device-type icon as Device types and Device Explorer, derived from the exact model's registrations and shared hardware classifier. A single consensus among known device types supplies the glyph; conflicting known types use a generic device glyph; unclassified models use the unknown glyph. Device Explorer uses that same form-factor glyph beside the device name. Generic numerical/status rows, individual OS-version rows, age groups and BIOS model counts do not get identity icons. Brand marks are limited to actual operating-system identity, monochrome and bundled locally; no remote logo lookup. In the management report, keep aggregate figures, tables and conclusions editorial and free of repeated row icons or manufacturer logos. Icons complement, never replace, visible labels and meaningful chart keys.

- Users & Ownership uses the shared 18 px row glyphs: assigned and unassigned user, one device, two devices, and a generic multiple-device glyph for three or more; corporate uses the briefcase and personal uses a single user silhouette. Unknown ownership uses the unknown glyph. Reuse these across overall and Windows ownership without changing category colors or adding decorative dots. Android and Linux use recognizable monochrome silhouettes from Simple Icons (https://github.com/simple-icons/simple-icons/tree/develop/icons; project CC0, individual logos remain their owners' marks), with the same glyph on each OS row and platform header.

- Version ordering is shared across dashboard lists, demo previews, Device Explorer (including original version/build/revision columns and filter options). Compare numeric components with no fixed width; e.g. 10.0.26100.9999 precedes 10.0.26100.10000 in ascending order. Windows marketing labels containing a build sort by the underlying build and revision, not the label; unknown versions stay last in both directions. Lifecycle release groups remain grouped by release and edition, and retain their independent release/support sort.


### Device Explorer and drill-through

- Keep platform/activity scope in the common scope bar; do not duplicate either filter in the Explorer. The default filters are Device type, Manufacturer, Model, OS version, Compliance and Ownership. Advanced filters start collapsed and show platform-specific fields only in the relevant single-platform scope or when an existing drill-through requires them.
- Give Device inventory the shared 16 px card radius, neutral gradient, subtle outer border and shadow, including a transparent rounded heading; do not clip filter menus. Space the inventory card from the scope bar by the shared 20/24/16 px responsive rhythm. Advanced filters uses a compact secondary outlined button with a meaningful filter glyph, a chevron and a clear expanded state. Age-range labels and selected values use medium weight; checkbox labels use regular weight. The column-count badge aligns with the button's text and icon, with centered tabular numerals and room for multiple digits.
- Display every active filter as a removable chip above the result count, including search and exact dashboard selections. Clear all removes Explorer filters without changing the inventory scope; the result denominator is the full selected scope. Filter options reflect real matching inventory records across all other active Explorer filters, global scope, search and exact drill-through selection. Ignore the dropdown’s own selection when deriving its available values so multi-select uses OR within a filter and AND across filters. Keep incompatible selected values removable and mark them as having no matches; never offer new impossible combinations. Export-field availability and the denominator remain based on the full selected scope.
- All positive device-count rows and headline KPIs may open their matching devices, retaining scope and assessment date. The exact classifier and membership must match the chart. Distinct version/BIOS counts are not device counts; they remain informational. Devices per user counts users, so drilling through shows all devices for those users rather than equating users with devices. A segmented activity row opens its whole activity group.
- Keep search, CSV export and column management together in the results toolbar. Use readable, sentence-case sortable headers, real chronological date and numeric version ordering, keyboard-operable device rows and a sticky header within a horizontally scrollable table. Pin the first visible column on desktop; don't pin wide columns on mobile. Show drag handles on hover/focus without shifting labels.
- Reuse the dashboard form-factor and OS glyphs in the Explorer; manufacturers and numerical rows remain unadorned. Use neutral detail-panel surfaces, 14 px minimum readable text, status colors only where meaningful, clear focus indicators, Escape to close and restore focus. Preserve unchanged original Intune fields in collapsible groups.


### Frequently asked questions

- FAQ is a primary navigation destination after Reports on desktop and mobile, including when no inventory is loaded. Share and GitHub remain utility actions, with icon-only desktop controls.
- Use a lightweight reading layout with a topic index, search, one surface per topic and continuously visible answers. Do not use accordions, numbering, oversized question weights or repeated category badges. Question headings use 600 weight, answers use normal weight and readable 15 px text; no ornamental icons. Topics wrap on narrow screens and answers remain within the viewport. Keep content aligned with the actual inventory classifiers, import rules and report behavior; emphasize local processing and the limits of snapshot-based assessment.

### Session navigation and import safeguards

- Return to the homepage through the brand without clearing an inventory or its scope. The homepage shows Resume inventory as the primary action and Open new export as the secondary action when an inventory is loaded. Every export-entry action opens the same accessible local file-selection dialog first; browse or drop a single CSV or ZIP there. Show privacy and file requirements before selection and use the same dialog for processing, success and retry. A new export replaces the existing inventory only after successful import; malformed input must leave the previous session intact. Clear inventory requires confirmation, resets the local session and returns home without modifying the original export or downloaded reports.
- Show a neutral blue session strip for fictional demo data or the actual local export filename. The filename remains in the workspace; the report identifies its source generically so filenames are not accidentally shared. Use a regular-to-medium-weight blue-gray export filename and two equally styled, outlined actions: Open new export (Open your own export for demo data) and Clear inventory, including on FAQ when a session exists.
- Keep the dashboard section links and platform/activity scope in one sticky context on desktop. Allow normal page flow on small screens. All links target visible sections and must work without being covered by dashboard cards. A clearly defined soft blue active background follows the current section, with 40 px minimum controls, 6 px item gaps and a subtle division between general and platform-specific sections. Use 14/16 px vertical navigation padding and 24 px clearance below the sticky context. Keep exactly one full-width separator at the bottom of the sticky context; do not add another horizontal rule above individual sections. Use whitespace and the short heading accent to mark each section.
- Validate that an input has device identity and inventory columns, reject malformed CSV rows with actionable errors, and escape formula-like text in CSV exports. Original inventory values in the Analyzer stay unchanged.
- Pin direct dependencies and preserve the tested dependency lock; use npm ci for preview builds.

- Homepage secondary content uses a one-time entrance reveal as individual headings, feature cards, workflow steps, report blocks and the privacy panel approach the viewport. Keep the hero immediately visible, reserve layout space, use at most 12 px vertical travel over 420 ms with small sibling delays (maximum 135 ms), and do not replay on reverse scrolling. Respect reduced motion, keyboard focus and print; no deferred content loading or external requests.
