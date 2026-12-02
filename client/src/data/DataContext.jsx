import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { loadDataset } from './loadDataset';
import { loadStaticDataset, isStaticMode } from './loadStaticDataset';

// In static (GitHub Pages) mode there is no Express server — use pre-exported JSON.
const STATIC_MODE = isStaticMode();
const load = STATIC_MODE ? loadStaticDataset : loadDataset;

const DataContext = createContext(null);

// Core dataset routes — these must all succeed for the app to work
export const API_ROUTES = {
  endpoints:          '/api/endpoints',
  transactions:       '/api/transactions',
  electronicJournals: '/api/electronic-journals',
  telemetry:          '/api/telemetry',
  incidents:          '/api/incidents',
  cashInventory:      '/api/cash-inventory',
  securityEvents:     '/api/security-events',
  softwareInventory:  '/api/software-inventory',
  retailBaskets:      '/api/retail-baskets',
};

// Branches are config data fetched separately so a missing route never
// blocks the main data load.
const BRANCHES_ROUTE = '/api/branches';

async function loadBranchesSafe() {
  try {
    if (STATIC_MODE) {
      return await loadStaticDataset(BRANCHES_ROUTE);
    }
    const res = await fetch(BRANCHES_ROUTE);
    if (!res.ok) return [];
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) return [];
    const json = await res.json();
    return Array.isArray(json.data) ? json.data : [];
  } catch {
    return [];
  }
}

