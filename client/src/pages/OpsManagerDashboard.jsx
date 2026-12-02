import React, { useMemo } from 'react';
import { Grid, Column, Tile, Loading, InlineNotification, Tag, DataTable, TableContainer, Table, TableHead, TableRow, TableHeader, TableBody, TableCell } from '@carbon/react';
import { SimpleBarChart } from '@carbon/charts-react';
import { useATMData } from '../hooks/useATMData';
import KPITile from '../components/KPITile';
import '@carbon/charts-react/styles.css';
import { TEAL_900, TEAL_500, TEAL_300, STATUS_OK, STATUS_WARN, STATUS_CRITICAL, STATUS_ORANGE, STATUS_PURPLE, OP_STATE_COLORS, CATEGORICAL } from '../styles/chartPalette';

const PAGE_HEADER = {
  padding: '1.5rem 1rem 0.5rem',
  borderBottom: '1px solid rgba(73,179,178,0.14)',
  marginBottom: '1.5rem',
};

const STATE_COLORS = OP_STATE_COLORS;

const PRIORITY_ORDER = { 'P1 - Critical': 0, 'P2 - High': 1, 'P3 - Medium': 2 };
const PRIORITY_COLOR = { 'P1 - Critical': 'red', 'P2 - High': 'orange', 'P3 - Medium': 'yellow' };

// Small custom SVG donut for fleet state distribution
function FleetDonut({ data, total }) {
  const SIZE = 200;
  const CX = SIZE / 2;
  const CY = SIZE / 2;
  const R = 72;
  const STROKE = 24;

  const segments = [];
  let cumAngle = -Math.PI / 2;
  data.forEach((d) => {
    if (!d.value) return;
    const slice = (d.value / total) * 2 * Math.PI;
    const color = STATE_COLORS[d.group] || '#525252';
    const x1 = CX + R * Math.cos(cumAngle);
    const y1 = CY + R * Math.sin(cumAngle);
    const endAngle = cumAngle + slice;
    const x2 = CX + R * Math.cos(endAngle);
    const y2 = CY + R * Math.sin(endAngle);
    const large = slice > Math.PI ? 1 : 0;
    segments.push({ d: `M ${x1} ${y1} A ${R} ${R} 0 ${large} 1 ${x2} ${y2}`, color });
    cumAngle = endAngle;
  });

  return (
    <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} style={{ overflow: 'visible' }}>
      <circle cx={CX} cy={CY} r={R} fill="none" stroke={`${TEAL_900}22`} strokeWidth={STROKE} />
      {segments.map((seg, i) => (
        <path key={i} d={seg.d} fill="none" stroke={seg.color} strokeWidth={STROKE} strokeLinecap="butt" />
      ))}
      <text x={CX} y={CY - 8} textAnchor="middle" dominantBaseline="middle"
        style={{ fontSize: 32, fontWeight: 700, fill: TEAL_300, fontFamily: 'IBM Plex Sans, Segoe UI, system-ui, sans-serif' }}>
        {total}
      </text>
      <text x={CX} y={CY + 16} textAnchor="middle" dominantBaseline="middle"
        style={{ fontSize: 10, fontWeight: 500, fill: TEAL_500, letterSpacing: '0.1em', fontFamily: 'IBM Plex Sans, Segoe UI, system-ui, sans-serif' }}>
        TERMINALS
      </text>
    </svg>
  );
}

