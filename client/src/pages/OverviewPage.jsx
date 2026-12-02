import React, { useMemo } from 'react';
import { Grid, Column, Loading, InlineNotification } from '@carbon/react';
import KPITile from '../components/KPITile';
import { useATMData } from '../hooks/useATMData';
import { computeTrendWindows } from '../hooks/useTrend';
import { TEAL_900, TEAL_500, TEAL_300, STATUS_OK, STATUS_WARN, STATUS_CRITICAL, STATUS_ORANGE, STATUS_PURPLE, OP_STATE_COLORS } from '../styles/chartPalette';

const STATE_COLORS = OP_STATE_COLORS;

// ── Custom SVG Donut ─────────────────────────────────────────────────────────
function CustomDonut({ data, total }) {
  const SIZE   = 220;
  const CX     = SIZE / 2;
  const CY     = SIZE / 2;
  const R      = 82;
  const STROKE = 28;

  // Build arc segments
  const segments = [];
  let cumAngle = -Math.PI / 2; // start at top
  data.forEach((d) => {
    const slice = (d.value / total) * 2 * Math.PI;
    const color = STATE_COLORS[d.group] || '#525252';
    const x1 = CX + R * Math.cos(cumAngle);
    const y1 = CY + R * Math.sin(cumAngle);
    const endAngle = cumAngle + slice;
    const x2 = CX + R * Math.cos(endAngle);
    const y2 = CY + R * Math.sin(endAngle);
    const large = slice > Math.PI ? 1 : 0;
    segments.push({ d: `M ${x1} ${y1} A ${R} ${R} 0 ${large} 1 ${x2} ${y2}`, color, slice, endAngle });
    cumAngle = endAngle;
  });

  return (
    <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} style={{ overflow: 'visible' }}>
      {/* Track ring */}
      <circle cx={CX} cy={CY} r={R} fill="none" stroke={`${TEAL_900}22`} strokeWidth={STROKE} />
      {/* Data segments */}
      {segments.map((seg, i) => (
        <path
          key={i}
          d={seg.d}
          fill="none"
          stroke={seg.color}
          strokeWidth={STROKE}
          strokeLinecap="butt"
        />
      ))}
      {/* Centre text */}
      <text x={CX} y={CY - 10} textAnchor="middle" dominantBaseline="middle"
        style={{ fontSize: 36, fontWeight: 700, fill: TEAL_300, fontFamily: 'IBM Plex Sans, Segoe UI, system-ui, sans-serif' }}>
        {total}
      </text>
      <text x={CX} y={CY + 18} textAnchor="middle" dominantBaseline="middle"
        style={{ fontSize: 11, fontWeight: 500, fill: TEAL_500, letterSpacing: '0.1em', textTransform: 'uppercase',
          fontFamily: 'IBM Plex Sans, Segoe UI, system-ui, sans-serif' }}>
        TERMINALS
      </text>
    </svg>
  );
}

