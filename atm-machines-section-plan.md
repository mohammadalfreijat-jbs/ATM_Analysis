# ATM Machines Section — Implementation Plan

## Top-Level Overview

**Goal:** Add a new "ATM Machines" page to the JBS ATM platform that provides a full visual directory of every ATM terminal. Each ATM is represented as a rich card showing its key identifiers, geographic location (Country + City), operational status, uptime, cash level, and last incident severity. Users can narrow the grid with Country and City filter chips at the top of the page.

**Scope:**
- One new page component: `ATMMachinesPage.jsx`
- One new reusable component: `ATMCard.jsx` (the per-ATM card)
- Sidebar nav entry (new tab: `machines`)
- App.jsx wiring (import + PAGES mapping)
- No backend changes — all required data already exists in the existing API routes (`/api/endpoints`, `/api/telemetry`, `/api/cash-inventory`, `/api/incidents`)

**Approach:**
- Follow the established page pattern: `useATMData()` hook for data, Carbon `Grid`/`Column` layout, existing KPITile/loading/error handling conventions
- Enrich each `endpoints` row (ATM type only) with its latest telemetry, latest cash inventory, and worst open incident — computed with `useMemo` on the client
- Display Country/City filter chips inline at the top of the page (independent of the global filter bar, so users can still use the global bar too)
- Use `@carbon/icons-react` icons throughout the cards for each data field
- Icon for sidebar nav: attempt `Atm` from `@carbon/icons-react`; fall back to `MobilePayment` if `Atm` is not exported by the installed version

---

## Sub-Tasks

---

### Sub-Task 1 — Create `ATMCard.jsx` component

**Status:** `[ ] pending`

**Intent:**
Build a self-contained card component that visually represents a single ATM machine. This card should be reusable, clearly structured, and use Carbon icons to identify each data field at a glance.

**Expected Outcomes:**
- A `client/src/components/ATMCard.jsx` file exists
- The card renders: ATM ID, Endpoint Type badge, Site Location, Country (with globe icon), City (with location pin icon), Operational Status badge (colour-coded), Uptime % (with gauge/chart icon), Cash Level % (with piggy-bank or money icon), and Last Incident Severity badge (colour-coded)
- Card uses the same dark tile style as the rest of the app (`background: #1c1c1c`, `border: 1px solid #2a2a2a`, teal top-border accent)
- Status and severity badges use the same colour convention already in the codebase: green = In Service, yellow = Degraded, red = Out of Service/Critical, grey = Offline

**Relevant Context:**
- Styling reference: `client/src/pages/OverviewPage.jsx` — tile card style (lines 219–228)
- KPITile color conventions: `client/src/components/KPITile.jsx`
- STATE_COLORS map already defined in `OverviewPage.jsx` (lines 7–14) — replicate the same map inside `ATMCard.jsx`
- Carbon Icons to use (all from `@carbon/icons-react`): `Location` (city), `Globe` (country), `Activity` (uptime), `Money` (cash), `Warning` (incident severity), `Identification` (ATM ID), `Terminal` or `IbmCloudDedicatedHost` (machine icon header)

**Todo List:**
1. Create `client/src/components/ATMCard.jsx`
2. Accept props: `endpoint` (ATM row), `telemetry` (latest telemetry row or null), `cashLevel` (avg capacity % or null), `incidentSeverity` (worst open severity string or null)
3. Define STATUS_COLORS map (green/yellow/orange/red/grey matching OverviewPage convention)
4. Render card header: machine icon + ATM ID + Endpoint Type badge
5. Render body fields with icons: Site Location, Country, City, Operational State badge, Uptime %, Cash Level %, Incident Severity badge
6. Apply dark tile styling consistent with the rest of the app
7. Make the card fully self-contained (no side effects, no data fetching)

---

### Sub-Task 2 — Create `ATMMachinesPage.jsx`

**Status:** `[ ] pending`

**Intent:**
Build the page component that hosts the ATM grid. It computes enriched ATM data, provides local Country/City filter chips, and renders the ATM cards in a responsive Carbon Grid.

**Expected Outcomes:**
- A `client/src/pages/ATMMachinesPage.jsx` file exists
- Page shows a summary KPI row at the top: Total ATMs, In-Service count, Out-of-Service count, Fleet Uptime %
- Below the KPI row: Country filter chips and City filter chips (derived from the endpoint data, only showing countries/cities present in the current filtered set)
- Main content: a responsive grid of `ATMCard` components (3 columns on large, 2 on medium, 1 on small screens using Carbon `Grid`/`Column`)
- Empty state: if no ATMs match filters, show a friendly "No ATMs match your filters" message
- Loading and error states handled the same way as other pages (Carbon `Loading` / `InlineNotification`)