export default function OpsManagerDashboard({ theme = 'g100' }) {
  const { telemetry, incidents, cashInventory, securityEvents, loading, error } = useATMData();

  // ── KPI computations ─────────────────────────────────────────────────────
  const kpis = useMemo(() => {
    const p1p2Open = incidents.filter(
      (i) => (i.Priority === 'P1 - Critical' || i.Priority === 'P2 - High') && i.Ticket_Status !== 'Resolved'
    ).length;

    const slaBreached = incidents.filter((i) => {
      if (!i.SLA_Target || !i.Actual_Resolution_Time) return false;
      return Number(i.Actual_Resolution_Time) > Number(i.SLA_Target);
    }).length;

    const cassettesAtRisk = cashInventory.filter((c) => {
      const pct = Number(c.Capacity_Pct) <= 1 ? Number(c.Capacity_Pct) * 100 : Number(c.Capacity_Pct);
      return pct < 20;
    }).length;

    const criticalSecurity = securityEvents.filter((e) => e.Severity === 'Critical').length;

    return { p1p2Open, slaBreached, cassettesAtRisk, criticalSecurity };
  }, [incidents, cashInventory, securityEvents]);

  // ── Chart data ────────────────────────────────────────────────────────────
  // Fleet state distribution (custom donut)
  const fleetStateData = useMemo(() => {
    const latestMap = {};
    telemetry.forEach((e) => {
      const id = e.Terminal_ID;
      if (!latestMap[id] || new Date(e.Timestamp_UTC) > new Date(latestMap[id].Timestamp_UTC)) latestMap[id] = e;
    });
    const counts = {};
    Object.values(latestMap).forEach((e) => {
      const state = e.Operational_State || 'Unknown';
      counts[state] = (counts[state] || 0) + 1;
    });
    return Object.entries(counts).map(([group, value]) => ({ group, value }));
  }, [telemetry]);

  const fleetTotal = fleetStateData.reduce((s, d) => s + d.value, 0);

  // Incidents by priority bar chart
  const incidentsByPriority = useMemo(() => {
    const counts = {};
    incidents.forEach((i) => {
      const p = i.Priority || 'Unknown';
      counts[p] = (counts[p] || 0) + 1;
    });
    return Object.entries(counts)
      .map(([group, value]) => ({ group: 'Incidents', key: group, value }))
      .sort((a, b) => (PRIORITY_ORDER[a.key] ?? 9) - (PRIORITY_ORDER[b.key] ?? 9));
  }, [incidents]);

  // Incident SLA table (top 15 by priority)
  const incidentTableRows = useMemo(() => {
    return incidents
      .filter((i) => i.Ticket_Status !== 'Resolved')
      .sort((a, b) => (PRIORITY_ORDER[a.Priority] ?? 9) - (PRIORITY_ORDER[b.Priority] ?? 9) || new Date(a.Created_At || 0) - new Date(b.Created_At || 0))
      .slice(0, 15)
      .map((i, idx) => ({
        id: i.Ticket_ID || String(idx),
        ticketId: i.Ticket_ID || '—',
        terminal: i.Terminal_ID || '—',
        priority: i.Priority || '—',
        status: i.Ticket_Status || '—',
        slaTarget: i.SLA_Target || '—',
        actualRes: i.Actual_Resolution_Time || '—',
      }));
  }, [incidents]);

  // Cash-at-risk table (top 10)
  const cashAtRiskRows = useMemo(() => {
    return cashInventory
      .map((c) => ({
        ...c,
        _pct: Number(c.Capacity_Pct) <= 1 ? Number(c.Capacity_Pct) * 100 : Number(c.Capacity_Pct),
      }))
      .filter((c) => c._pct < 20)
      .sort((a, b) => a._pct - b._pct)
      .slice(0, 10)
      .map((c, i) => ({
        id: `${c.Terminal_ID}-${c.Cassette_ID || i}`,
        terminal: c.Terminal_ID || '—',
        cassette: c.Cassette_ID || '—',
        capacity: `${c._pct.toFixed(1)}%`,
        depletion: c.Forecasted_Depletion_Date || c.Forecasted_Depletion || '—',
      }));
  }, [cashInventory]);

  if (loading) return <div style={{ padding: '2rem' }}><Loading small description="Loading Operations Manager Dashboard…" /></div>;
  if (error) return <div style={{ padding: '1rem' }}><InlineNotification kind="error" title="Data error" subtitle={error} hideCloseButton /></div>;

  const chartTheme = theme === 'g100' ? 'g100' : 'white';

  const incidentHeaders = [
    { key: 'ticketId', header: 'Ticket ID' },
    { key: 'terminal', header: 'Terminal' },
    { key: 'priority', header: 'Priority' },
    { key: 'status', header: 'Status' },
    { key: 'slaTarget', header: 'SLA Target (h)' },
    { key: 'actualRes', header: 'Actual Res. (h)' },
  ];

  const cashHeaders = [
    { key: 'terminal', header: 'Terminal' },
    { key: 'cassette', header: 'Cassette ID' },
    { key: 'capacity', header: 'Capacity %' },
    { key: 'depletion', header: 'Forecasted Depletion' },
  ];

  return (
    <div className="jbs-page-content">
      {/* ── Page Header ── */}
      <div style={PAGE_HEADER}>
        <h2 style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--cds-text-primary, #f4f4f4)', margin: 0 }}>
          Operations Manager Dashboard
        </h2>
        <p style={{ fontSize: '0.8rem', color: 'var(--cds-text-secondary, #c6c6c6)', marginTop: '0.25rem' }}>
          Day-to-Day Operations — Incidents, Fleet State, Cash &amp; Security
        </p>
      </div>

      {/* ── Row 1 KPIs ── */}
      <Grid>
        <Column sm={4} md={4} lg={4}>
          <KPITile
            title="Open P1/P2 Incidents"
            value={kpis.p1p2Open}
            variant={kpis.p1p2Open === 0 ? 'success' : kpis.p1p2Open <= 3 ? 'warning' : 'critical'}
            subtitle="Critical and high priority open tickets"
            lowerIsBetter
          />
        </Column>
        <Column sm={4} md={4} lg={4}>
          <KPITile
            title="SLA Breached"
            value={kpis.slaBreached}
            variant={kpis.slaBreached === 0 ? 'success' : kpis.slaBreached <= 5 ? 'warning' : 'critical'}
            subtitle="Incidents exceeding SLA target"
            lowerIsBetter
          />
        </Column>
        <Column sm={4} md={4} lg={4}>
          <KPITile
            title="Cassettes at Risk"
            value={kpis.cassettesAtRisk}
            variant={kpis.cassettesAtRisk === 0 ? 'success' : kpis.cassettesAtRisk <= 5 ? 'warning' : 'critical'}
            subtitle="Cassettes below 20% capacity"
            lowerIsBetter
          />
        </Column>
        <Column sm={4} md={4} lg={4}>
          <KPITile
            title="Critical Security Events"
            value={kpis.criticalSecurity}
            variant={kpis.criticalSecurity === 0 ? 'success' : kpis.criticalSecurity <= 10 ? 'warning' : 'critical'}
            subtitle="Severity = Critical"
            lowerIsBetter
          />
        </Column>
      </Grid>

      <div style={{ marginTop: '1.5rem' }} />

      {/* ── Row 2 Charts ── */}
      <Grid>
        <Column sm={4} md={4} lg={4}>
          <Tile style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <p className="jbs-chart-title" style={{ alignSelf: 'flex-start' }}>Fleet Operational State</p>
            <p style={{ fontSize: '0.75rem', color: 'var(--cds-text-helper, #8d8d8d)', marginBottom: '0.75rem', marginTop: '-0.5rem', alignSelf: 'flex-start' }}>
              Current state of all monitored terminals
            </p>
            <FleetDonut data={fleetStateData} total={fleetTotal} />
            {/* Legend */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '1rem', justifyContent: 'center' }}>
              {fleetStateData.map((d) => (
                <div key={d.group} style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                  <span style={{ width: 10, height: 10, borderRadius: '50%', backgroundColor: STATE_COLORS[d.group] || '#525252', flexShrink: 0 }} />
                  <span style={{ fontSize: '0.68rem', color: 'var(--cds-text-secondary, #c6c6c6)' }}>{d.group} ({d.value})</span>
                </div>
              ))}
            </div>
          </Tile>
        </Column>
        <Column sm={4} md={8} lg={8}>
          <Tile>
            <p className="jbs-chart-title">Incidents by Priority</p>
            <p style={{ fontSize: '0.75rem', color: 'var(--cds-text-helper, #8d8d8d)', marginBottom: '0.75rem', marginTop: '-0.5rem' }}>
              Total incident count per priority level
            </p>
            <SimpleBarChart
              data={incidentsByPriority}
              options={{
                title: '',
                axes: {
                  left: { mapsTo: 'value', title: 'Count' },
                  bottom: { mapsTo: 'key', scaleType: 'labels' },
                },
                height: '280px',
                theme: chartTheme,
                color: {
                  scale: { Incidents: TEAL_500 },
                },
                toolbar: { enabled: false },
                legend: { enabled: false },
                grid: { x: { enabled: false }, y: { enabled: true } },
              }}
            />
          </Tile>
        </Column>
      </Grid>

      <div style={{ marginTop: '1.5rem' }} />

      {/* ── Row 3 Tables ── */}
      <Grid>
        <Column sm={4} md={8} lg={8}>
          <Tile>
            <p className="jbs-chart-title" style={{ marginBottom: '0.75rem' }}>
              Open Incident SLA Status (Top 15 by Priority)
            </p>
            {incidentTableRows.length === 0 ? (
              <p style={{ color: '#24a148', fontSize: '0.85rem' }}>✓ No open incidents.</p>
            ) : (
              <DataTable rows={incidentTableRows} headers={incidentHeaders} size="sm">
                {({ rows, headers, getTableProps, getHeaderProps, getRowProps }) => (
                  <TableContainer>
                    <Table {...getTableProps()}>
                      <TableHead>
                        <TableRow>
                          {headers.map((h) => <TableHeader key={h.key} {...getHeaderProps({ header: h })}>{h.header}</TableHeader>)}
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {rows.map((row) => (
                          <TableRow key={row.id} {...getRowProps({ row })}>
                            {row.cells.map((cell) => (
                              <TableCell key={cell.id}>
                                {cell.info.header === 'priority'
                                  ? <Tag type={PRIORITY_COLOR[cell.value] || 'gray'} size="sm">{cell.value}</Tag>
                                  : cell.value}
                              </TableCell>
                            ))}
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                )}
              </DataTable>
            )}
          </Tile>
        </Column>
        <Column sm={4} md={4} lg={4}>
          <Tile>
            <p className="jbs-chart-title" style={{ marginBottom: '0.75rem' }}>
              Cash at Risk (Top 10 · Capacity &lt; 20%)
            </p>
            {cashAtRiskRows.length === 0 ? (
              <p style={{ color: '#24a148', fontSize: '0.85rem' }}>✓ No cassettes currently at risk.</p>
            ) : (
              <DataTable rows={cashAtRiskRows} headers={cashHeaders} size="sm">
                {({ rows, headers, getTableProps, getHeaderProps, getRowProps }) => (
                  <TableContainer>
                    <Table {...getTableProps()}>
                      <TableHead>
                        <TableRow>
                          {headers.map((h) => <TableHeader key={h.key} {...getHeaderProps({ header: h })}>{h.header}</TableHeader>)}
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {rows.map((row) => (
                          <TableRow key={row.id} {...getRowProps({ row })}>
                            {row.cells.map((cell) => (
                              <TableCell key={cell.id}>
                                {cell.info.header === 'capacity'
                                  ? <span style={{ color: '#da1e28', fontWeight: 600 }}>{cell.value}</span>
                                  : cell.value}
                              </TableCell>
                            ))}
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                )}
              </DataTable>
            )}
          </Tile>
        </Column>
      </Grid>

      <div style={{ marginBottom: '2rem' }} />
    </div>
  );
}
