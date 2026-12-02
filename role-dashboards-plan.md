# Role Dashboards Plan

## Top-Level Overview

The goal is to add **4 role-based dashboard views** to the ATM fullstack application.
A new **Carbon Tabs switcher** is placed at the very top of the left `Sidebar`, with 5 tabs:

> **Full View** | **CEO** | **CTO/CIO** | **Branch Mgr** | **Ops Mgr**

### Confirmed Behaviour
- **Full View** is the **default tab** — the application launches in Full View, showing the existing sidebar with all 10 operational nav items, exactly as today.
- **Clicking a role tab** (CEO / CTO/CIO / Branch Mgr / Ops Mgr) replaces the main content area with a dedicated, brand-new dashboard page purpose-built for that role's concerns. The 10 nav items remain visible in the sidebar but the active page is the role dashboard.
- **The Global Filter Bar** (city / terminal / date range) remains active and visible on all role dashboards, so data can be scoped to any city or terminal.

The existing 10 nav items and pages are **not removed or altered**. The role dashboards are entirely additive.

---

## Architecture

### New files to create

| File | Purpose |
|---|---|
| `client/src/pages/CEODashboard.jsx` | CEO role dashboard page |
| `client/src/pages/CTODashboard.jsx` | CTO/CIO role dashboard page |
| `client/src/pages/BranchManagerDashboard.jsx` | Branch Manager role dashboard page |
| `client/src/pages/OpsManagerDashboard.jsx` | Operations Manager role dashboard page |

### Files to modify

| File | Change |
|---|---|
| `client/src/components/Sidebar.jsx` | Add Carbon Tabs row at top of sidebar for role switching |
| `client/src/App.jsx` | Register 4 new page components in the `PAGES` map and wire up tab IDs |

### Data sources (no new API endpoints needed)

All 4 dashboards reuse existing data already loaded in `DataContext`:
`telemetry`, `incidents`, `cashInventory`, `transactions`, `securityEvents`, `softwareInventory`, `marketing`, `endpoints`.

---

## Sub-Tasks

---

### Sub-Task 1 — Add Role Tab Switcher to Sidebar

**Status:** [x] done

**Intent:**
Add a Carbon `Tabs` / `TabList` component at the very top of the left sidebar (above the existing nav items) so the user can switch between Full View and each of the 4 role dashboards. The active tab is stored in app-level state and passed down as a prop.

**Expected Outcomes:**
- 5 tabs visible at the top of the sidebar: Full View, CEO, CTO/CIO, Branch Mgr, Ops Mgr.
- Clicking a role tab calls `onTabChange` with the matching page ID.
- The Full View tab restores normal sidebar nav behaviour.
- In collapsed sidebar mode the tabs are still usable (icon-only or compact variant).

**Todo List:**
1. In `App.jsx`, add the 4 new role page IDs (`ceo`, `cto`, `branch`, `ops`) to the `PAGES` map pointing at their (not yet created) components.
2. In `Sidebar.jsx`, import Carbon `Tabs`, `TabList`, `Tab` from `@carbon/react`.
3. Add a 5-item `TabList` as the first element in the sidebar's JSX, above the `<nav>` section.
4. Map the selected tab index to `onTabChange(id)` calls: index 0 → keep current tab (or navigate to `overview`), indices 1–4 → `ceo`, `cto`, `branch`, `ops`.
5. Ensure the Tabs component receives the controlled `activeTab` prop so it stays in sync.
6. Apply compact styling so the tabs fit within the 220px sidebar width; hide labels in collapsed (56px) state.

**Relevant Context:**
- `client/src/components/Sidebar.jsx` — `NAV_ITEMS` array, `onTabChange` prop, collapse state logic.
- `client/src/App.jsx` — `PAGES` map (lines 23–34), `activeTab` state.
- Carbon `Tabs` docs: use `contained` variant for sidebar tabs.

---

### Sub-Task 2 — CEO Dashboard Page

**Status:** [x] done

**Intent:**
Create `CEODashboard.jsx` — a strategic-level, single-page view for the CEO. The page surfaces the highest-impact metrics: fleet health, cash position, transaction performance, incident risk, security posture, and marketing ROI. It is intentionally high-level with minimal drill-down — executives want signal, not raw data.

**Expected Outcomes:**
- Route `ceo` renders `CEODashboard.jsx`.
- Page shows a grid of KPI tiles and 2–3 summary charts.
- No raw data tables — only aggregated numbers and trend indicators.

**Content Design:**

**Row 1 — 4 KPI Tiles**
| Tile | Value | Source |
|---|---|---|
| Fleet Uptime | Avg uptime % across all terminals | `telemetry.Uptime_Percentage` |
| Total Transactions | Count of all transactions | `transactions` length |
| Net Cash Position | Sum of all cassette cash balances (primary currency) | `cashInventory.Current_Balance` |
| P1 Open Incidents | Count of `Priority=P1`, `Status≠Closed` | `incidents` |