**Relevant Context:**
- Pattern to follow: `client/src/pages/OverviewPage.jsx` for data hooks, useMemo, loading/error handling, Grid layout
- KPITile component: `client/src/components/KPITile.jsx`
- Filter chip pattern: look at `client/src/components/ChartFilterChip.jsx` for chip UI; use the same style for Country/City chips
- `useATMData()` hook returns `filteredEndpoints` (ATM-only, with city/terminal global filters applied), `telemetry`, `cashInventory`, `incidents`
- Enrichment logic: for each ATM in `filteredEndpoints`, build a lookup of latest telemetry (by Terminal_ID), average cash Capacity_Pct (by Terminal_ID), and worst open incident severity (by Terminal_ID) using `useMemo`

**Todo List:**
1. Create `client/src/pages/ATMMachinesPage.jsx`
2. Import `useATMData`, Carbon Grid/Column/Loading/InlineNotification, KPITile, ATMCard, ChartFilterChip
3. Compute `latestTelemetryMap` (Terminal_ID → most recent telemetry row) with `useMemo` — same pattern as OverviewPage
4. Compute `cashLevelMap` (Terminal_ID → avg Capacity_Pct across cassettes) with `useMemo`
5. Compute `incidentSeverityMap` (Terminal_ID → worst open incident severity) with `useMemo`
6. Derive `availableCountries` and `availableCities` arrays from `filteredEndpoints` with `useMemo`
7. Manage local state: `selectedCountries` (array), `selectedCities` (array)
8. Apply local country/city filter on top of `filteredEndpoints` to get `displayedATMs`
9. Render KPI summary row (4 tiles: Total, In-Service, Out-of-Service, Fleet Uptime)
10. Render Country filter chip row; render City filter chip row (chips toggle selection on click)
11. Render `displayedATMs.map(ep => <ATMCard .../>)` inside Carbon Grid (lg=4 per card → 4 columns; adjust to lg=5 for 3-per-row feel as needed)
12. Render empty state if `displayedATMs.length === 0`
13. Wrap with `<div className="jbs-page-content">` to match other pages

---

### Sub-Task 3 — Wire up navigation in `Sidebar.jsx` and `App.jsx`

**Status:** `[ ] pending`

**Intent:**
Register the new page in the app's tab routing system and add it to the sidebar navigation with an appropriate icon.

**Expected Outcomes:**
- Sidebar shows a new "ATM Machines" nav item with a recognisable ATM icon
- Clicking it navigates to `ATMMachinesPage`
- The active highlight (teal accent bar) works correctly for the new tab

**Relevant Context:**
- Sidebar nav items array: `client/src/components/Sidebar.jsx` lines 21–31 (`NAV_ITEMS`)
- Icon imports at top of `Sidebar.jsx` (lines 2–14)
- App PAGES mapping: `client/src/App.jsx` lines 22–32
- App page imports: `client/src/App.jsx` lines 10–18
- Preferred icon: `Atm` from `@carbon/icons-react`; if not available in this version (v11.92), use `MobilePayment` as fallback — verify by attempting the import

**Todo List:**
1. In `client/src/App.jsx`: add `import ATMMachinesPage from './pages/ATMMachinesPage'`
2. In `client/src/App.jsx`: add `machines: ATMMachinesPage` to the `PAGES` object
3. In `client/src/components/Sidebar.jsx`: add the icon import (`Atm` or `MobilePayment`) to the existing import block
4. In `client/src/components/Sidebar.jsx`: add `{ id: 'machines', label: 'ATM Machines', Icon: Atm }` (or MobilePayment) to `NAV_ITEMS` — insert it after the `map` entry so it appears logically grouped

---

## Implementation Notes

- **No backend changes needed.** The `/api/endpoints`, `/api/telemetry`, `/api/cash-inventory`, and `/api/incidents` routes already return all required data, and `useATMData()` already loads them into context.
- **Icon verification:** Before writing `Sidebar.jsx`, confirm that `Atm` is a named export from `@carbon/icons-react` v11.92. If not, use `MobilePayment` which is confirmed available in Carbon Icons v11.
- **Colour convention:** Reuse the same `STATE_COLORS` map and badge convention already present in `OverviewPage.jsx` for consistency — do not introduce new colour values.
- **Filter chips:** The local Country/City chips on this page are **additive** filters on top of the global filter bar. They should not interfere with or replace the global `cityFilter`/`terminalFilter` context state.
- **Responsiveness:** Use Carbon `sm={4} md={4} lg={4}` per card for a 4-column large layout. If cards feel cramped, switch to `lg={5}` (3-across on 16-column grid).
