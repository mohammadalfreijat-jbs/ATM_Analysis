# JBS ATM Dashboard — Hybrid Premium Redesign Plan

## Top-Level Overview

**Goal:** Fully redesign the JBS ATM Analytics Dashboard from a functional but plain Carbon-default UI into a polished, enterprise-grade "Hybrid Premium" product. The redesign retains Carbon Design System for all data components (DataTable, charts, notifications) but introduces Tailwind CSS for layout and custom UI elements.

**Scope:** All 8 pages + 4 shared components + SCSS/CSS theme layer.

**Key design decisions confirmed:**
- Fixed left sidebar (expanded by default, collapsible to icon-only)
- Tailwind CSS added alongside Carbon (layout, sidebar, KPI tiles, detail drawer)
- Animated KPI tiles with count-up and simulated trend arrows (computed from existing timestamp data)
- Full Leaflet map on Overview (replaces card grid placeholder)
- Chart → Table linking on every page (click chart element filters the table below)
- Row click → right-side overlay detail drawer (slides in, doesn't push content)
- Alert notification drawer (bell icon opens panel of P1 + fraud alerts)
- Date range picker added to GlobalFilterBar
- Carbon components kept for: DataTable, all charts, Modal, Tags, MultiSelect, Notifications

---

## Sub-Tasks

---

### Sub-Task 1 — Foundation: Tailwind + Layout Shell

**Status:** [ ] pending

**Intent:**
Install Tailwind CSS and wire it alongside Carbon. Replace the current top-header + content layout with a fixed left sidebar + main content area shell. This is the structural foundation everything else builds on.

**Expected Outcomes:**
- `tailwind.config.js` and `postcss.config.js` present and configured
- Tailwind utility classes usable in JSX without conflicts with Carbon CSS
- `AppShell.jsx` renders a fixed left sidebar and a scrollable main content area
- Current Carbon Header (`AppHeader.jsx`) replaced by the new sidebar
- App.jsx updated to use `AppShell`
- Sidebar shows: JBS logo, 8 nav items (icon + label), theme toggle, collapse button
- Sidebar collapse/expand state stored in `localStorage` and persisted across reloads
- Collapsed state shows icons only (48px wide); expanded state shows icons + labels (220px wide)
- Main content area smoothly transitions width when sidebar toggles

**Todo List:**
1. Install `tailwindcss`, `@tailwindcss/vite` (Vite plugin), and `autoprefixer` in `client/`
2. Configure `tailwind.config.js` with `content` paths covering all JSX files; set `prefix: 'tw-'` to avoid collisions with Carbon CSS classes
3. Add `@tailwind base/components/utilities` to a new `tailwind.css` file imported in `main.jsx` after `jbs-theme.scss`
4. Create `src/components/AppShell.jsx` — fixed sidebar on the left, `<main>` area on the right; sidebar width transitions via CSS variable `--sidebar-width`
5. Create `src/components/Sidebar.jsx` — logo, nav items (each with Carbon icon + label), collapse toggle button at bottom, theme toggle button; active page highlighted with teal left border accent
6. Update `App.jsx` to render `<AppShell sidebar={<Sidebar />}>` wrapping the page content; remove old `<AppHeader>` and Carbon `<Content>` wrapper
7. Remove `AppHeader.jsx` (it is replaced by Sidebar)
8. Keep `GlobalFilterBar.jsx` mounted inside the main content area, below the page-level top bar
9. Verify Carbon grid, tiles, and DataTable still render correctly within the new shell

**Relevant Context:**
- `client/src/App.jsx` — current entry point, uses Carbon `<Header>` + `<Content>`
- `client/src/components/AppHeader.jsx` — to be replaced
- `client/src/styles/jbs-theme.scss` — Carbon CSS; Tailwind must not conflict
- Tailwind prefix `tw-` prevents class name collisions (e.g., `tw-flex` not `flex`)
- Carbon v11 uses `cds--` prefix for all its own classes, so there is no overlap

---

### Sub-Task 2 — KPI Tile Redesign: Animated Counter + Trend Indicator

**Status:** [ ] pending

**Intent:**
Replace the static `KPITile` component with an animated version that counts up on mount, shows a simulated trend arrow (↑↓ ↔), and has a colored status ring/accent. Trend values are computed by splitting dataset records into two date windows using existing timestamp fields.

**Expected Outcomes:**
- `KPITile.jsx` upgraded with count-up animation (via `requestAnimationFrame`, no new library)
- Trend indicator shows: green ↑ (improved), red ↓ (worsened), gray → (no change), with a small % delta label
- Status ring: a thin colored arc behind the value area reflecting the variant (critical/warning/success/default)
- A `useTrend(value, historicalValue)` hook computes the direction and percentage delta
- A `computeTrend(rows, valueExtractor, dateField)` utility splits data into last-7-days vs prior-7-days windows
- All 8 pages updated to pass `trendValue` prop to their KPITile instances
- Animation only plays on initial mount; re-renders do not retrigger the count-up

**Todo List:**
1. Create `src/hooks/useTrend.js` — takes `current` and `previous` numbers, returns `{ direction: 'up'|'down'|'neutral', delta: string }` (e.g., "+12%")
2. Create `src/utils/computeTrend.js` — takes `(rows, valueExtractor, dateField)`, splits rows by date, returns `{ current, previous }`
3. Create `src/hooks/useCountUp.js` — animates a number from 0 to `target` over 800ms using `requestAnimationFrame`; returns current display value
4. Rewrite `KPITile.jsx` using Tailwind for layout and the new hooks; add colored left border (Tailwind variant classes), trend arrow icon, delta label
5. Update `OverviewPage.jsx` to compute trend for each KPI (fleet uptime, active terminals, P1 incidents, cash at risk)
6. Update remaining 7 pages similarly (each passes computed `trendValue` or `previousValue` to their KPITiles)

**Relevant Context:**
- Current `KPITile.jsx`: `client/src/components/KPITile.jsx`
- Timestamp fields in datasets: `Timestamp_UTC`, `Created_UTC`, `Last_Deployment_UTC`
- Trend must be "simulated" because all data is static mock data — the split-window approach is the right method
- Variant colors: critical (#da1e28), warning (#f1c21b), success (#24a148), default (--jbs-teal)

---

### Sub-Task 3 — Overview Page: Real Leaflet Map

**Status:** [ ] pending

**Intent:**
Replace the `FleetMapPlaceholder` text-card grid in `OverviewPage.jsx` with a real interactive Leaflet map centered on Jordan. Each ATM/terminal is a colored map marker whose color matches its operational state. Clicking a marker opens the existing `TerminalDetailModal`.

**Expected Outcomes:**
- Leaflet map renders at 450px height inside the Overview page tile
- Each endpoint with Latitude + Longitude has a colored CircleMarker (or custom DivIcon)
- Marker color matches `STATE_COLORS` map (green=In Service, red=Out of Service, etc.)
- Clicking a marker triggers `setSelectedTerminal(endpoint)` to open the existing modal
- Map is centered and auto-fit to show all Jordan endpoints on load
- Leaflet CSS imported correctly (via `import 'leaflet/dist/leaflet.css'` in the component)
- Leaflet default icon issue (broken image URLs in Vite) resolved with the standard icon fix

**Todo List:**
1. Add `import 'leaflet/dist/leaflet.css'` to `OverviewPage.jsx`
2. Apply the standard Vite + Leaflet default icon fix (delete default icon and set icon URL manually using `L.Icon.Default.mergeOptions`)
3. Create `FleetMap.jsx` as a new component in `src/components/` using `react-leaflet`: `<MapContainer>`, `<TileLayer>` (OpenStreetMap), `<CircleMarker>` per endpoint
4. Each `<CircleMarker>` uses `pathOptions={{ color, fillColor }}` from `STATE_COLORS`; has a `<Popup>` showing Terminal ID, Site Location, State
5. On marker click, call `onSelect(endpoint)` prop to trigger the modal
6. Remove `FleetMapPlaceholder` function from `OverviewPage.jsx`; replace usage with `<FleetMap>`
7. Use `useMap()` hook with `fitBounds` to auto-fit all endpoints on load

**Relevant Context:**
- `react-leaflet` and `leaflet` already installed in `client/package.json`
- `OverviewPage.jsx`: `FleetMapPlaceholder` starts at line ~210
- `STATE_COLORS` map defined at the top of `OverviewPage.jsx`
- Endpoints data has `Latitude`, `Longitude`, `Endpoint_ID`, `Site_Location`, `City`, `Endpoint_Type`
- Jordan center approx: `[31.9, 35.9]`

---

### Sub-Task 4 — Chart-to-Table Linking

**Status:** [ ] pending

**Intent:**
On every page that has both a chart and a table, clicking a chart element (bar, donut slice, pie segment) automatically filters the table rows to show only the records matching that group. A "clear chart filter" chip appears above the table when active.

**Expected Outcomes:**
- Each page that has a chart + table has a `chartFilter` state variable
- Clicking a chart element sets `chartFilter` to that group value
- The table's data is filtered by `chartFilter` before pagination
- A dismissible filter chip above the table shows "Filtered by: [group]" with an X to clear
- Chart selection is reflected visually (the selected bar/slice stays full opacity; others dim — via Carbon Charts `selections` options)
- Pages affected: FleetHealthPage, TransactionPage, IncidentsPage, SecurityPage, MarketingPage, RetailPOSPage

**Todo List:**
1. Research Carbon Charts `onClick` / `events` callback API — Carbon Charts fires a `bar-chart-click` or `pie-slice-click` event via the `events` options object; capture the `detail.datum.group` value
2. Add `chartFilter` state and filter chip UI to `FleetHealthPage.jsx` (vendor pie → telemetry table)
3. Add chart linking to `TransactionPage.jsx` (tx type donut → EJ disputes table)
4. Add chart linking to `IncidentsPage.jsx` (assigned group bar → incidents table)
5. Add chart linking to `SecurityPage.jsx` (threat category bar → threat event feed table)
6. Add chart linking to `MarketingPage.jsx` (campaign bar → campaign summary table)
7. Add chart linking to `RetailPOSPage.jsx` (payment method pie → basket table)
8. Create a reusable `ChartFilterChip.jsx` component (small tag with X, shows active filter label)

**Relevant Context:**
- Carbon Charts event API: pass `events: { 'bar-chart-click': handler }` in chart options object; handler receives `CustomEvent` with `detail.datum`
- For donut/pie: event name is `'pie-chart-click'`
- Current `filteredRows` logic in each page — extend it to also filter by `chartFilter`

---

### Sub-Task 5 — Detail Drawer (Row Click → Overlay Panel)

**Status:** [ ] pending

**Intent:**
Replace the expand-row pattern in `IncidentsPage` and add a row-click detail drawer to `FleetHealthPage`, `SecurityPage`, `TransactionPage`, `RetailPOSPage`, and `MarketingPage`. The drawer is a fixed overlay panel that slides in from the right, showing the full record for the clicked row with all fields labeled clearly.

**Expected Outcomes:**
- `DetailDrawer.jsx` component: a fixed-position right overlay panel (400px wide), dark background, slides in with a CSS transition
- The drawer has a close button (X) in the top-right corner and closes on Escape key
- Clicking any table row opens the drawer with that row's full record
- Fields are displayed as label: value pairs, with field names humanized (underscores → spaces, title-cased)
- For Incidents, the drawer shows the full detail that was previously in the expand row (Root Cause, Resolution Method, SLA Target vs Actual)
- The existing `TableExpandRow` pattern in `IncidentsPage.jsx` is removed; replaced by row-click drawer
- A semi-transparent backdrop behind the drawer dims the page

**Todo List:**
1. Create `src/components/DetailDrawer.jsx` — Tailwind-styled fixed panel: `fixed inset-y-0 right-0 w-96 z-50`, slide animation via CSS transform, backdrop via `fixed inset-0 bg-black/40 z-40`
2. Add `useDetailDrawer` hook or simple state: `drawerRecord` (the full row object), `setDrawerRecord`
3. Add `onClick={() => setDrawerRecord(row)}` to `TableRow` in `FleetHealthPage`, `SecurityPage`, `TransactionPage`, `RetailPOSPage`, `MarketingPage`
4. Remove `TableExpandRow` / `TableExpandedRow` / `TableExpandHeader` from `IncidentsPage.jsx`; switch to standard `TableRow` with the same `onClick` drawer pattern
5. The drawer renders all fields from the record as `<dl>` rows: `<dt>` (label) + `<dd>` (value); special rendering for known fields (Priority → colored tag, Ticket_Status → colored tag, Fraud Score → color-coded number)
6. Close on: X button click, backdrop click, Escape key (useEffect with keydown listener)
7. Ensure drawer is accessible: `role="dialog"`, `aria-label`, focus trap on open

**Relevant Context:**
- `IncidentsPage.jsx` currently uses `TableExpandRow`, `TableExpandedRow`, `TableExpandHeader` — these are removed
- Tailwind prefix is `tw-` so drawer classes look like: `tw-fixed tw-inset-y-0 tw-right-0 tw-w-96`
- Carbon's DataTable `TableRow` already supports `onClick` prop

---

### Sub-Task 6 — Alert Notification Drawer

**Status:** [ ] pending

**Intent:**
Replace the static notification bell (which currently just shows a count badge but does nothing on click) with a functional alert drawer. Clicking the bell icon in the sidebar opens a right-side panel listing all active P1 incidents and high fraud score events, each with quick-reference detail.

**Expected Outcomes:**
- Clicking the bell icon in the sidebar opens an alert panel (similar to DetailDrawer but on the left side of the sidebar, full-height)
- Panel shows two sections: "P1 Incidents" and "High Fraud Alerts"
- Each alert item shows: Terminal ID, description, timestamp, severity tag
- Alert count badge on the bell icon updates live from context data
- Panel closes on X click, backdrop click, or Escape key
- If there are zero alerts, the panel shows a green "All clear" state

**Todo List:**
1. Create `src/components/AlertDrawer.jsx` — fixed overlay panel (380px wide, slides from right edge of sidebar), two sections with Carbon `Tag` severity indicators per item
2. Add `alertDrawerOpen` state to `App.jsx` or a new `UIContext`; pass to `Sidebar.jsx` and `AlertDrawer.jsx`
3. Wire the bell icon in `Sidebar.jsx` to toggle `alertDrawerOpen`
4. In `AlertDrawer.jsx`, use `useATMData()` to pull `incidents` and `securityEvents`; compute the same alert lists as `AppHeader` did (`p1Open`, `criticalFraud`)
5. Render incident items: Ticket_ID, Terminal_ID, Category, Priority tag, Created timestamp
6. Render fraud items: Terminal_ID, Threat_Category, Fraud Score (highlighted red), Timestamp
7. All-clear state: a green checkmark icon with "No active alerts" message

**Relevant Context:**
- Current alert count logic in `AppHeader.jsx` (now deleted) — same logic moves into `AlertDrawer.jsx`
- `useATMData()` returns `incidents` and `securityEvents`
- Alert badge count: `p1Open + criticalFraud` where `criticalFraud` = events with `Correlated_Fraud_Score >= 90`

---

### Sub-Task 7 — Filter Bar Upgrade: Date Range Picker

**Status:** [ ] pending

**Intent:**
Upgrade the `GlobalFilterBar` to add a date range picker that activates the existing `dateRange` filter in `DataContext`. Also add an active-filter summary chip showing how many records are filtered out across datasets.

**Expected Outcomes:**
- A date range input (start + end date, using Carbon's `DatePicker` with `datePickerType="range"`) appears in the filter bar
- Selecting a date range sets `filters.dateRange` in context, which `useATMData` already uses to filter timestamp fields
- An "active filters" summary shows: e.g., "3 cities · 2 terminals · 7-day range" as small chips
- Resetting clears all three filter types including date range
- The filter bar is visually tightened: compact height, inline layout, no extra wrapping

**Todo List:**
1. Import Carbon `DatePicker` and `DatePickerInput` in `GlobalFilterBar.jsx`
2. Add a `DatePicker datePickerType="range"` with two `DatePickerInput` children (start/end) to the filter bar
3. On `DatePicker` `onChange`, call `setFilter('dateRange', [startISO, endISO])`
4. Add a small summary section: map each active filter to a chip; show count of active items
5. Update `handleReset` to also clear `DatePicker` value (use a `ref` on the DatePicker to call `.clearInputs()`)
6. Adjust `jbs-theme.scss` or Tailwind classes to keep the filter bar a consistent single row

**Relevant Context:**
- `GlobalFilterBar.jsx`: current filters are `cityFilter`, `terminalFilter`, `dateRange`
- `useATMData.js` already implements date range filtering using `Timestamp_UTC`, `Created_UTC`, `Last_Deployment_UTC`
- Carbon `DatePicker` docs: `datePickerType="range"` renders two inputs, `onChange` fires with array of Date objects

---

### Sub-Task 8 — Polish: Transitions, Typography, and Spacing

**Status:** [ ] pending

**Intent:**
Final polish pass across the entire app. Add CSS transitions for page changes, tighten typography hierarchy, improve spacing consistency, and ensure the dark/light theme toggle looks correct with the new Tailwind layout.

**Expected Outcomes:**
- Page transitions: a subtle fade-in (200ms opacity) when switching tabs
- Sidebar transition: smooth width animation (300ms ease) when collapsing/expanding
- All page `<h1>` headings use a consistent Tailwind class (`tw-text-2xl tw-font-semibold`)
- Section headings inside tiles use `tw-text-sm tw-font-semibold`
- KPI subtitle text styled consistently
- Light theme correctly styles the new Tailwind sidebar and drawer components (CSS variables used for backgrounds)
- No layout overflow issues on any page at 1280px and 1920px viewport widths
- Leaflet map dark-mode tile layer switched to a dark CartoDB tile when theme is `g100`
- Remove all remaining `style={{ ... }}` inline styles where Tailwind classes can replace them (do not add new inline styles)

**Todo List:**
1. Add `transition-opacity duration-200` class to the page content area wrapper for page-change fade
2. Add `transition-all duration-300 ease-in-out` to the sidebar width CSS variable transition
3. Create a `tw-heading-page` utility in `tailwind.config.js` or use `@layer components` in `tailwind.css`
4. Audit all 8 pages: replace any `style={{ fontSize, fontWeight }}` on `<h1>` with Tailwind classes
5. In `OverviewPage.jsx` `FleetMap.jsx`, switch tile layer URL based on `theme` prop: dark → `https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png`, light → standard OpenStreetMap
6. Test light theme on all 8 pages — fix any Tailwind elements that don't update on theme change (use CSS variables instead of hardcoded colors in Tailwind config)
7. Final review: check no console warnings, no layout overflow, no broken imports

**Relevant Context:**
- Theme state lives in `App.jsx` as `theme` state (`'g100'` or `'white'`)
- `theme` prop is currently passed to `AppHeader` — it must now be passed to `AppShell` / `Sidebar` and down to `FleetMap`
- CartoDB dark tile: `https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png` (attribution required)

---

## Implementation Order

```
Sub-Task 1 → Sub-Task 2 → Sub-Task 3 → Sub-Task 4 → Sub-Task 5 → Sub-Task 6 → Sub-Task 7 → Sub-Task 8
Foundation    KPI Tiles    Real Map     Chart Links   Detail Drawer  Alert Drawer  Date Filter   Polish
```

Each sub-task is independently testable. The app must remain runnable (`npm run dev:client` + `npm run dev:server`) after every sub-task.
