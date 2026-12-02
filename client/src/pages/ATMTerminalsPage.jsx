/**
 * ATMTerminalsPage
 *
 * Combines the former ATM Map and ATM Machines (card list) pages into a single
 * section with a Map ↔ List toggle button in the page header area.
 */

import React, { useMemo, useState } from 'react';
import { Grid, Column, Tile, Loading, InlineNotification } from '@carbon/react';
import { Map, KioskDevice } from '@carbon/icons-react';
import { useATMData } from '../hooks/useATMData';
import KPITile from '../components/KPITile';
import FleetMap from '../components/FleetMap';
import ATMCard from '../components/ATMCard';
import TransactionDrawer from '../components/TransactionDrawer';

// ── Helpers (from ATMMachinesPage) ────────────────────────────────────────────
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

// ── Toggle button ─────────────────────────────────────────────────────────────
function ViewToggle({ view, onChange }) {
  const TEAL = '#49B3B2';
  const btn = (id, Icon, label) => {
    const active = view === id;
    return (
      <button
        key={id}
        onClick={() => onChange(id)}
        aria-pressed={active}
        style={{
          display: 'inline-flex', alignItems: 'center', gap: '6px',
          padding: '5px 14px', borderRadius: id === 'map' ? '4px 0 0 4px' : '0 4px 4px 0',
          fontSize: '0.78rem', fontWeight: 600,
          cursor: 'pointer', fontFamily: 'inherit',
          border: `1px solid ${active ? TEAL : 'rgba(73,179,178,0.3)'}`,
          borderRight: id === 'map' ? 'none' : undefined,
          background: active ? `${TEAL}22` : 'transparent',
          color: active ? TEAL : '#6d9f9f',
          transition: 'all 0.15s',
        }}
        onMouseEnter={e => { if (!active) { e.currentTarget.style.background = 'rgba(73,179,178,0.08)'; e.currentTarget.style.color = TEAL; } }}
        onMouseLeave={e => { if (!active) { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = '#6d9f9f'; } }}
      >
        <Icon size={14} />
        {label}
      </button>
    );
  };

  return (
    <div style={{ display: 'inline-flex' }}>
      {btn('map',  Map,         'Map View')}
      {btn('list', KioskDevice, 'List View')}
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────
export default function ATMTerminalsPage({ theme }) {
  const { filteredEndpoints, telemetry, cashInventory, incidents, transactions, loading, error } = useATMData();

  const [view, setView]                   = useState('map');  // 'map' | 'list'
  const [drawerTerminal, setDrawerTerminal] = useState(null); // { endpoint, txRows }

  // ── Latest telemetry per terminal ─────────────────────────────────────────
  const latestTelemetryMap = useMemo(() => {
    const atmIds = new Set(filteredEndpoints.map((e) => e.Endpoint_ID));
    const map = {};
    telemetry.forEach((evt) => {
      if (!atmIds.has(evt.Terminal_ID)) return;
      const existing = map[evt.Terminal_ID];
      if (!existing || new Date(evt.Timestamp_UTC) > new Date(existing.Timestamp_UTC)) {
        map[evt.Terminal_ID] = evt;
      }
    });
    return map;
  }, [telemetry, filteredEndpoints]);

  // ── Cash map per terminal ─────────────────────────────────────────────────
  const cashMap = useMemo(() => {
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
    const map = {};
    Object.entries(groups).forEach(([id, currencies]) => {
      map[id] = {};
      Object.entries(currencies).forEach(([cur, agg]) => {
        map[id][cur] = { totalValue: agg.totalValue, avgPct: agg.pctCount > 0 ? agg.pctSum / agg.pctCount : null };
      });
    });
    return map;
  }, [cashInventory]);

  // ── Transaction map per terminal ─────────────────────────────────────────
  const txMap = useMemo(() => {
    const map = {};
    transactions.forEach((t) => {
      const id = t.Terminal_ID;
      if (!id) return;
      if (!map[id]) map[id] = [];
      map[id].push(t);
    });
    return map;
  }, [transactions]);

  // ── Incident severity per terminal ────────────────────────────────────────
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

  // ── KPIs ──────────────────────────────────────────────────────────────────
  const totalATMs = filteredEndpoints.length;

  const inServiceCount = useMemo(() =>
    filteredEndpoints.filter((ep) =>
      latestTelemetryMap[ep.Endpoint_ID]?.Operational_State?.startsWith('In Service')
    ).length,
    [filteredEndpoints, latestTelemetryMap]
  );

  const outOfServiceCount = useMemo(() =>
    filteredEndpoints.filter((ep) => {
      const s = latestTelemetryMap[ep.Endpoint_ID]?.Operational_State;
      return s === 'Out of Service' || s === 'Out of Service (Cash Empty)' || s === 'Offline / Comm Loss';
    }).length,
    [filteredEndpoints, latestTelemetryMap]
  );

  const fleetUptime = useMemo(() => {
    const values = filteredEndpoints
      .map((ep) => latestTelemetryMap[ep.Endpoint_ID])
      .filter(Boolean)
      .map((e) => Number(e.Uptime_Pct_24h))
      .filter((v) => !isNaN(v));
    if (!values.length) return 0;
    return ((values.reduce((a, b) => a + b, 0) / values.length) * 100).toFixed(1);
  }, [filteredEndpoints, latestTelemetryMap]);

  if (loading) return <Loading description="Loading ATM data…" withOverlay />;
  if (error)   return <InlineNotification kind="error" title="Data load error" subtitle={error} />;

  return (
    <div className="jbs-page-content">

      {/* ── Header row: KPIs + toggle ── */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem', marginBottom: '1rem' }}>
        {/* KPIs inline */}
        <Grid style={{ flex: 1, margin: 0, padding: 0 }}>
          <Column sm={4} md={4} lg={3}>
            <KPITile title="Total ATMs" value={totalATMs} variant="default" subtitle="Matching current filters" />
          </Column>
          <Column sm={4} md={4} lg={3}>
            <KPITile
              title="In Service"
              value={inServiceCount}
              variant={inServiceCount === totalATMs && totalATMs > 0 ? 'success' : 'warning'}
              subtitle="Operational & degraded"
            />
          </Column>
          <Column sm={4} md={4} lg={3}>
            <KPITile
              title="Out of Service"
              value={outOfServiceCount}
              variant={outOfServiceCount > 0 ? 'critical' : 'success'}
              subtitle="Offline or comm loss"
              lowerIsBetter
            />
          </Column>
          <Column sm={4} md={4} lg={3}>
            <KPITile
              title="Fleet Uptime"
              value={fleetUptime}
              unit="%"
              variant={Number(fleetUptime) >= 97 ? 'success' : Number(fleetUptime) >= 90 ? 'warning' : 'critical'}
              subtitle={`Avg across ${Object.keys(latestTelemetryMap).length} terminals`}
            />
          </Column>
        </Grid>

        {/* Toggle — top-right */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexShrink: 0, paddingTop: '4px' }}>
          <span style={{ fontSize: '0.72rem', color: '#8d8d8d', fontWeight: 500 }}>View:</span>
          <ViewToggle view={view} onChange={setView} />
        </div>
      </div>

      {/* ── Map view ── */}
      {view === 'map' && (
        <Tile style={{ padding: 0, overflow: 'hidden', borderTop: '3px solid #49B3B2' }}>
          <div className="jbs-map-fullpage" style={{ height: '70vh' }}>
            <FleetMap
              endpoints={filteredEndpoints}
              latestTelemetry={latestTelemetryMap}
              theme={theme}
            />
          </div>
        </Tile>
      )}

      {/* ── List (card grid) view ── */}
      {view === 'list' && (
        filteredEndpoints.length === 0 ? (
          <p style={{ textAlign: 'center', color: '#6f6f6f', fontSize: '0.9rem', marginTop: '3rem' }}>
            No ATMs match your current filters.
          </p>
        ) : (
          <Grid>
            {filteredEndpoints.map((ep) => {
                const epTxRows = txMap[ep.Endpoint_ID] || [];
                return (
                  <Column key={ep.Endpoint_ID} sm={4} md={4} lg={4}>
                    <ATMCard
                      endpoint={ep}
                      telemetry={latestTelemetryMap[ep.Endpoint_ID] || null}
                      cashData={cashMap[ep.Endpoint_ID] ?? null}
                      incidentSeverity={incidentSeverityMap[ep.Endpoint_ID] || null}
                      txCount={epTxRows.length}
                      onViewTransactions={() => setDrawerTerminal({ endpoint: ep, txRows: epTxRows })}
                    />
                  </Column>
                );
              })}
          </Grid>
        )
      )}

      <div style={{ marginBottom: '2rem' }} />

      {/* ── Transaction Drawer ── */}
      <TransactionDrawer
        open={!!drawerTerminal}
        onClose={() => setDrawerTerminal(null)}
        terminalId={drawerTerminal?.endpoint?.Endpoint_ID || ''}
        siteLocation={drawerTerminal?.endpoint?.Site_Location || ''}
        transactions={drawerTerminal?.txRows || []}
      />
    </div>
  );
}
