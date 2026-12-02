import React, { useMemo } from 'react';
import { Grid, Column, Tile, Loading, InlineNotification, DataTable, TableContainer, Table, TableHead, TableRow, TableHeader, TableBody, TableCell } from '@carbon/react';
import { SimpleBarChart, PieChart } from '@carbon/charts-react';
import { useATMData } from '../hooks/useATMData';
import KPITile from '../components/KPITile';
import '@carbon/charts-react/styles.css';
import { TEAL_500, CATEGORICAL } from '../styles/chartPalette';

const PAGE_HEADER = {
  padding: '1.5rem 1rem 0.5rem',
  borderBottom: '1px solid rgba(73,179,178,0.14)',
  marginBottom: '1.5rem',
};

export default function CTODashboard({ theme = 'g100' }) {
  const { telemetry, softwareInventory, securityEvents, loading, error } = useATMData();

  // ── KPI computations ─────────────────────────────────────────────────────
  const kpis = useMemo(() => {
    // Latest telemetry per terminal
    const latestMap = {};
    telemetry.forEach((e) => {
      const id = e.Terminal_ID;
      if (!latestMap[id] || new Date(e.Timestamp_UTC) > new Date(latestMap[id].Timestamp_UTC)) latestMap[id] = e;
    });

    // Avg device uptime
    const uptimeValues = Object.values(latestMap).map((e) => Number(e.Uptime_Pct_24h) * 100).filter((v) => !isNaN(v));
    const avgUptime = uptimeValues.length ? (uptimeValues.reduce((a, b) => a + b, 0) / uptimeValues.length).toFixed(1) : 0;

    // Encryption failures — security events with encryption-related threat category
    const encryptionFailures = securityEvents.filter((e) =>
      (e.Threat_Category || '').toLowerCase().includes('encrypt') ||
      (e.Security_Module || '').toLowerCase().includes('encrypt')
    ).length;

    // Patch compliance
    const compliant = softwareInventory.filter((s) => (s.Patch_Status || '').toLowerCase() === 'compliant').length;
    const patchCompliance = softwareInventory.length ? ((compliant / softwareInventory.length) * 100).toFixed(1) : 0;

    // XFS critical codes
    const xfsCritical = telemetry.filter((e) => e.Severity === 'Critical').length;

    return { avgUptime, encryptionFailures, patchCompliance, xfsCritical, latestMap };
  }, [telemetry, softwareInventory, securityEvents]);

  // ── Chart data ────────────────────────────────────────────────────────────
  // Uptime by vendor bar chart
  const vendorUptimeData = useMemo(() => {
    const vendorAgg = {};
    Object.values(kpis.latestMap).forEach((e) => {
      const vendor = e.Hardware_Vendor || 'Unknown';
      if (!vendorAgg[vendor]) vendorAgg[vendor] = { sum: 0, count: 0 };
      vendorAgg[vendor].sum += Number(e.Uptime_Pct_24h) * 100;
      vendorAgg[vendor].count += 1;
    });
    return Object.entries(vendorAgg)
      .map(([vendor, { sum, count }]) => ({ group: 'Uptime %', key: vendor, value: +(sum / count).toFixed(1) }))
      .sort((a, b) => a.value - b.value);
  }, [kpis.latestMap]);

  // Patch compliance pie
  const patchStatusData = useMemo(() => {
    const counts = {};
    softwareInventory.forEach((s) => {
      const status = s.Patch_Status || 'Unknown';
      counts[status] = (counts[status] || 0) + 1;
    });
    return Object.entries(counts).map(([group, value]) => ({ group, value }));
  }, [softwareInventory]);

  // Top 10 worst-uptime terminals
  const worstTerminals = useMemo(() => {
    return Object.values(kpis.latestMap)
      .map((e) => ({
        id: e.Terminal_ID,
        city: e.City || e.Site_Location || '—',
        uptime: (Number(e.Uptime_Pct_24h) * 100).toFixed(1),
        state: e.Operational_State || '—',
        lastEvent: e.Timestamp_UTC ? e.Timestamp_UTC.slice(0, 16).replace('T', ' ') : '—',
      }))
      .sort((a, b) => Number(a.uptime) - Number(b.uptime))
      .slice(0, 10);
  }, [kpis.latestMap]);

  if (loading) return <div style={{ padding: '2rem' }}><Loading small description="Loading CTO Dashboard…" /></div>;
  if (error) return <div style={{ padding: '1rem' }}><InlineNotification kind="error" title="Data error" subtitle={error} hideCloseButton /></div>;

  const chartTheme = theme === 'g100' ? 'g100' : 'white';

  const tableHeaders = [
    { key: 'id', header: 'Terminal ID' },
    { key: 'city', header: 'City' },
    { key: 'uptime', header: 'Uptime %' },
    { key: 'state', header: 'State' },
    { key: 'lastEvent', header: 'Last Event (UTC)' },
  ];

  return (
    <div className="jbs-page-content">
      {/* ── Page Header ── */}
      <div style={PAGE_HEADER}>
        <h2 style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--cds-text-primary, #f4f4f4)', margin: 0 }}>
          CTO / CIO Dashboard
        </h2>
        <p style={{ fontSize: '0.8rem', color: 'var(--cds-text-secondary, #c6c6c6)', marginTop: '0.25rem' }}>
          Technology Health — Device Reliability, Patch Compliance &amp; Security Posture
        </p>
      </div>

      {/* ── Row 1 KPIs ── */}
      <Grid>
        <Column sm={4} md={4} lg={4}>
          <KPITile
            title="Avg Device Uptime (24h)"
            value={`${kpis.avgUptime}`}
            unit="%"
            variant={Number(kpis.avgUptime) >= 95 ? 'success' : Number(kpis.avgUptime) >= 85 ? 'warning' : 'critical'}
            subtitle="Mean across all terminals"
          />
        </Column>
        <Column sm={4} md={4} lg={4}>
          <KPITile
            title="Encryption Failures"
            value={kpis.encryptionFailures}
            variant={kpis.encryptionFailures === 0 ? 'success' : kpis.encryptionFailures <= 3 ? 'warning' : 'critical'}
            subtitle="Encryption-related security events"
            lowerIsBetter
          />
        </Column>
        <Column sm={4} md={4} lg={4}>
          <KPITile
            title="Patch Compliance"
            value={`${kpis.patchCompliance}`}
            unit="%"
            variant={Number(kpis.patchCompliance) >= 90 ? 'success' : Number(kpis.patchCompliance) >= 70 ? 'warning' : 'critical'}
            subtitle="Terminals with compliant patch status"
          />
        </Column>
        <Column sm={4} md={4} lg={4}>
          <KPITile
            title="XFS Critical Events"
            value={kpis.xfsCritical}
            variant={kpis.xfsCritical === 0 ? 'success' : kpis.xfsCritical <= 10 ? 'warning' : 'critical'}
            subtitle="Telemetry events with Critical severity"
            lowerIsBetter
          />
        </Column>
      </Grid>

      <div style={{ marginTop: '1.5rem' }} />

      {/* ── Row 2 Charts ── */}
      <Grid>
        <Column sm={4} md={8} lg={8}>
          <Tile>
            <p className="jbs-chart-title">Device Uptime by Hardware Vendor</p>
            <p style={{ fontSize: '0.75rem', color: 'var(--cds-text-helper, #8d8d8d)', marginBottom: '0.75rem', marginTop: '-0.5rem' }}>
              Average uptime % per vendor · sorted worst → best
            </p>
            <SimpleBarChart
              data={vendorUptimeData}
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
            <p className="jbs-chart-title">Software Patch Status</p>
            <p style={{ fontSize: '0.75rem', color: 'var(--cds-text-helper, #8d8d8d)', marginBottom: '0.75rem', marginTop: '-0.5rem' }}>
              Distribution across all terminals
            </p>
            <PieChart
            data={patchStatusData}
            options={{
              title: '',
              height: '280px',
              theme: chartTheme,
              toolbar: { enabled: false },
              legend: { alignment: 'center' },
              color: { scale: {
                Compliant:        TEAL_500,
                'Pending Reboot': '#f1c21b',
                'Non-Compliant':  '#da1e28',
                Unknown:          '#6f6f6f',
              } },
            }}
          />
          </Tile>
        </Column>
      </Grid>

      <div style={{ marginTop: '1.5rem' }} />

      {/* ── Row 3: Worst-performing terminals table ── */}
      <Tile>
        <p className="jbs-chart-title" style={{ marginBottom: '0.75rem' }}>
          Top 10 Lowest-Uptime Terminals
        </p>
        <DataTable rows={worstTerminals.map((r) => ({ ...r, id: r.id }))} headers={tableHeaders} size="sm">
          {({ rows, headers, getTableProps, getHeaderProps, getRowProps }) => (
            <TableContainer>
              <Table {...getTableProps()}>
                <TableHead>
                  <TableRow>
                    {headers.map((h) => (
                      <TableHeader key={h.key} {...getHeaderProps({ header: h })}>{h.header}</TableHeader>
                    ))}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {rows.map((row) => (
                    <TableRow key={row.id} {...getRowProps({ row })}>
                      {row.cells.map((cell) => (
                        <TableCell key={cell.id}>
                          {cell.info.header === 'uptime'
                            ? <span style={{ color: Number(cell.value) < 90 ? '#da1e28' : Number(cell.value) < 95 ? '#f1c21b' : '#24a148', fontWeight: 600 }}>{cell.value}%</span>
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
      </Tile>

      <div style={{ marginBottom: '2rem' }} />
    </div>
  );
}