export function DataProvider({ children }) {
  const [data, setData] = useState({
    branches: [],
    endpoints: [],
    transactions: [],
    electronicJournals: [],
    telemetry: [],
    incidents: [],
    cashInventory: [],
    securityEvents: [],
    softwareInventory: [],
    retailBaskets: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Global filter state
  const [filters, setFiltersState] = useState({
    cityFilter: [],
    terminalFilter: [],
    dateRange: [null, null],
  });

  const setFilter = (key, value) => {
    setFiltersState((prev) => ({ ...prev, [key]: value }));
  };

  useEffect(() => {
    async function loadAll() {
      try {
        // Load core datasets and branches in parallel; branches failure is non-fatal
        const [coreEntries, branches] = await Promise.all([
          Promise.all(
            Object.entries(API_ROUTES).map(async ([key, route]) => {
              const rows = await load(route);
              return [key, rows];
            })
          ),
          loadBranchesSafe(),
        ]);
        setData({ ...Object.fromEntries(coreEntries), branches });
      } catch (err) {
        setError(err.message);
        console.error('API load error:', err);
      } finally {
        setLoading(false);
      }
    }
    loadAll();
  }, []);

  // ── Mutation API ────────────────────────────────────────────────────────────
  // Each mutation calls the server to persist the change, then syncs local
  // state from the server's authoritative response.
  // In static (GitHub Pages) mode all write operations are no-ops.

  /** Append rows to an existing dataset (also handles single-row add). */
  const appendRows = useCallback(async (datasetKey, newRows) => {
    if (STATIC_MODE) throw new Error('Data editing is not available in the read-only demo.');
    const route = API_ROUTES[datasetKey];
    // Send rows one at a time; use the final response to sync state
    let latestData;
    for (const row of newRows) {
      const res = await fetch(`${route}/rows`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(row),
      });
      const json = await res.json();
      if (!json.ok) throw new Error(json.error);
      latestData = json.data;
    }
    if (latestData) {
      setData((prev) => ({ ...prev, [datasetKey]: latestData }));
    }
  }, []);

  /** Replace the entire dataset. */
  const replaceDataset = useCallback(async (datasetKey, newRows) => {
    if (STATIC_MODE) throw new Error('Data editing is not available in the read-only demo.');
    const route = API_ROUTES[datasetKey];
    const res = await fetch(route, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newRows),
    });
    const json = await res.json();
    if (!json.ok) throw new Error(json.error);
    setData((prev) => ({ ...prev, [datasetKey]: json.data }));
  }, []);

  /** Update a single row identified by its index. */
  const updateRow = useCallback(async (datasetKey, rowIndex, updatedRow) => {
    if (STATIC_MODE) throw new Error('Data editing is not available in the read-only demo.');
    const route = API_ROUTES[datasetKey];
    const res = await fetch(`${route}/rows/${rowIndex}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updatedRow),
    });
    const json = await res.json();
    if (!json.ok) throw new Error(json.error);
    setData((prev) => ({ ...prev, [datasetKey]: json.data }));
  }, []);

  /** Delete a single row by index. */
  const deleteRow = useCallback(async (datasetKey, rowIndex) => {
    if (STATIC_MODE) throw new Error('Data editing is not available in the read-only demo.');
    const route = API_ROUTES[datasetKey];
    const res = await fetch(`${route}/rows/${rowIndex}`, { method: 'DELETE' });
    const json = await res.json();
    if (!json.ok) throw new Error(json.error);
    setData((prev) => ({ ...prev, [datasetKey]: json.data }));
  }, []);

  /** Add a new row to a dataset. */
  const addRow = useCallback(async (datasetKey, newRow) => {
    if (STATIC_MODE) throw new Error('Data editing is not available in the read-only demo.');
    const route = API_ROUTES[datasetKey];
    const res = await fetch(`${route}/rows`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newRow),
    });
    const json = await res.json();
    if (!json.ok) throw new Error(json.error);
    setData((prev) => ({ ...prev, [datasetKey]: json.data }));
  }, []);

  // ── Emulator Actions ─────────────────────────────────────────────────────────
  // Each function POSTs to a dedicated emulator endpoint, then re-fetches the
  // affected state slices so all dashboards reflect the change immediately.

  /** Simulate a cash withdrawal from an ATM. */
  const emulatorWithdraw = useCallback(async (terminalId, amount, currency) => {
    if (STATIC_MODE) throw new Error('ATM Emulator is not available in the read-only demo.');
    const res = await fetch('/api/emulator/withdraw', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ terminalId, amount, currency }),
    });
    const json = await res.json();
    if (!json.ok) throw new Error(json.error);
    const [cashInventoryRows, transactionRows] = await Promise.all([
      loadDataset(API_ROUTES.cashInventory),
      loadDataset(API_ROUTES.transactions),
    ]);
    setData((prev) => ({
      ...prev,
      cashInventory: cashInventoryRows,
      transactions: transactionRows,
    }));
  }, []);

  /** Simulate an ATM crash / fault. */
  const emulatorCrash = useCallback(async (terminalId, reason) => {
    if (STATIC_MODE) throw new Error('ATM Emulator is not available in the read-only demo.');
    const res = await fetch('/api/emulator/crash', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ terminalId, reason }),
    });
    const json = await res.json();
    if (!json.ok) throw new Error(json.error);
    const [telemetryRows, incidentRows] = await Promise.all([
      loadDataset(API_ROUTES.telemetry),
      loadDataset(API_ROUTES.incidents),
    ]);
    setData((prev) => ({
      ...prev,
      telemetry: telemetryRows,
      incidents: incidentRows,
    }));
  }, []);

  /** Restore an ATM to service after a crash. */
  const emulatorFix = useCallback(async (terminalId) => {
    if (STATIC_MODE) throw new Error('ATM Emulator is not available in the read-only demo.');
    const res = await fetch('/api/emulator/fix', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ terminalId }),
    });
    const json = await res.json();
    if (!json.ok) throw new Error(json.error);
    const [telemetryRows, incidentRows] = await Promise.all([
      loadDataset(API_ROUTES.telemetry),
      loadDataset(API_ROUTES.incidents),
    ]);
    setData((prev) => ({
      ...prev,
      telemetry: telemetryRows,
      incidents: incidentRows,
    }));
  }, []);

  /** Fill an ATM cash cassette. */
  const emulatorFill = useCallback(async (terminalId, currency, addAmount, denomination) => {
    if (STATIC_MODE) throw new Error('ATM Emulator is not available in the read-only demo.');
    const res = await fetch('/api/emulator/fill', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ terminalId, currency, addAmount, denomination }),
    });
    const json = await res.json();
    if (!json.ok) throw new Error(json.error);
    const cashInventoryRows = await loadDataset(API_ROUTES.cashInventory);
    setData((prev) => ({ ...prev, cashInventory: cashInventoryRows }));
  }, []);

  const value = {
    ...data,
    loading,
    error,
    filters,
    setFilter,
    isStaticMode: STATIC_MODE,
    // mutation API
    appendRows,
    replaceDataset,
    updateRow,
    deleteRow,
    addRow,
    // emulator actions
    emulatorWithdraw,
    emulatorCrash,
    emulatorFix,
    emulatorFill,
  };

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useDataContext() {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useDataContext must be used inside <DataProvider>');
  return ctx;
}
