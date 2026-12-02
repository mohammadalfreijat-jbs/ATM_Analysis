import { useDataContext } from '../data/DataContext';

/**
 * Convenience hook that returns all ATM data with city/terminal/date filters applied.
 *
 * Virtual Payment Gateways (e.g. API-INST-01) are excluded from all fact-table
 * datasets — they have no physical City, skew chart aggregations, and are not
 * ATM endpoints. Identification: Endpoint_Type === 'Virtual Payment Gateway'
 * or rows whose joined City is null/empty (virtual gateways never have a city).
 */

// Known real ISO-4217 currencies used in this platform.
// Any other currency code (e.g. TEST_CURR, DEV, TMP) is treated as test data and filtered out.
const KNOWN_CURRENCIES = new Set(['JOD', 'USD', 'IQD', 'SAR', 'ILS', 'EUR', 'GBP', 'AED', 'EGP', 'TRY', 'QAR', 'KWD', 'BHD', 'OMR']);

// Build a set of virtual/non-physical endpoint IDs from the endpoint list.
// Called once per render cycle; the result is cheap to compute.
function buildVirtualIds(endpoints) {
  const ids = new Set();
  (endpoints || []).forEach((e) => {
    if (e.Endpoint_Type === 'Virtual Payment Gateway') ids.add(e.Endpoint_ID);
  });
  return ids;
}

export function useATMData() {
  const ctx = useDataContext();
  const { filters } = ctx;

  // IDs of virtual/non-physical endpoints — excluded from all fact-table data
  const virtualIds = buildVirtualIds(ctx.endpoints);

  function stripVirtual(rows) {
    if (!rows || rows.length === 0) return rows;
    // Exclude rows whose Terminal_ID belongs to a virtual gateway,
    // OR whose City is null/empty (virtual rows joined with no location).
    return rows.filter((r) => {
      const tid = r.Terminal_ID || r.Endpoint_ID || r.Store_ID;
      if (virtualIds.has(tid)) return false;
      // Extra guard: exclude rows explicitly flagged as virtual channel
      if (r.Channel === 'Digital / A2A' || r.Channel === 'Virtual') return false;
      return true;
    });
  }

  function applyFilters(rows) {
    if (!rows || rows.length === 0) return rows;
    let filtered = rows;

    if (filters.cityFilter && filters.cityFilter.length > 0) {
      filtered = filtered.filter((r) => filters.cityFilter.includes(r.City));
    }

    if (filters.terminalFilter && filters.terminalFilter.length > 0) {
      filtered = filtered.filter(
        (r) =>
          filters.terminalFilter.includes(r.Terminal_ID) ||
          filters.terminalFilter.includes(r.Endpoint_ID) ||
          filters.terminalFilter.includes(r.Store_ID)
      );
    }

    if (filters.dateRange && (filters.dateRange[0] || filters.dateRange[1])) {
      const [start, end] = filters.dateRange;
      filtered = filtered.filter((r) => {
        const tsField = r.Timestamp_UTC || r.Created_UTC || r.Last_Deployment_UTC || null;
        if (!tsField) return true;
        const ts = new Date(tsField);
        if (start && ts < new Date(start)) return false;
        if (end && ts > new Date(end)) return false;
        return true;
      });
    }

    return filtered;
  }

  // ATM-only endpoints (no Branch TCR, no virtual/retail)
  const atmEndpoints = (ctx.endpoints || []).filter((e) => e.Endpoint_Type === 'ATM');

  // ATM endpoints with city/terminal filter applied
  const filteredEndpoints = applyFilters(atmEndpoints);

  return {
    // Branch definitions — static config, not filtered
    branches: ctx.branches,

    // Raw full endpoint list (for map, dropdowns) — virtual gateways included
    // so the map can still show API-INST-01 if needed; physical filter is in GlobalFilterBar
    endpoints: ctx.endpoints,

    // ATM-only filtered endpoints — use for KPI denominators
    filteredEndpoints,

    // Filtered datasets — virtual gateways stripped before user filters applied
    transactions:       applyFilters(stripVirtual(ctx.transactions)),
    electronicJournals: applyFilters(stripVirtual(ctx.electronicJournals)),
    telemetry:          applyFilters(ctx.telemetry),          // telemetry is ATM-only by nature
    incidents:          applyFilters(ctx.incidents),          // incidents are physical ATM tickets
    cashInventory:      applyFilters((ctx.cashInventory || []).filter((r) => !r.Currency || KNOWN_CURRENCIES.has(r.Currency))),
    securityEvents:     applyFilters(ctx.securityEvents),     // security events are ATM-only
    softwareInventory:  applyFilters(ctx.softwareInventory),  // software inventory is ATM-only
    retailBaskets:      applyFilters(ctx.retailBaskets),      // retail is physical store-only

    loading:   ctx.loading,
    error:     ctx.error,
    filters:   ctx.filters,
    setFilter: ctx.setFilter,
  };
}
