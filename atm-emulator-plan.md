# ATM Emulator — Implementation Plan

## Top-Level Overview

Add an **ATM Emulator** modal to the application, surfaced via a new button in the `TopBar` placed next to the existing "Data Manager" button.

The emulator lets a user pick any ATM from the live fleet (all ATMs, unaffected by global city/terminal filters), then perform simulated operations against it — cash withdrawals, cash fills, crash simulation, and ATM repair — all of which are persisted directly to the existing SQLite database using the same normalized schema already in place (`transactions`, `cash_inventory`, `telemetry`, `incidents`). Changes are immediately reflected across all dashboards via the existing `DataContext` refresh mechanism.

**Scope:**
- New backend API endpoints dedicated to emulator actions (atomic, purpose-built — not generic CRUD)
- New `ATMEmulator` modal component rendered in `App.jsx` alongside `DataManager`
- A second button in `TopBar` wired to open the emulator modal
- No new database tables, no schema changes, no changes to existing pages

**Non-goals:**
- No PIN/card authentication simulation
- No receipt printing
- No network/comms simulation
- No changes to existing dashboard pages or Data Manager

---

## Sub-Tasks

---

### Sub-Task 1 — Backend: Emulator API Endpoints

**Status:** `[x] done`

**Intent:**
Add four dedicated, atomic API routes to `server/index.js` that perform the specific database operations required by each emulator action. Each route uses SQLite transactions where multiple tables are written atomically.

**Expected Outcomes:**
- `POST /api/emulator/withdraw` — deducts cash from `cash_inventory`, inserts a row in `transactions`
- `POST /api/emulator/crash` — sets `telemetry.Operational_State` to `"Out of Service"` for the ATM, inserts a P1 incident in `incidents`
- `POST /api/emulator/fix` — sets `telemetry.Operational_State` back to `"In Service"` and resolves the linked open P1 incident
- `POST /api/emulator/fill` — top-ups the matching `cash_inventory` row (ATM + currency); updates `Cash_Value` and `Note_Count`
- All routes return `{ ok: true, ...updated data }` or `{ ok: false, error: "..." }` on failure
- Out-of-service guard: `/withdraw` rejects with `{ ok: false, error: "ATM is out of service" }` if telemetry state is not `"In Service"`
- Insufficient funds guard: `/withdraw` rejects if `Cash_Value` for the requested currency is less than the requested amount

**Todo List:**
1. In `server/index.js`, add a helper `getLatestTelemetry(terminalId)` that queries the most recent telemetry row for an ATM
2. Add `POST /api/emulator/withdraw` — body: `{ terminalId, amount, currency, maskedPan }`. Check OOS guard, check funds, deduct from `cash_inventory`, insert `transactions` row (type `Withdrawal`, status `Approved`). Return updated `cash_inventory` rows for the ATM.
3. Add `POST /api/emulator/crash` — body: `{ terminalId, reason }`. Update the latest telemetry row's `Operational_State` to `"Out of Service"`. Insert a new row in `incidents` with `Priority = "P1 - Critical"`, `Ticket_Status = "Open"`, `Category = "Hardware"`, `Root_Cause = reason`. Return updated telemetry + incidents for the ATM.
4. Add `POST /api/emulator/fix` — body: `{ terminalId }`. Update latest telemetry row's `Operational_State` to `"In Service"`. Find the most recent open P1 incident for this ATM and set `Ticket_Status = "Resolved"`, `Actual_Resolution_Mins` = minutes elapsed since `Created_UTC`. Return updated telemetry + incidents.
5. Add `POST /api/emulator/fill` — body: `{ terminalId, currency, addAmount, denomination }`. Find the `cash_inventory` row matching `Terminal_ID` + `Currency`. If found, `UPDATE` by adding `addAmount` to `Cash_Value` and recalculate `Note_Count = Cash_Value / denomination`. Recalculate `Capacity_Pct`. Return updated `cash_inventory` rows for the ATM.

**Relevant Context:**
- `server/index.js` — all existing routes are in this file; add after the existing write routes (around line 178)
- `server/db.js` — `db` is a `better-sqlite3` synchronous instance; use `db.prepare(...).run(...)` for writes and `db.prepare(...).get(...)` for single-row reads
- `telemetry` table: `Operational_State` column, `Terminal_ID` FK, `_id` auto-increment primary key
- `cash_inventory` table: `Terminal_ID`, `Currency`, `Cash_Value`, `Note_Count`, `Capacity_Pct`, `Denomination`
- `incidents` table: `Ticket_ID`, `Terminal_ID`, `Created_UTC`, `Category`, `Priority`, `Ticket_Status`, `Root_Cause`, `Actual_Resolution_Mins`, `Source_Event_ID`
- `transactions` table: `Transaction_ID`, `Terminal_ID`, `Timestamp_UTC`, `Transaction_Type`, `Amount`, `Currency`, `Status`, `Masked_PAN`, `Module_Source`, `Channel`
- Use `crypto.randomUUID()` (Node 19+ built-in, available in this Node environment) to generate new IDs like `TXN-EMU-xxx`, `TKT-EMU-xxx`

