# ATM Map Tab — Implementation Plan

## Overview

Add a new dedicated **"ATM Map"** tab to the sidebar that renders a full-page interactive map of all ATM locations using the existing `FleetMap` component, which already uses OpenStreetMap via Leaflet/react-leaflet.

All the hard work is already done — `FleetMap.jsx` exists, Leaflet is installed, the endpoint data has `Latitude`/`Longitude`, and map styles are already in `jbs-theme.scss`. This is purely a wiring task.

---

## Sub-Tasks

---

### Sub-Task 1 — Create the ATMMapPage component

**Intent:** Build a new page component that wraps `FleetMap` with appropriate KPI tiles and a detail drawer, following the same pattern as other pages.

**Expected Outcomes:**
- `client/src/pages/ATMMapPage.jsx` exists and renders correctly
- Shows a full-width map with all ATM markers coloured by `Operational_State`
- Shows summary KPI tiles above the map (total ATMs, active, offline)
- Clicking a marker opens a `DetailDrawer` with that ATM's full endpoint + latest telemetry info

**Todo List:**
1. Create `client/src/pages/ATMMapPage.jsx`
2. Import `FleetMap`, `KPITile`, `DetailDrawer`, `useATMData`, `Grid`, `Column`, `Tile` from their existing locations
3. Derive KPIs from `filteredEndpoints` (total, active = `Operational_State === 'Active'`, offline = `Operational_State === 'Offline'`)
4. Build `latestTelemetry` map from the `telemetry` dataset (keyed by `Terminal_ID`, keeping the most recent row per terminal) — this is what `FleetMap` expects for its `latestTelemetry` prop
5. Render KPI tiles row, then `FleetMap` in a full-width tile with `height: '70vh'`
6. Wire `onSelect` to open `DetailDrawer` with the selected endpoint record

**Relevant Context:**
- `FleetMap` props: `{ endpoints, latestTelemetry, onSelect, theme }`
- `endpoints` should be `filteredEndpoints` from `useATMData`
- `latestTelemetry` is `{ [Terminal_ID]: rowObject }` — the most recent telemetry row per terminal
- `Operational_State` values: `'Active'`, `'Offline'`, `'Maintenance'` (see `FleetMap` STATE_COLORS)
- Pattern to follow: `FleetHealthPage.jsx` (KPIs + chart tile + data table) but replace chart/table with map
- `DetailDrawer` accepts `{ record, title, onClose }` props
- The `.jbs-fleet-map` CSS class is already defined in `jbs-theme.scss` for sizing — `FleetMap` applies it internally

**Status:** [x] done

---

### Sub-Task 2 — Register the tab in App.jsx and Sidebar.jsx

**Intent:** Wire the new page into the app's navigation so it appears as a sidebar item and renders when selected.

**Expected Outcomes:**
- A "ATM Map" entry appears in the sidebar with an appropriate icon
- Clicking it renders `ATMMapPage`
- No other tabs are affected

**Todo List:**
1. In `client/src/App.jsx`: import `ATMMapPage` and add `map: ATMMapPage` to the `PAGES` object
2. In `client/src/components/Sidebar.jsx`: add `{ id: 'map', label: 'ATM Map', Icon: Map }` to `NAV_ITEMS` — `Map` is available from `@carbon/icons-react`

**Relevant Context:**
- `PAGES` object in `App.jsx` maps tab id string → page component
- `NAV_ITEMS` array in `Sidebar.jsx` drives the sidebar links — each item is `{ id, label, Icon }`
- Icon import: `import { Map } from '@carbon/icons-react'` (the `Map` icon exists in the installed version)
- The active tab is tracked via `activeTab` state in `App.jsx`; `Sidebar` receives `activeTab` and `onTabChange` props

**Status:** [x] done

---

## Notes

- The map tile layer switches automatically between dark (CartoDB Dark Matter) and light (OpenStreetMap) based on the `theme` prop — no extra work needed
- `FleetMap` already handles missing coordinates gracefully (skips markers where `Latitude`/`Longitude` are absent)
- Sub-Task 1 must be completed before Sub-Task 2 (page must exist before it can be registered)
