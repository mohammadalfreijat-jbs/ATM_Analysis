import React, { useMemo } from 'react';
import { Grid, Column, Tile, Loading, InlineNotification } from '@carbon/react';
import { SimpleBarChart, DonutChart } from '@carbon/charts-react';
import { useATMData } from '../hooks/useATMData';
import KPITile from '../components/KPITile';
import '@carbon/charts-react/styles.css';
import { TEAL_900, TEAL_500, TX_STATUS_COLORS } from '../styles/chartPalette';

const PAGE_HEADER = {
  padding: '1.5rem 1rem 0.5rem',
  borderBottom: '1px solid rgba(255,255,255,0.08)',
  marginBottom: '1.5rem',
};

export default function CEODashboard({ theme = 'g100' }) {
  const { telemetry, incidents, cashInventory, transactions, securityEvents, loading, error } = useATMData();

  // ── KPI computations ─────────────────────────────────────────────────────
  const kpis = useMemo(() => {
    // Fleet Uptime — mean of latest telemetry Uptime_Pct_24h per terminal
    const latestMap = {};
    telemetry.forEach((e) => {
      const id = e.Terminal_ID;
      if (!latestMap[id] || new Date(e.Timestamp_UTC) > new Date(latestMap[id].Timestamp_UTC)) {
        latestMap[id] = e;
      }
    });
    const uptimeValues = Object.values(latestMap).map((e) => Number(e.Uptime_Pct_24h) * 100).filter((v) => !isNaN(v));
    const avgUptime = uptimeValues.length ? (uptimeValues.reduce((a, b) => a + b, 0) / uptimeValues.length).toFixed(1) : 0;

    // Active terminals
    const activeTerminals = Object.values(latestMap).filter((e) => e.Operational_State === 'In Service').length;
    const totalTerminals = Object.values(latestMap).length;

    // P1 open incidents
    const p1Open = incidents.filter((i) => i.Priority === 'P1 - Critical' && i.Ticket_Status !== 'Resolved').length;

    // Net cash (sum all cassette current balances — primary currency JOD)
    const netCash = cashInventory.reduce((sum, c) => sum + (Number(c.Current_Balance) || 0), 0);

    // Transaction approval rate
    const totalTx = transactions.length;
    const approvedTx = transactions.filter((t) => t.Transaction_Status === 'Approved').length;
    const approvalRate = totalTx ? ((approvedTx / totalTx) * 100).toFixed(1) : 0;

    // Fraud events (high risk)
    const fraudHigh = securityEvents.filter((e) => Number(e.Correlated_Fraud_Score) >= 90).length;

    return { avgUptime, totalTx, netCash, p1Open, activeTerminals, totalTerminals, approvalRate, fraudHigh };
  }, [telemetry, incidents, cashInventory, transactions, securityEvents]);

  // ── Chart data ────────────────────────────────────────────────────────────
  // Uptime by city bar chart
  const uptimeByCity = useMemo(() => {
    const latestMap = {};
    telemetry.forEach((e) => {
      const id = e.Terminal_ID;
      if (!latestMap[id] || new Date(e.Timestamp_UTC) > new Date(latestMap[id].Timestamp_UTC)) latestMap[id] = e;
    });
    const cityAgg = {};
    Object.values(latestMap).forEach((e) => {
      const city = e.City || e.Site_Location || 'Unknown';
      if (!cityAgg[city]) cityAgg[city] = { sum: 0, count: 0 };
      cityAgg[city].sum += Number(e.Uptime_Pct_24h) * 100;
      cityAgg[city].count += 1;
    });
    return Object.entries(cityAgg)
      .map(([city, { sum, count }]) => ({ group: 'Uptime %', key: city, value: +(sum / count).toFixed(1) }))
      .sort((a, b) => a.value - b.value);
  }, [telemetry]);

  // Transaction status donut
  const txStatusData = useMemo(() => {
    const counts = {};
    transactions.forEach((t) => {
      const s = t.Transaction_Status || 'Unknown';
      counts[s] = (counts[s] || 0) + 1;
    });
    return Object.entries(counts).map(([group, value]) => ({ group, value }));
  }, [transactions]);

  if (loading) return <div style={{ padding: '2rem' }}><Loading small description="Loading CEO Dashboard…" /></div>;
  if (error) return <div style={{ padding: '1rem' }}><InlineNotification kind="error" title="Data error" subtitle={error} hideCloseButton /></div>;

  const chartTheme = theme === 'g100' ? 'g100' : 'white';

  return (
    <div className="jbs-page-content">
      {/* ── Page Header ── */}
      <div style={PAGE_HEADER}>
        <h2 style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--cds-text-primary, #f4f4f4)', margin: 0 }}>
          CEO Dashboard
        </h2>
        <p style={{ fontSize: '0.8rem', color: 'var(--cds-text-secondary, #c6c6c6)', marginTop: '0.25rem' }}>
          Strategic Overview — Fleet, Financial &amp; Risk Summary
        </p>
      </div>

      {/* ── Row 1 KPIs ── */}
      <Grid>
        <Column sm={4} md={4} lg={4}>
          <KPITile
            title="Fleet Uptime (24h)"
            value={`${kpis.avgUptime}`}
            unit="%"
            variant={Number(kpis.avgUptime) >= 95 ? 'success' : Number(kpis.avgUptime) >= 85 ? 'warning' : 'critical'}
            subtitle="Avg across all active terminals"
          />
        </Column>
        <Column sm={4} md={4} lg={4}>
          <KPITile
            title="Total Transactions"
            value={kpis.totalTx.toLocaleString()}
            variant="default"
            subtitle="All transaction records loaded"
          />
        </Column>
        <Column sm={4} md={4} lg={4}>
          <KPITile
            title="Net Cash Position"
            value={Math.round(kpis.netCash).toLocaleString()}
            unit="JOD"
            variant="default"
            subtitle="Sum of all cassette balances"
          />
        </Column>
        <Column sm={4} md={4} lg={4}>
          <KPITile
            title="P1 Open Incidents"
            value={kpis.p1Open}
            variant={kpis.p1Open === 0 ? 'success' : 'critical'}
            subtitle="Critical unresolved tickets"
            lowerIsBetter
          />
        </Column>
      </Grid>

      <div style={{ marginTop: '1.25rem' }} />

      {/* ── Row 2 KPIs ── */}
      <Grid>
        <Column sm={4} md={4} lg={4}>
          <KPITile
            title="Active Terminals"
            value={`${kpis.activeTerminals} / ${kpis.totalTerminals}`}
            variant={kpis.activeTerminals === kpis.totalTerminals ? 'success' : 'warning'}
            subtitle="In Service vs total fleet"
          />
        </Column>
        <Column sm={4} md={4} lg={4}>
          <KPITile
            title="Transaction Approval Rate"
            value={`${kpis.approvalRate}`}
            unit="%"
            variant={Number(kpis.approvalRate) >= 95 ? 'success' : Number(kpis.approvalRate) >= 85 ? 'warning' : 'critical'}
            subtitle="Approved / total transactions"
          />
        </Column>
        <Column sm={4} md={4} lg={4}>
          <KPITile
            title="High-Risk Fraud Events"
            value={kpis.fraudHigh}
            variant={kpis.fraudHigh === 0 ? 'success' : kpis.fraudHigh <= 5 ? 'warning' : 'critical'}
            subtitle="Fraud score ≥ 90"
            lowerIsBetter
          />
        </Column>
      </Grid>

      <div style={{ marginTop: '1.5rem' }} />

      {/* ── Row 3 Charts ── */}
      <Grid>
        <Column sm={4} md={8} lg={8}>
          <Tile>
            <p className="jbs-chart-title">Fleet Uptime by City (24h)</p>
            <p style={{ fontSize: '0.75rem', color: 'var(--cds-text-helper, #8d8d8d)', marginBottom: '0.75rem', marginTop: '-0.5rem' }}>
              Average uptime % per city · sorted worst → best
            </p>
            <SimpleBarChart
              data={uptimeByCity}
              options={{
                title: '',
                axes: {
                  left: { mapsTo: 'value', title: 'Uptime %', domain: [70, 100], ticks: { formatter: (v) => `${v}%` } },
                  bottom: { mapsTo: 'key', scaleType: 'labels' },
                },
                height: '280px',
                theme: chartTheme,
                color: { scale: { 'Uptime %': TEAL_500 } },
                toolbar: { enabled: false },
                legend: { enabled: false },
                grid: { x: { enabled: false }, y: { enabled: true } },
              }}
            />
          </Tile>
        </Column>
        <Column sm={4} md={4} lg={4}>
          <Tile>
            <p className="jbs-chart-title">Transaction Status Breakdown</p>
            <p style={{ fontSize: '0.75rem', color: 'var(--cds-text-helper, #8d8d8d)', marginBottom: '0.75rem', marginTop: '-0.5rem' }}>
              Distribution of approval outcomes
            </p>
            <DonutChart
              data={txStatusData}
              options={{
                title: '',
                height: '280px',
                theme: chartTheme,
                donut: { center: { label: 'Transactions' } },
                color: { scale: TX_STATUS_COLORS },
                toolbar: { enabled: false },
                legend: { alignment: 'center' },
              }}
            />
          </Tile>
        </Column>
      </Grid>

      <div style={{ marginBottom: '2rem' }} />
    </div>
  );
}
