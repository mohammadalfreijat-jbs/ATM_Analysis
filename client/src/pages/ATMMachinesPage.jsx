import React, { useMemo } from 'react';
import { Grid, Column, Loading, InlineNotification } from '@carbon/react';
import { useATMData } from '../hooks/useATMData';
import KPITile from '../components/KPITile';
import ATMCard from '../components/ATMCard';

// ── Derive severity label from incidents Priority field ───────────────────────
// Priority values: "P1 - Critical", "P2 - High", "P3 - Medium", "P4 - Low"
function priorityToSeverity(priority) {
  if (!priority) return null;
  if (priority.startsWith('P1')) return 'Critical';
  if (priority.startsWith('P2')) return 'Warning';
  return 'Info';
}

const SEVERITY_PRIORITY = ['Critical', 'Warning', 'Info'];

function pickWorstSeverity(a, b) {
  const ia = SEVERITY_PRIORITY.indexOf(a);
  const ib = SEVERITY_PRIORITY.indexOf(b);
  const ra = ia === -1 ? SEVERITY_PRIORITY.length : ia;
  const rb = ib === -1 ? SEVERITY_PRIORITY.length : ib;
  return ra <= rb ? a : b;
}

// ── Page ─────────────────────────────────────────────────────────────────────
export default function ATMMachinesPage() {
  const { filteredEndpoints, telemetry, cashInventory, incidents, loading, error } = useATMData();

  // ── Set of valid ATM IDs — constrains telemetry lookups to known ATMs ────────
  const atmIdSet = useMemo(() =>
    new Set(filteredEndpoints.map((e) => e.Endpoint_ID)),
    [filteredEndpoints]
  );

  // ── latestTelemetryMap: Terminal_ID → most recent telemetry row ───────────
  // Constrained to ATM endpoints only so KPI counts are consistent with filteredEndpoints
  const latestTelemetryMap = useMemo(() => {
    const map = {};
    telemetry.forEach((evt) => {
      if (!atmIdSet.has(evt.Terminal_ID)) return;
      const existing = map[evt.Terminal_ID];
      if (!existing || new Date(evt.Timestamp_UTC) > new Date(existing.Timestamp_UTC)) {
        map[evt.Terminal_ID] = evt;
      }
    });
    return map;
  }, [telemetry, atmIdSet]);

  // ── cashMap: Terminal_ID → { [currency]: { totalValue, avgPct } } ─────────
  const cashMap = useMemo(() => {
    // Group by terminal → currency
    const groups = {};
    cashInventory.forEach((row) => {
      const id  = row.Terminal_ID;
      const cur = row.Currency;
      const val = parseFloat(row.Cash_Value);
      const pct = parseFloat(row.Capacity_Pct);
      if (!id || !cur) return;
      if (!groups[id]) groups[id] = {};
      if (!groups[id][cur]) groups[id][cur] = { totalValue: 0, pctSum: 0, pctCount: 0 };
      if (!isNaN(val)) groups[id][cur].totalValue += val;
      if (!isNaN(pct)) { groups[id][cur].pctSum += pct; groups[id][cur].pctCount += 1; }
    });
    // Flatten to { totalValue, avgPct } per currency
    const map = {};
    Object.entries(groups).forEach(([id, currencies]) => {
      map[id] = {};
      Object.entries(currencies).forEach(([cur, agg]) => {
        map[id][cur] = {
          totalValue: agg.totalValue,
          avgPct: agg.pctCount > 0 ? agg.pctSum / agg.pctCount : null,
        };
      });
    });
    return map;
  }, [cashInventory]);

  // ── incidentSeverityMap: Terminal_ID → worst open severity ───────────────
  // Incidents have no Severity column; derive from Priority ("P1 - Critical" etc.)
  const incidentSeverityMap = useMemo(() => {
    const map = {};
    incidents.forEach((inc) => {
      if (inc.Ticket_Status === 'Resolved') return;
      const id  = inc.Terminal_ID;
      const sev = priorityToSeverity(inc.Priority);
      if (!id || !sev) return;
      map[id] = map[id] ? pickWorstSeverity(map[id], sev) : sev;
    });
    return map;
  }, [incidents]);

  // ── KPI computations ──────────────────────────────────────────────────────
  const totalATMs = filteredEndpoints.length;

  const inServiceCount = useMemo(() => {
    return filteredEndpoints.filter((ep) => {
      const t = latestTelemetryMap[ep.Endpoint_ID];
      return t?.Operational_State?.startsWith('In Service');
    }).length;
  }, [filteredEndpoints, latestTelemetryMap]);

  const outOfServiceCount = useMemo(() => {
    return filteredEndpoints.filter((ep) => {
      const t = latestTelemetryMap[ep.Endpoint_ID];
      const s = t?.Operational_State;
      return s === 'Out of Service' ||
             s === 'Out of Service (Cash Empty)' ||
             s === 'Offline / Comm Loss';
    }).length;
  }, [filteredEndpoints, latestTelemetryMap]);

  // Fleet uptime averaged only across ATMs in filteredEndpoints
  const fleetUptime = useMemo(() => {
    const values = filteredEndpoints
      .map((ep) => latestTelemetryMap[ep.Endpoint_ID])
      .filter(Boolean)
      .map((e) => Number(e.Uptime_Pct_24h))
      .filter((v) => !isNaN(v));
    if (values.length === 0) return 0;
    const avg = values.reduce((a, b) => a + b, 0) / values.length;
    return (avg * 100).toFixed(1);
  }, [filteredEndpoints, latestTelemetryMap]);

  // ── Loading / error states ────────────────────────────────────────────────
  if (loading) return <Loading description="Loading ATM data..." withOverlay />;
  if (error)   return <InlineNotification kind="error" title="Data load error" subtitle={error} />;

  return (
    <div className="jbs-page-content">
      {/* KPI Row */}
      <Grid>
        <Column sm={4} md={4} lg={4}>
          <KPITile
            title="Total ATMs"
            value={totalATMs}
            variant="default"
            subtitle="Matching current filters"
          />
        </Column>
        <Column sm={4} md={4} lg={4}>
          <KPITile
            title="In Service"
            value={inServiceCount}
            variant={inServiceCount === totalATMs && totalATMs > 0 ? 'success' : 'warning'}
            subtitle="Operational State starts with In Service"
          />
        </Column>
        <Column sm={4} md={4} lg={4}>
          <KPITile
            title="Out of Service"
            value={outOfServiceCount}
            variant={outOfServiceCount > 0 ? 'critical' : 'success'}
            subtitle="Out of Service or Offline / Comm Loss"
          />
        </Column>
        <Column sm={4} md={4} lg={4}>
          <KPITile
            title="Fleet Uptime %"
            value={fleetUptime}
            unit="%"
            variant={fleetUptime >= 97 ? 'success' : fleetUptime >= 90 ? 'warning' : 'critical'}
            subtitle={`Avg across ${Object.keys(latestTelemetryMap).length} terminals`}
          />
        </Column>
      </Grid>

      <div style={{ marginTop: '1.5rem' }} />

      {/* ATM Grid */}
      {filteredEndpoints.length === 0 ? (
        <p
          style={{
            textAlign: 'center',
            color: '#6f6f6f',
            fontSize: '0.9rem',
            marginTop: '3rem',
          }}
        >
          No ATMs match your current filters.
        </p>
      ) : (
        <Grid>
          {filteredEndpoints.map((ep) => (
            <Column key={ep.Endpoint_ID} sm={4} md={4} lg={4}>
              <ATMCard
                endpoint={ep}
                telemetry={latestTelemetryMap[ep.Endpoint_ID] || null}
                cashData={cashMap[ep.Endpoint_ID] ?? null}
                incidentSeverity={incidentSeverityMap[ep.Endpoint_ID] || null}
              />
            </Column>
          ))}
        </Grid>
      )}
    </div>
  );
}
