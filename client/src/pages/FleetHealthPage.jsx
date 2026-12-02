import React, { useMemo, useState } from 'react';
import { Grid, Column, Tile, Tag, DataTable, TableContainer, Table, TableHead, TableRow, TableHeader, TableBody, TableCell, TableToolbar, TableToolbarContent, TableToolbarSearch, Pagination, Button } from '@carbon/react';
import { ChevronDown, ChevronUp } from '@carbon/icons-react';
import { SimpleBarChart, PieChart } from '@carbon/charts-react';
import { useATMData } from '../hooks/useATMData';
import KPITile from '../components/KPITile';
import ChartFilterChip from '../components/ChartFilterChip';
import InlineDetailPanel from '../components/InlineDetailPanel';
import { computeTrendWindows } from '../hooks/useTrend';
import '@carbon/charts-react/styles.css';
import { TEAL_500, CATEGORICAL } from '../styles/chartPalette';

const SEVERITY_TAG = { Critical: 'red', Warning: 'yellow', Info: 'blue' };

function downloadCSV(rows, filename) {
  if (!rows.length) return;
  const headers = Object.keys(rows[0]);
  const csv = [headers.join(','), ...rows.map((r) => headers.map((h) => JSON.stringify(r[h] ?? '')).join(','))].join('\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = filename; a.click();
}

/** Build the field list for a telemetry event inline panel */
function telemetryFields(row) {
  return [
    { label: 'Event ID',           value: row.Event_ID },
    { label: 'Timestamp UTC',      value: row.Timestamp_UTC },
    { label: 'Terminal ID',        value: row.Terminal_ID },
    { label: 'Hardware Vendor',    value: row.Hardware_Vendor },
    { label: 'ATM Model',          value: row.ATM_Model },
    { label: 'Component / Module', value: row.Component_Module },
    { label: 'XFS Status Code',    value: row.XFS_Status_Code },
    { label: 'Error Description',  value: row.Error_Description },
    { label: 'Severity',           value: row.Severity,           type: `tag:${SEVERITY_TAG[row.Severity] || 'gray'}` },
    { label: 'Operational State',  value: row.Operational_State },
    { label: '24h Uptime',         value: row.Uptime_Pct_24h != null ? (Number(row.Uptime_Pct_24h) * 100).toFixed(1) + '%' : '—', type: 'pct' },
    { label: 'Fault Recurrence',   value: row.Fault_Recurrence_Count },
    { label: 'Parts Needed',       value: row.Parts_Required },
    { label: 'Dispatch Status',    value: row.Dispatch_Status },
    { label: 'City',               value: row.City },
  ];
}

export default function FleetHealthPage() {
  const { endpoints, telemetry } = useATMData();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState('');
  const [severityFilter, setSeverityFilter] = useState('All');
  const [chartFilter, setChartFilter] = useState(null);
  const [expandedId, setExpandedId] = useState(null);

  const criticalTrend = useMemo(() => computeTrendWindows(telemetry, (rows) => rows.filter((e) => e.Severity === 'Critical').length, 'Timestamp_UTC'), [telemetry]);
  const warningTrend  = useMemo(() => computeTrendWindows(telemetry, (rows) => rows.filter((e) => e.Severity === 'Warning').length,  'Timestamp_UTC'), [telemetry]);

  const terminalCityMap = useMemo(() => {
    const map = {};
    endpoints.forEach((e) => { if (e.Endpoint_ID && e.City) map[e.Endpoint_ID] = e.City; });
    return map;
  }, [endpoints]);

  const uptimeData = useMemo(() => {
    const latestMap = {};
    telemetry.forEach((e) => {
      const id = e.Terminal_ID;
      if (!latestMap[id] || new Date(e.Timestamp_UTC) > new Date(latestMap[id].Timestamp_UTC)) latestMap[id] = e;
    });
    const cityAgg = {};
    Object.values(latestMap).forEach((e) => {
      const city = terminalCityMap[e.Terminal_ID] || 'Unknown';
      if (!cityAgg[city]) cityAgg[city] = { sum: 0, count: 0 };
      cityAgg[city].sum   += Number(e.Uptime_Pct_24h) * 100;
      cityAgg[city].count += 1;
    });
    return Object.entries(cityAgg)
      .map(([city, { sum, count }]) => ({ group: 'Uptime %', key: city, value: +(sum / count).toFixed(1) }))
      .sort((a, b) => a.value - b.value);
  }, [telemetry, terminalCityMap]);

  const vendorData = useMemo(() => {
    const counts = {};
    telemetry.forEach((e) => { const v = e.Hardware_Vendor || 'Unknown'; counts[v] = (counts[v] || 0) + 1; });
    return Object.entries(counts).map(([group, value]) => ({ group, value }));
  }, [telemetry]);

  const filteredRows = useMemo(() => {
    return telemetry
      .filter((e) => severityFilter === 'All' || e.Severity === severityFilter)
      .filter((e) => !chartFilter || (e.Hardware_Vendor || 'Unknown') === chartFilter)
      .filter((e) => !search || JSON.stringify(e).toLowerCase().includes(search.toLowerCase()))
      .sort((a, b) => new Date(b.Timestamp_UTC) - new Date(a.Timestamp_UTC));
  }, [telemetry, severityFilter, chartFilter, search]);

  const paged = filteredRows.slice((page - 1) * pageSize, page * pageSize);

  const headers = [
    { key: 'Timestamp_UTC',   header: 'Timestamp (UTC)' },
    { key: 'Terminal_ID',     header: 'Terminal' },
    { key: 'Component_Module',header: 'Component' },
    { key: 'XFS_Status_Code', header: 'XFS Code' },
    { key: 'Severity',        header: 'Severity' },
    { key: 'Operational_State',header: 'State' },
  ];

  const criticalCount = telemetry.filter((e) => e.Severity === 'Critical').length;
  const warningCount  = telemetry.filter((e) => e.Severity === 'Warning').length;
  const infoCount     = telemetry.filter((e) => e.Severity === 'Info').length;

  const SEV_CONFIG = {
    All:      { color: '#49B3B2', bg: 'rgba(73,179,178,0.14)',   count: telemetry.length },
    Critical: { color: '#da1e28', bg: 'rgba(218,30,40,0.14)',    count: criticalCount },
    Warning:  { color: '#f1c21b', bg: 'rgba(241,194,27,0.14)',   count: warningCount },
    Info:     { color: '#8CE6E5', bg: 'rgba(140,230,229,0.14)',  count: infoCount },
  };

  const vendorChartOptions = {
    title: '', height: '260px', theme: 'g100', resizable: true,
    events: {
      'pie-slice-click': (evt) => {
        const group = evt?.detail?.datum?.data?.group;
        if (group) { setChartFilter(group); setPage(1); }
      },
    },
  };

  function toggleRow(id) { setExpandedId((prev) => (prev === id ? null : id)); }

  return (
    <div className="jbs-page-content">
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '1rem' }}>
        <Button kind="ghost" size="sm" onClick={() => downloadCSV(filteredRows, 'fleet_telemetry.csv')}>Export CSV</Button>
      </div>

      <Grid>
        <Column sm={4} md={4} lg={4}><KPITile title="Total Events" value={telemetry.length} subtitle="All telemetry events" /></Column>
        <Column sm={4} md={4} lg={4}><KPITile title="Critical Events" value={criticalCount} variant="critical" subtitle="Requires immediate attention" previousValue={criticalTrend.previous} lowerIsBetter /></Column>
        <Column sm={4} md={4} lg={4}><KPITile title="Warning Events" value={warningCount} variant="warning" subtitle="Degraded state events" previousValue={warningTrend.previous} lowerIsBetter /></Column>
      </Grid>

      <div style={{ marginTop: '1.5rem' }} />

      <Grid>
        <Column sm={4} md={8} lg={8}>
          <Tile>
            <p className="jbs-chart-title">Avg Terminal Uptime % by City (24h)</p>
            <p style={{ fontSize: '0.75rem', color: 'var(--cds-text-helper, #8d8d8d)', marginBottom: '0.75rem', marginTop: '-0.5rem' }}>
              Average across terminals per city · sorted worst → best
            </p>
            <SimpleBarChart
              data={uptimeData}
              options={{
                title: '',
                axes: {
                  left: { mapsTo: 'value', title: 'Uptime %', domain: [75, 100], ticks: { formatter: (v) => `${v}%` } },
                  bottom: { mapsTo: 'key', scaleType: 'labels' },
                },
                height: '260px',
                theme: 'g100',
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
            <p className="jbs-chart-title">Events by Vendor</p>
            <p className="text-xs mb-3" style={{ color: '#8d8d8d' }}>Click a slice to filter the table</p>
            <PieChart data={vendorData} options={{ ...vendorChartOptions, color: { scale: Object.fromEntries(vendorData.map((d, i) => [d.group, CATEGORICAL[i % CATEGORICAL.length]])) } }} />
          </Tile>
        </Column>
      </Grid>

      <div style={{ marginTop: '1.5rem' }} />

      {/* Severity filter buttons */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '0.75rem', flexWrap: 'wrap' }}>
        <span style={{ fontSize: '0.65rem', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#6f6f6f', marginRight: '4px' }}>
          Severity
        </span>
        {['All', 'Critical', 'Warning', 'Info'].map((s) => {
          const cfg = SEV_CONFIG[s];
          const isActive = severityFilter === s;
          return (
            <button
              key={s}
              onClick={() => { setSeverityFilter(s); setPage(1); setExpandedId(null); }}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: '5px',
                height: '28px', padding: '0 10px', borderRadius: '14px',
                fontSize: '0.75rem', fontWeight: isActive ? 600 : 400, fontFamily: 'inherit',
                cursor: 'pointer',
                border: `1px solid ${isActive ? cfg.color : 'rgba(255,255,255,0.08)'}`,
                background: isActive ? cfg.bg : '#252525',
                color: isActive ? cfg.color : '#8d8d8d',
                transition: 'all 0.15s', letterSpacing: '0.01em', whiteSpace: 'nowrap',
              }}
              onMouseEnter={e => { if (!isActive) { e.currentTarget.style.borderColor = cfg.color; e.currentTarget.style.color = cfg.color; e.currentTarget.style.background = cfg.bg; } }}
              onMouseLeave={e => { if (!isActive) { e.currentTarget.style.borderColor = 'rgba(255,255,255,0.08)'; e.currentTarget.style.color = '#8d8d8d'; e.currentTarget.style.background = '#252525'; } }}
            >
              {s}
              <span style={{
                display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                minWidth: '18px', height: '16px', borderRadius: '8px',
                fontSize: '0.6rem', fontWeight: 700, padding: '0 4px',
                background: isActive ? cfg.color : '#3d3d3d', color: '#fff', transition: 'background 0.15s',
              }}>
                {cfg.count.toLocaleString()}
              </span>
            </button>
          );
        })}
      </div>

      <ChartFilterChip label="Vendor filter" value={chartFilter} onClear={() => { setChartFilter(null); setPage(1); setExpandedId(null); }} />

      <DataTable rows={paged.map((r, i) => ({ ...r, id: r.Event_ID || String(i) }))} headers={headers} isSortable>
        {({ rows, headers, getTableProps, getHeaderProps, getRowProps, getToolbarProps, getTableContainerProps }) => (
          <TableContainer title="Telemetry Events" {...getTableContainerProps()}>
            <TableToolbar {...getToolbarProps()}>
              <TableToolbarContent>
                <TableToolbarSearch value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); setExpandedId(null); }} />
              </TableToolbarContent>
            </TableToolbar>
            <Table {...getTableProps()} size="sm">
              <TableHead>
                <TableRow>
                  {/* Expand toggle header cell */}
                  <TableHeader style={{ width: '2.5rem' }} />
                  {headers.map((h) => <TableHeader {...getHeaderProps({ header: h })} key={h.key}>{h.header}</TableHeader>)}
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((row) => {
                  const originalRow = paged.find((r, i) => (r.Event_ID || String(i)) === row.id);
                  if (!originalRow) return null;
                  const isExpanded = expandedId === row.id;
                  const sevColor = SEV_CONFIG[originalRow.Severity]?.color || '#49B3B2';
                  return (
                    <React.Fragment key={row.id}>
                      <TableRow
                        {...getRowProps({ row })}
                        style={{
                          cursor: 'pointer',
                          background: isExpanded ? '#0d1a1a' : undefined,
                          borderLeft: `3px solid ${isExpanded ? sevColor : 'transparent'}`,
                        }}
                        onClick={() => toggleRow(row.id)}
                      >
                        {/* Expand toggle cell */}
                        <TableCell style={{ width: '2.5rem', paddingRight: 0 }}>
                          <span style={{ color: sevColor, display: 'flex', alignItems: 'center' }}>
                            {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                          </span>
                        </TableCell>
                        {row.cells.map((cell) => (
                          <TableCell key={cell.id}>
                            {cell.info.header === 'Severity' ? (
                              <Tag type={SEVERITY_TAG[cell.value] || 'gray'} size="sm">{cell.value}</Tag>
                            ) : cell.value}
                          </TableCell>
                        ))}
                      </TableRow>
                      {isExpanded && (
                        <tr>
                          <td colSpan={headers.length + 1} style={{ padding: 0 }}>
                            <InlineDetailPanel fields={telemetryFields(originalRow)} accentColor={sevColor} />
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </DataTable>
      <Pagination
        totalItems={filteredRows.length} pageSize={pageSize} page={page}
        pageSizes={[10, 25, 50]}
        onChange={({ page: p, pageSize: ps }) => { setPage(p); setPageSize(ps); setExpandedId(null); }}
      />
    </div>
  );
}