---

### Sub-Task 2 — Frontend: DataContext Emulator Hooks

**Status:** `[x] done`

**Intent:**
Expose four emulator action functions from `DataContext` that call the new backend routes and refresh the relevant slices of global state afterward, so all dashboards automatically reflect the changes.

**Expected Outcomes:**
- `DataContext` exports `emulatorWithdraw`, `emulatorCrash`, `emulatorFix`, `emulatorFill` functions
- Each function calls the appropriate `/api/emulator/*` endpoint via `fetch`
- On success, the relevant state slices (`transactions`, `cashInventory`, `telemetry`, `incidents`) are refreshed by re-fetching from the server
- On error, the function throws (or returns `{ ok: false, error }`) so the caller can display the error

**Todo List:**
1. In `client/src/data/DataContext.jsx`, import or add a helper `fetchJson(url, opts)` for `POST` requests (can reuse an existing `apiFetch` pattern if one exists)
2. Add `emulatorWithdraw(terminalId, amount, currency, maskedPan)` — calls `POST /api/emulator/withdraw`, on success refreshes `cashInventory` and `transactions` state slices
3. Add `emulatorCrash(terminalId, reason)` — calls `POST /api/emulator/crash`, on success refreshes `telemetry` and `incidents` state slices
4. Add `emulatorFix(terminalId)` — calls `POST /api/emulator/fix`, on success refreshes `telemetry` and `incidents` state slices
5. Add `emulatorFill(terminalId, currency, addAmount, denomination)` — calls `POST /api/emulator/fill`, on success refreshes `cashInventory` state slice
6. Expose all four functions on the context value object

**Relevant Context:**
- `client/src/data/DataContext.jsx` — `useDataContext()` hook, `API_ROUTES` map, existing `appendRows` / `updateRow` mutation pattern
- Existing `fetch` calls in `DataContext` use `API_ROUTES[key]` and plain `fetch`; follow the same pattern
- State setter functions: `setTransactions`, `setCashInventory`, `setTelemetry`, `setIncidents` — already exist in the context

---

### Sub-Task 3 — Frontend: ATMEmulator Modal Component

**Status:** `[x] done`