**Row 2 — 4 KPI Tiles**
| Tile | Value | Source |
|---|---|---|
| Active Terminals | Count of terminals with Operational_State = "In Service" | `telemetry` |
| Transaction Approval Rate | Approved / Total × 100 | `transactions.Transaction_Status` |
| Fraud Events (High) | Count of `Fraud_Score ≥ 90` | `securityEvents` |
| Marketing ROI | Sum of Lead_Value / Sum of Campaign_Cost (or count campaigns active) | `marketing` |

**Row 3 — 2 Charts (side by side)**
- **Bar Chart:** Fleet uptime % by city (using `@carbon/charts-react` `BarChartSimple`) — same chart as FleetHealthPage but simplified (no filters, no table).
- **Donut/Pie Chart:** Transaction status breakdown (Approved / Declined / Pending) — reuse the donut pattern from OverviewPage.

**Todo List:**
1. Create `client/src/pages/CEODashboard.jsx`.
2. Import `useATMData` hook to access all filtered datasets.
3. Import `KPITile` from `../components/KPITile`.
4. Compute all 8 KPI values using `useMemo` from the data arrays.
5. Render Row 1 and Row 2 as Carbon `Grid` / `Column` layouts with `KPITile` components.
6. Add the Bar Chart (uptime by city) using `@carbon/charts-react`.
7. Add the Donut Chart (transaction status) using `@carbon/charts-react`.
8. Add a page header ("CEO Dashboard — Strategic Overview") styled consistently with other pages.

**Relevant Context:**
- `client/src/components/KPITile.jsx` — props: `title`, `value`, `icon`, `variant`, `trend`.
- `client/src/pages/OverviewPage.jsx` — Donut chart + KPI tile patterns to reuse.
- `client/src/pages/FleetHealthPage.jsx` — Bar chart pattern to reuse.
- `client/src/data/useATMData.js` — provides `telemetry`, `incidents`, `cashInventory`, `transactions`, `securityEvents`, `marketing`.

---

### Sub-Task 3 — CTO/CIO Dashboard Page

**Status:** [x] done

**Intent:**
Create `CTODashboard.jsx` — a technology-focused view for the CTO/CIO. Covers device reliability, software/patch compliance, encryption/security health, and telemetry signal quality. Uses charts and compliance tables.

**Expected Outcomes:**
- Route `cto` renders `CTODashboard.jsx`.
- Page shows technology-layer KPIs, patch compliance chart, XFS error chart, and ATM map thumbnail or summary.

**Content Design:**

**Row 1 — 4 KPI Tiles**
| Tile | Value | Source |
|---|---|---|
| Avg Device Uptime | Mean of `Uptime_Percentage` | `telemetry` |
| Encryption Failures | Count of events with `Threat_Category = "Encryption"` or similar | `securityEvents` |
| Patch Compliance | % of terminals with `Patch_Status = "Compliant"` or latest version | `softwareInventory` |
| XFS Critical Codes | Count of telemetry events with `Severity = "Critical"` | `telemetry` |

**Row 2 — Charts**
- **Bar Chart:** Device uptime % grouped by Hardware_Vendor (from `telemetry`).
- **Pie Chart:** Software patch status distribution (Compliant / Outdated / Unknown) from `softwareInventory`.

**Row 3 — Table (compact)**
- Top 10 worst-performing terminals by uptime (Terminal_ID, City, Uptime %, Last Event Timestamp).

**Todo List:**
1. Create `client/src/pages/CTODashboard.jsx`.
2. Import `useATMData`, `KPITile`, Carbon chart components.
3. Compute KPI values with `useMemo`.
4. Build vendor uptime bar chart data from `telemetry` grouped by `Hardware_Vendor`.
5. Build patch compliance pie data from `softwareInventory` grouped by `Patch_Status`.
6. Build the top-10 worst-uptime table sorted ascending by `Uptime_Percentage`.
7. Render page with Carbon `Grid` layout and consistent header ("CTO/CIO Dashboard — Technology Health").

**Relevant Context:**
- `client/src/pages/FleetHealthPage.jsx` — Vendor pie chart + uptime bar chart patterns to reuse.
- `client/src/pages/ATMMachinesPage.jsx` — Software inventory table patterns.
- `client/src/data/useATMData.js` — `telemetry`, `softwareInventory`, `securityEvents`.

---

### Sub-Task 4 — Branch Manager Dashboard Page

**Status:** [x] done

**Intent:**
Create `BranchManagerDashboard.jsx` — a locally-focused view for the Branch Manager. Prioritises the cash position of their terminals, replenishment alerts, transaction approval at branch level, and local incident tickets. The existing GlobalFilterBar (city/terminal filter) lets them scope to their branch.

**Expected Outcomes:**
- Route `branch` renders `BranchManagerDashboard.jsx`.
- Page shows branch-scoped KPI tiles, cash status per terminal, local approval rate, and open incidents for their terminals.