export default function OverviewPage({ theme = 'g100' }) {
  const { endpoints, filteredEndpoints, telemetry, incidents, cashInventory, loading, error } = useATMData();

  // Set of ATM Endpoint_IDs from filteredEndpoints — used to constrain telemetry lookups
  const atmIdSet = useMemo(() =>
    new Set(filteredEndpoints.map((e) => e.Endpoint_ID)),
    [filteredEndpoints]
  );

  const latestTelemetry = useMemo(() => {
    // Build a map of Terminal_ID -> most recent telemetry event
    // Constrained to ATM endpoints only so counts are consistent with filteredEndpoints
    const map = {};
    telemetry.forEach((evt) => {
      if (!atmIdSet.has(evt.Terminal_ID)) return; // skip non-ATM / stale IDs
      const existing = map[evt.Terminal_ID];
      if (!existing || new Date(evt.Timestamp_UTC) > new Date(existing.Timestamp_UTC)) {
        map[evt.Terminal_ID] = evt;
      }
    });
    return map;
  }, [telemetry, atmIdSet]);

  // Fleet Uptime % — averaged only over ATMs in filteredEndpoints
  const fleetUptime = useMemo(() => {
    const values = filteredEndpoints
      .map((ep) => latestTelemetry[ep.Endpoint_ID])
      .filter(Boolean)
      .map((e) => Number(e.Uptime_Pct_24h))
      .filter((v) => !isNaN(v));
    if (values.length === 0) return 0;
    const avg = values.reduce((a, b) => a + b, 0) / values.length;
    return (avg * 100).toFixed(1);
  }, [filteredEndpoints, latestTelemetry]);

  // Active terminals count
  const activeTerminals = useMemo(() => {
    return Object.values(latestTelemetry).filter((e) =>
      e.Operational_State?.startsWith('In Service')
    ).length;
  }, [latestTelemetry]);

  // P1 open incidents
  const p1Open = useMemo(() => {
    return incidents.filter(
      (i) => i.Priority === 'P1 - Critical' && i.Ticket_Status !== 'Resolved'
    ).length;
  }, [incidents]);

  // Cash at risk — sum across ALL currencies (cassettes below 20% capacity)
  const cashAtRiskByCurrency = useMemo(() => {
    const map = {};
    cashInventory
      .filter((c) => Number(c.Capacity_Pct) < 0.2)
      .forEach((c) => {
        if (!c.Currency) return;
        map[c.Currency] = (map[c.Currency] || 0) + Number(c.Cash_Value || 0);
      });
    return map; // passed as object to KPITile for currency switcher
  }, [cashInventory]);
  // Raw total for variant logic (warning vs success)
  const cashAtRiskRaw = useMemo(() =>
    Object.values(cashAtRiskByCurrency).reduce((s, v) => s + v, 0),
    [cashAtRiskByCurrency]
  );

  // Total cash in cassettes — sum of all Cash_Value by currency
  const totalCashByCurrency = useMemo(() => {
    const map = {};
    cashInventory.forEach((c) => {
      if (!c.Currency) return;
      map[c.Currency] = (map[c.Currency] || 0) + Number(c.Cash_Value || 0);
    });
    return map;
  }, [cashInventory]);

  // Trend: uptime previous window
  const uptimeTrend = useMemo(() => {
    return computeTrendWindows(
      telemetry,
      (rows) => {
        const vals = rows.map((e) => Number(e.Uptime_Pct_24h)).filter((v) => !isNaN(v));
        if (!vals.length) return 0;
        return (vals.reduce((a, b) => a + b, 0) / vals.length) * 100;
      },
      'Timestamp_UTC'
    );
  }, [telemetry]);

  // Trend: p1 incidents previous window
  const p1Trend = useMemo(() => {
    return computeTrendWindows(
      incidents,
      (rows) => rows.filter((i) => i.Priority === 'P1 - Critical' && i.Ticket_Status !== 'Resolved').length,
      'Created_UTC'
    );
  }, [incidents]);

  // Trend: cash at risk previous window (all currencies combined)
  const cashTrend = useMemo(() => {
    return computeTrendWindows(
      cashInventory,
      (rows) => rows.filter((c) => Number(c.Capacity_Pct) < 0.2).reduce((s, c) => s + Number(c.Cash_Value || 0), 0),
      'Timestamp_UTC'
    );
  }, [cashInventory]);

  // Operational state donut data
  const stateDonutData = useMemo(() => {
    const counts = {};
    Object.values(latestTelemetry).forEach((e) => {
      const state = e.Operational_State || 'Unknown';
      counts[state] = (counts[state] || 0) + 1;
    });
    return Object.entries(counts)
      .map(([group, value]) => ({ group, value }))
      .sort((a, b) => b.value - a.value);
  }, [latestTelemetry]);

  const donutTotal = stateDonutData.reduce((s, d) => s + d.value, 0);

  if (loading) return <Loading description="Loading dashboard data..." withOverlay />;
  if (error) return <InlineNotification kind="error" title="Data load error" subtitle={error} />;

  // totalTerminals = filteredEndpoints count (same set constraining latestTelemetry)
  const totalTerminals = filteredEndpoints.length;

  return (
    <div className="jbs-page-content">
      {/* KPI Row */}
      <Grid>
        <Column sm={4} md={4} lg={4}>
          <KPITile
            title="Fleet Uptime (24h)"
            value={fleetUptime}
            unit="%"
            variant={fleetUptime >= 97 ? 'success' : fleetUptime >= 90 ? 'warning' : 'critical'}
            subtitle={`Avg across ${Object.keys(latestTelemetry).length} terminals`}
            previousValue={uptimeTrend.previous}
          />
        </Column>
        <Column sm={4} md={4} lg={4}>
          <KPITile
            title="Active Terminals"
            value={`${activeTerminals} / ${totalTerminals}`}
            variant={activeTerminals === totalTerminals ? 'success' : 'warning'}
            subtitle="ATMs In Service"
          />
        </Column>
        <Column sm={4} md={4} lg={4}>
          <KPITile
            title="P1 Open Incidents"
            value={p1Open}
            variant={p1Open > 0 ? 'critical' : 'success'}
            subtitle="Critical priority, unresolved"
            previousValue={p1Trend.previous}
            lowerIsBetter
          />
        </Column>
        <Column sm={4} md={4} lg={4}>
          <KPITile
            title="Total Cash in Cassettes"
            value={totalCashByCurrency}
            variant="default"
            subtitle="Sum of all cassette cash values"
          />
        </Column>
      </Grid>

      <div style={{ marginTop: '1.5rem' }} />

      {/* Fleet Operational State — full width, two-pane layout */}
      <Grid>
        <Column sm={4} md={8} lg={16}>
          <div
            style={{
                background: '#121e1e',
                border: '1px solid rgba(73,179,178,0.12)',
                borderTop: '3px solid #49B3B2',
                borderRadius: 6,
                padding: '1.5rem',
                display: 'flex',
                gap: '2rem',
                alignItems: 'stretch',
                minHeight: 300,
              }}
          >
            {/* Left: title + donut */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.75rem',
                flexShrink: 0,
                minWidth: 240,
              }}
            >
              <div style={{ width: '100%' }}>
                <p style={{ fontSize: '0.68rem', fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#8d8d8d', marginBottom: '0.1rem' }}>
                  Overview
                </p>
                <h3 style={{ fontSize: '1rem', fontWeight: 600, color: '#f4f4f4', margin: 0 }}>
                  Fleet Operational State
                </h3>
              </div>
              <CustomDonut data={stateDonutData} total={donutTotal} />
            </div>

            {/* Divider */}
            <div style={{ width: 1, background: 'rgba(73,179,178,0.1)', flexShrink: 0, alignSelf: 'stretch' }} />

            {/* Right: per-state breakdown */}
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: '0.5rem', minWidth: 0 }}>
              <p style={{ fontSize: '0.68rem', fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#6f6f6f', marginBottom: '0.5rem' }}>
                Breakdown by state
              </p>
              {stateDonutData.map((s) => {
                const color = STATE_COLORS[s.group] || '#525252';
                const pct   = donutTotal > 0 ? (s.value / donutTotal) * 100 : 0;
                return (
                  <div key={s.group} style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    {/* Colour swatch */}
                    <span style={{ width: 10, height: 10, borderRadius: 2, background: color, flexShrink: 0 }} />
                    {/* State name */}
                    <span style={{ fontSize: '0.8rem', color: '#c6c6c6', flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {s.group}
                    </span>
                    {/* Progress bar */}
                    <div style={{ flex: 2, height: 5, background: 'rgba(73,179,178,0.08)', borderRadius: 3, overflow: 'hidden', minWidth: 60 }}>
                      <div style={{ height: '100%', width: `${pct}%`, background: color, borderRadius: 3, transition: 'width 0.6s ease' }} />
                    </div>
                    {/* Count + pct */}
                    <span style={{ fontSize: '0.8rem', fontWeight: 700, color: color, flexShrink: 0, minWidth: 20, textAlign: 'right' }}>
                      {s.value}
                    </span>
                    <span style={{ fontSize: '0.72rem', color: '#6f6f6f', flexShrink: 0, minWidth: 38, textAlign: 'right' }}>
                      {pct.toFixed(0)}%
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </Column>
      </Grid>
    </div>
  );
}

// ── Terminal Detail Modal ───────────────────────────────────────────────────
function TerminalDetailModal({ terminal, telemetry, incidents, onClose }) {
  const openIncidents = incidents.filter((i) => i.Ticket_Status !== 'Resolved');
  return (
    <Modal
      open
      modalHeading={terminal.Endpoint_ID}
      secondaryButtonText="Close"
      onRequestClose={onClose}
      onSecondarySubmit={onClose}
      passiveModal
      size="sm"
    >
      <div style={{ display: 'grid', gap: '0.75rem', fontSize: '0.875rem' }}>
        <Row label="Location" value={terminal.Site_Location} />
        <Row label="City" value={terminal.City} />
        <Row label="Type" value={terminal.Endpoint_Type} />
        {telemetry && (
          <>
            <Row label="Operational State" value={telemetry.Operational_State} />
            <Row
              label="Uptime (24h)"
              value={`${(Number(telemetry.Uptime_Pct_24h) * 100).toFixed(1)}%`}
            />
            <Row label="Last Event" value={telemetry.XFS_Status_Code} />
            <Row label="Component" value={telemetry.Component_Module} />
          </>
        )}
        <Row
          label="Open Incidents"
          value={openIncidents.length > 0 ? `${openIncidents.length} open` : 'None'}
        />
      </div>
    </Modal>
  );
}

function Row({ label, value }) {
  return (
    <div style={{ display: 'flex', gap: '0.5rem' }}>
      <span style={{ color: '#8d8d8d', minWidth: '130px', flexShrink: 0 }}>{label}</span>
      <span style={{ fontWeight: 500 }}>{value ?? '—'}</span>
    </div>
  );
}