**Intent:**
Build the `ATMEmulator.jsx` component — a modal overlay (consistent with DataManager's visual style) that provides the full emulator UI: ATM selector, status display, transaction panel, and action buttons.

**Expected Outcomes:**
- Modal appears over the app when open, dismissible via close button or Escape key
- Left panel: ATM list / selector (shows all ATMs with their current status badge)
- Right panel: Selected ATM detail — name, location, operational state badge, cash balances per currency
- **Withdraw section** (enabled only when ATM is "In Service"): currency selector, amount input, masked PAN input, "Withdraw" button
- **Fill Cash section**: currency selector (from existing cassettes or new), amount input, denomination input, "Fill ATM" button
- **Crash ATM button** (enabled only when ATM is "In Service"): opens a Carbon `Modal` dialog with a reason dropdown (Hardware Failure, Software Error, Network Loss, Power Outage) and a Confirm button; sets ATM to Out of Service
- **Fix ATM button** (enabled only when ATM is "Out of Service"): one-click with confirmation; restores to In Service
- Inline success / error notifications per action (Carbon `InlineNotification`)
- Loading spinner on action buttons while API call is in flight
- Transaction log panel (bottom of right panel): last 5 transactions for the selected ATM from `DataContext.transactions`

**Todo List:**
1. Create `client/src/components/ATMEmulator.jsx`
2. Use `useDataContext()` to get `endpoints`, `telemetry`, `cashInventory`, `transactions`, and the four emulator action functions
3. Build ATM list: filter `endpoints` to `Endpoint_Type === "ATM"`, enrich each with its latest telemetry status from a `useMemo` lookup map
4. Build the status badge helper (reuse the same color scheme as `ATMCard.jsx`: green = In Service, red = Out of Service, grey = Offline)
5. Build the Withdraw form: controlled inputs for currency (derived from the selected ATM's `cashInventory` rows) and amount. Masked PAN is auto-generated by the emulator (e.g. `****` + random 4-digit suffix). On submit call `emulatorWithdraw`; show success/error notification
6. Build the Fill Cash form: currency dropdown (existing cassette currencies + "Add New Currency" option), amount, denomination. On submit call `emulatorFill`
7. Build Crash ATM action: button opens a Carbon `Modal` dialog containing a reason `Select` dropdown (Hardware Failure, Software Error, Network Loss, Power Outage) and a Confirm button. On confirm call `emulatorCrash` and close the modal; button disabled when ATM not "In Service"
8. Build Fix ATM action: button + confirm. On confirm call `emulatorFix`; button disabled when ATM not "Out of Service"
9. Build the recent transactions panel: filter `transactions` by selected ATM's `Terminal_ID`, show last 5 sorted by `Timestamp_UTC` descending, display `Transaction_Type`, `Amount`, `Currency`, `Status`, `Timestamp_UTC`
10. Style the modal to match DataManager: dark overlay, `#262626` modal background, teal accent border on header, Carbon-style close button

**Relevant Context:**
- `client/src/components/DataManager.jsx` — reference for modal layout, overlay, header structure, and notification pattern
- `client/src/components/ATMCard.jsx` — reference for status badge colors and ATM card structure
- `client/src/data/DataContext.jsx` — `useDataContext()` hook
- ATM list must use all `endpoints` rows where `Endpoint_Type === "ATM"` — **not** filtered by global filters (use raw `endpoints` from context, not `filteredEndpoints` from `useATMData`)
- Status colors from `jbs-theme.scss`: In Service `#24a148`, Out of Service `#da1e28`, Offline `#6f6f6f`
- Use Carbon `@carbon/react` components: `Button`, `Select`, `SelectItem`, `TextInput`, `InlineNotification`, `Loading`, `Tag`

---

### Sub-Task 4 — Frontend: Wire ATMEmulator into App.jsx and TopBar

**Status:** `[x] done`

**Intent:**
Add the ATM Emulator button to `TopBar` next to the Data Manager button, and wire the modal open/close state in `App.jsx`.

**Expected Outcomes:**
- `TopBar` renders a second button "ATM Emulator" with a `Terminal` or `Devices` Carbon icon, styled identically to the Data Manager button (teal border, transparent bg)
- Clicking the button opens the `ATMEmulator` modal
- `App.jsx` manages `emulatorOpen` state, renders `<ATMEmulator>` in `DashboardShell`, passes `onEmulatorOpen` to `TopBar`

**Todo List:**
1. In `client/src/components/TopBar.jsx`: add `onEmulatorOpen` to the props, import the `Terminal` icon (or `Devices`) from `@carbon/icons-react`, render a second button with identical styling to the Data Manager button, placed to the left of it
2. In `client/src/App.jsx`: add `emulatorOpen` / `setEmulatorOpen` state, import `ATMEmulator`, render `<ATMEmulator open={emulatorOpen} onClose={() => setEmulatorOpen(false)} />` inside `DashboardShell`, pass `onEmulatorOpen={() => setEmulatorOpen(true)}` to `TopBar`

**Relevant Context:**
- `client/src/components/TopBar.jsx` lines 71–97 — existing Data Manager button to replicate styling
- `client/src/App.jsx` lines 48–89 — `DashboardShell` function where `DataManager` and `AlertDrawer` are rendered
- `client/src/App.jsx` line 76 — `<TopBar activeTab={activeTab} onDataManagerOpen={...} />` — add `onEmulatorOpen` prop here

---

## Implementation Notes

### Data Flow Diagram (described)

When a Withdraw action is performed:
1. User fills form in `ATMEmulator` modal → clicks "Withdraw" (no PAN input — PAN is auto-generated as `****` + random 4 digits)
2. `emulatorWithdraw()` from `DataContext` is called
3. Frontend POSTs to `POST /api/emulator/withdraw`
4. Backend atomically: checks OOS guard → checks funds → deducts `cash_inventory` → inserts `transactions` row
5. Backend returns updated data
6. `DataContext` refreshes `cashInventory` and `transactions` from the server
7. All dashboards (Cash Optimization, Transaction Performance) reflect the new data live

When a Crash is triggered:
1. User clicks "Crash ATM" button
2. Carbon `Modal` dialog opens with a reason `Select` dropdown
3. User picks a reason and clicks "Confirm Crash"
4. `emulatorCrash()` is called → backend updates telemetry + creates P1 incident
5. `DataContext` refreshes `telemetry` and `incidents`
6. ATM card in the list updates to red "Out of Service" badge; Incidents dashboard gains a new P1 ticket

### Guard Logic Summary

| Action | Guard Condition | Error Response |
|--------|----------------|----------------|
| Withdraw | ATM Operational_State != "In Service" | "ATM is not in service" |
| Withdraw | Cash_Value for currency < amount | "Insufficient cash in ATM" |
| Crash | ATM already "Out of Service" | "ATM is already out of service" |
| Fix | ATM already "In Service" | "ATM is already in service" |

### ID Generation Convention

All emulator-generated rows use a prefixed UUID pattern to distinguish them from imported data:
- Transactions: `TXN-EMU-{uuid-short}`
- Incidents: `TKT-EMU-{uuid-short}`
- Snapshot IDs: `CASH-EMU-{uuid-short}`

### Currency Handling

The emulator supports multi-currency ATMs by reading the ATM's existing `cash_inventory` rows. Each cassette row has a `Currency` field. The withdraw form populates its currency dropdown from the available cassette currencies for the selected ATM. The fill form does the same, with an option to add a new currency cassette (insert a new `cash_inventory` row for a new currency rather than updating an existing one).

### Confirmed Design Decisions

| Question | Decision |
|----------|----------|
| ATM list scope | Show **all ATMs** in the fleet — ignore global city/terminal filters |
| Crash confirmation UI | Carbon `Modal` dialog with a reason `Select` dropdown + Confirm button |
| Masked PAN in withdrawals | **Auto-generated** by the emulator (`****` + random 4-digit suffix) — no user input needed |