**Content Design:**

**Row 1 — 4 KPI Tiles**
| Tile | Value | Source |
|---|---|---|
| Terminals Monitored | Count of unique terminals in filtered view | `endpoints` |
| Cash at Risk | Count of cassettes with Capacity < 20% | `cashInventory` |
| Transaction Approval Rate | Filtered approval rate | `transactions` |
| Open Incidents | Count of non-closed incidents in filter scope | `incidents` |

**Row 2 — Charts**
- **Bar Chart:** Cash capacity % per terminal (sorted ascending to highlight at-risk).
- **Bar Chart:** Transaction volume by terminal.

**Row 3 — Table**
- Cassette-level cash detail: Terminal, Cassette_ID, Capacity %, Forecasted_Depletion, Status badge.
- Incident list: Ticket_ID, Terminal, Priority, Status, SLA (compact, top 10 by priority).

**Todo List:**
1. Create `client/src/pages/BranchManagerDashboard.jsx`.
2. Import `useATMData`, `KPITile`, Carbon chart and table components.
3. Compute KPI values with `useMemo`, using filtered data (the Global Filter Bar already filters by city/terminal).
4. Build cash-per-terminal bar chart data from `cashInventory`.
5. Build transaction volume per terminal bar chart data from `transactions`.
6. Render the cassette detail table (use Carbon `DataTable` or simple HTML table styled with Carbon).
7. Render the incident list table (compact top-10 view).
8. Add page header ("Branch Manager Dashboard — Local Operations").

**Relevant Context:**
- `client/src/pages/CashOptimizationPage.jsx` — Cash table + bar chart patterns to reuse.
- `client/src/pages/IncidentsPage.jsx` — Incidents table structure.
- `client/src/data/useATMData.js` — `cashInventory`, `transactions`, `incidents`, `endpoints`.

---

### Sub-Task 5 — Operations Manager Dashboard Page

**Status:** [x] done

**Intent:**
Create `OpsManagerDashboard.jsx` — a day-to-day operational view for the Operations Manager. Covers all active incidents and SLA status, cash-at-risk cassettes, fleet state distribution, security threat feed, and live telemetry events. This is the most data-dense role view.

**Expected Outcomes:**
- Route `ops` renders `OpsManagerDashboard.jsx`.
- Page shows ops KPIs, fleet state donut, incident SLA table, cash-at-risk list, and security threat summary.

**Content Design:**

**Row 1 — 4 KPI Tiles**
| Tile | Value | Source |
|---|---|---|
| Open P1/P2 Incidents | Count of P1 + P2 non-closed | `incidents` |
| SLA Breached | Count where Actual_Resolution > SLA_Target | `incidents` |
| Cassettes at Risk | Count of Capacity < 20% | `cashInventory` |
| Critical Security Events | Count of Severity = "Critical" | `securityEvents` |

**Row 2 — Charts (side by side)**
- **Donut Chart:** Fleet operational state distribution (In Service / Degraded / Low Cash / Out of Service / Offline) — reuse OverviewPage donut.
- **Bar Chart:** Incident count by Priority (P1 / P2 / P3).

**Row 3 — Tables**
- **Incident SLA Table (top 15):** Ticket_ID, Terminal, Priority, Status, SLA Target, Actual Resolution — sorted by Priority then creation time.
- **Cash-at-Risk Table (top 10):** Terminal, Cassette_ID, Capacity %, Forecasted Depletion — only cassettes ≤ 20% capacity.

**Todo List:**
1. Create `client/src/pages/OpsManagerDashboard.jsx`.
2. Import `useATMData`, `KPITile`, Carbon chart and table components.
3. Compute KPI values with `useMemo`.
4. Build fleet state donut data from `telemetry.Operational_State`.
5. Build incident-by-priority bar chart data from `incidents`.
6. Render incident SLA table sorted by priority.
7. Render cash-at-risk table filtered to Capacity ≤ 20%.
8. Add page header ("Operations Manager Dashboard — Day-to-Day Operations").

**Relevant Context:**
- `client/src/pages/OverviewPage.jsx` — Fleet state donut chart to reuse.
- `client/src/pages/IncidentsPage.jsx` — Incident table column structure.
- `client/src/pages/CashOptimizationPage.jsx` — Cash-at-risk filter pattern.
- `client/src/data/useATMData.js` — `incidents`, `cashInventory`, `telemetry`, `securityEvents`.

---

## Implementation Order

```
Sub-Task 1 (Sidebar Tabs)  →  Sub-Tasks 2–5 (Dashboards, any order)
```

Sub-Task 1 must be completed first because it registers the page IDs in `App.jsx`.
Sub-Tasks 2–5 are independent of each other and can be implemented in any order.

---

## Non-Goals

- No authentication or login system.
- No server-side role enforcement.
- No changes to existing 10 nav items or their pages.
- No new API endpoints — all data comes from existing context.
