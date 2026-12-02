import React, { useMemo, useState, useRef, useEffect } from 'react';
import { Grid, Column, Tile, Tag, DataTable, TableContainer, Table, TableHead, TableRow, TableHeader, TableBody, TableCell, Pagination, Button } from '@carbon/react';
import { ChevronDown, ChevronUp } from '@carbon/icons-react';
import { SimpleBarChart, DonutChart } from '@carbon/charts-react';
import { useATMData } from '../hooks/useATMData';
import KPITile from '../components/KPITile';
import ChartFilterChip from '../components/ChartFilterChip';
import InlineDetailPanel from '../components/InlineDetailPanel';
import EmailComposerModal from '../components/EmailComposerModal';
import { computeTrendWindows } from '../hooks/useTrend';
import '@carbon/charts-react/styles.css';
import { TEAL_500, CATEGORICAL, SLA_COLORS } from '../styles/chartPalette';

const PRIORITY_COLOR = { 'P1 - Critical': '#da1e28', 'P2 - High': '#ff832b', 'P3 - Medium': '#f1c21b', 'P4 - Low': '#49B3B2' };

// Must be declared BEFORE incidentDetailFields() references them
const PRIORITY_TAG = { 'P1 - Critical': 'red', 'P2 - High': 'magenta', 'P3 - Medium': 'yellow' };
const STATUS_TAG = { Resolved: 'green', 'In Progress': 'blue', Open: 'gray', Dispatched: 'teal', Escalated: 'red' };

function incidentDetailFields(row) {
  return [
    { label: 'Ticket ID',          value: row.Ticket_ID },
    { label: 'Created UTC',        value: row.Created_UTC },
    { label: 'Resolved UTC',       value: row.Resolved_UTC },
    { label: 'Terminal ID',        value: row.Terminal_ID },
    { label: 'Category',           value: row.Category },
    { label: 'Sub-Category',       value: row.Sub_Category },
    { label: 'Priority',           value: row.Priority,
      type: `tag:${PRIORITY_TAG[row.Priority] || 'gray'}` },
    { label: 'Status',             value: row.Ticket_Status,
      type: `tag:${STATUS_TAG[row.Ticket_Status] || 'gray'}` },
    { label: 'Assigned Group',     value: row.Assigned_Group },
    { label: 'Assigned Tech',      value: row.Assigned_Technician },
    { label: 'SLA Target (min)',   value: row.SLA_Target_Mins },
    { label: 'Actual Res. (min)',  value: row.Actual_Resolution_Mins },
    { label: 'SLA Breached',       value: row.SLA_Breached,
      type: row.SLA_Breached === 'YES' ? 'tag:red' : 'tag:green' },
    { label: 'Root Cause',         value: row.Root_Cause },
    { label: 'Resolution Notes',   value: row.Resolution_Notes },
  ];
}

function downloadCSV(rows, filename) {
  if (!rows.length) return;
  const headers = Object.keys(rows[0]);
  const csv = [headers.join(','), ...rows.map((r) => headers.map((h) => JSON.stringify(r[h] ?? '')).join(','))].join('\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = filename; a.click();
}

export default function IncidentsPage() {
  const { incidents } = useATMData();
  const [page, setPage] = useState(1);
  const [pageSize] = useState(10);
  const [chartFilter, setChartFilter] = useState(null);
  const [expandedId, setExpandedId] = useState(null);
  const [emailRow, setEmailRow]       = useState(null);

  const openCount = useMemo(() => incidents.filter((i) => i.Ticket_Status !== 'Resolved').length, [incidents]);
  const p1Breached = useMemo(() => incidents.filter((i) => i.SLA_Breached === 'YES' && i.Priority === 'P1 - Critical').length, [incidents]);

  const slaCompliance = useMemo(() => {
    const closed = incidents.filter((i) => i.Ticket_Status === 'Resolved');
    if (!closed.length) return 100;
    const compliant = closed.filter((i) => Number(i.Actual_Resolution_Mins) <= Number(i.SLA_Target_Mins)).length;
    return ((compliant / closed.length) * 100).toFixed(1);
  }, [incidents]);

  const groupBarData = useMemo(() => {
    const counts = {};
    incidents.forEach((i) => { const g = i.Assigned_Group || 'Unknown'; counts[g] = (counts[g] || 0) + 1; });
    return Object.entries(counts).map(([key, value]) => ({ group: 'Incidents', key, value }));
  }, [incidents]);

  const slaDonutData = useMemo(() => {
    const breached = incidents.filter((i) => i.SLA_Breached === 'YES').length;
    const ok = incidents.length - breached;
    return [{ group: 'SLA Met', value: ok }, { group: 'SLA Breached', value: breached }];
  }, [incidents]);

  const groupBarRef = useRef(null);

  useEffect(() => {
    const chart = groupBarRef.current?.chart;
    if (!chart) return;
    const handler = (evt) => {
      const key = evt?.detail?.datum?.key;
      if (key) { setChartFilter(key); setPage(1); }
    };
    chart.services.events.addEventListener('bar-click', handler);
    return () => chart.services.events.removeEventListener('bar-click', handler);
  }, []);

  const groupBarOptions = {
    title: '', axes: { left: { mapsTo: 'value' }, bottom: { mapsTo: 'key', scaleType: 'labels' } },
    height: '260px', theme: 'g100',
    color: { scale: { Incidents: TEAL_500 } },
  };

  const headers = [
    { key: 'Ticket_ID', header: 'Ticket ID' },
    { key: 'Terminal_ID', header: 'Terminal' },
    { key: 'Category', header: 'Category' },
    { key: 'Priority', header: 'Priority' },
    { key: 'Ticket_Status', header: 'Status' },
    { key: 'SLA_Breached', header: 'SLA Breached' },
    { key: 'Created_UTC', header: 'Created' },
  ];

  const filteredIncidents = useMemo(() => {
    if (!chartFilter) return incidents;
    return incidents.filter((i) => (i.Assigned_Group || 'Unknown') === chartFilter);
  }, [incidents, chartFilter]);

  const paged = filteredIncidents.slice((page - 1) * pageSize, page * pageSize);

  const openTrend     = useMemo(() => computeTrendWindows(incidents, (rows) => rows.filter((i) => i.Ticket_Status !== 'Resolved').length, 'Created_UTC'), [incidents]);
  const slaTrend      = useMemo(() => computeTrendWindows(incidents, (rows) => { const c = rows.filter((i) => i.Ticket_Status === 'Resolved'); if (!c.length) return 100; return (c.filter((i) => Number(i.Actual_Resolution_Mins) <= Number(i.SLA_Target_Mins)).length / c.length) * 100; }, 'Created_UTC'), [incidents]);
  const p1BreachTrend = useMemo(() => computeTrendWindows(incidents, (rows) => rows.filter((i) => i.SLA_Breached === 'YES' && i.Priority === 'P1 - Critical').length, 'Created_UTC'), [incidents]);

  return (
    <div className="jbs-page-content">
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '1rem' }}>
        <Button kind="ghost" size="sm" onClick={() => downloadCSV(incidents, 'incidents.csv')}>Export CSV</Button>
      </div>

      <Grid>
        <Column sm={4} md={4} lg={4}><KPITile title="Open Incidents" value={openCount} variant={openCount > 0 ? 'warning' : 'success'} previousValue={openTrend.previous} lowerIsBetter /></Column>
        <Column sm={4} md={4} lg={4}><KPITile title="SLA Compliance" value={slaCompliance} unit="%" variant={slaCompliance >= 95 ? 'success' : 'warning'} previousValue={slaTrend.previous} /></Column>
        <Column sm={4} md={4} lg={4}><KPITile title="P1 SLA Breaches" value={p1Breached} variant={p1Breached > 0 ? 'critical' : 'success'} previousValue={p1BreachTrend.previous} lowerIsBetter /></Column>
      </Grid>

      <div style={{ marginTop: '1.5rem' }} />

      <Grid>
        <Column sm={4} md={8} lg={8}>
          <Tile>
            <p className="jbs-chart-title">Incidents by Assigned Group</p>
            <p className="text-xs mb-2" style={{ color: '#8d8d8d' }}>Click a bar to filter the table</p>
            <SimpleBarChart
              ref={groupBarRef}
              data={groupBarData}
              options={groupBarOptions}
            />
          </Tile>
        </Column>
        <Column sm={4} md={4} lg={4}>
          <Tile>
            <p className="jbs-chart-title">SLA Compliance</p>
            <DonutChart
              data={slaDonutData}
              options={{ title: '', height: '260px', theme: 'g100', resizable: true, color: { scale: SLA_COLORS } }}
            />
          </Tile>
        </Column>
      </Grid>

      <div style={{ marginTop: '1.5rem' }} />

      <ChartFilterChip label="Group filter" value={chartFilter} onClear={() => { setChartFilter(null); setPage(1); }} />

      <DataTable rows={paged.map((r, i) => ({ ...r, id: r.Ticket_ID || String(i) }))} headers={headers} size="sm">
        {({ rows, headers, getTableProps, getHeaderProps, getRowProps, getTableContainerProps }) => (
          <TableContainer title="Incident Tickets" {...getTableContainerProps()}>
            <Table {...getTableProps()}>
              <TableHead>
                <TableRow>
                  <TableHeader style={{ width: '2.5rem' }} />
                  {headers.map((h) => <TableHeader {...getHeaderProps({ header: h })} key={h.key}>{h.header}</TableHeader>)}
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((row) => {
                  const originalRow = paged.find((r, i) => (r.Ticket_ID || String(i)) === row.id);
                  if (!originalRow) return null;
                  const isExpanded = expandedId === row.id;
                  const priColor = PRIORITY_COLOR[originalRow.Priority] || '#49B3B2';
                  return (
                    <React.Fragment key={row.id}>
                      <TableRow
                        {...getRowProps({ row })}
                        style={{
                          cursor: 'pointer',
                          background: isExpanded ? '#0d1a1a' : undefined,
                          borderLeft: `3px solid ${isExpanded ? priColor : 'transparent'}`,
                        }}
                        onClick={() => setExpandedId(isExpanded ? null : row.id)}
                      >
                        <TableCell style={{ width: '2.5rem', paddingRight: 0 }}>
                          <span style={{ color: priColor, display: 'flex', alignItems: 'center' }}>
                            {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                          </span>
                        </TableCell>
                        {row.cells.map((cell) => (
                          <TableCell key={cell.id}>
                            {cell.info.header === 'Priority' ? (
                              <Tag type={PRIORITY_TAG[cell.value] || 'gray'} size="sm">{cell.value}</Tag>
                            ) : cell.info.header === 'Ticket_Status' || cell.info.header === 'Status' ? (
                              <Tag type={STATUS_TAG[cell.value] || 'gray'} size="sm">{cell.value}</Tag>
                            ) : cell.info.header === 'SLA Breached' ? (
                              cell.value === 'YES' ? <Tag type="red" size="sm">BREACHED</Tag> : <Tag type="green" size="sm">OK</Tag>
                            ) : cell.value}
                          </TableCell>
                        ))}
                      </TableRow>
                      {isExpanded && (
                        <tr>
                          <td colSpan={headers.length + 1} style={{ padding: 0 }}>
                            <InlineDetailPanel fields={incidentDetailFields(originalRow)} accentColor={priColor} />
                            {/* Email Support button — shown for all open/escalated tickets */}
                            {originalRow.Ticket_Status !== 'Resolved' && (
                              <div style={{ padding: '6px 12px 10px' }}>
                                <button
                                  onClick={() => setEmailRow(originalRow)}
                                  style={{
                                    display: 'inline-flex', alignItems: 'center', gap: '6px',
                                    padding: '5px 14px', borderRadius: '4px',
                                    background: 'rgba(218,30,40,0.12)', border: '1px solid rgba(218,30,40,0.35)',
                                    color: '#ff8389', fontSize: '0.78rem', fontWeight: 600,
                                    cursor: 'pointer', fontFamily: 'inherit', transition: 'all 0.15s',
                                  }}
                                  onMouseEnter={e => { e.currentTarget.style.background = 'rgba(218,30,40,0.22)'; }}
                                  onMouseLeave={e => { e.currentTarget.style.background = 'rgba(218,30,40,0.12)'; }}
                                >
                                  ✉ Email Support Team
                                </button>
                              </div>
                            )}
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
      <Pagination totalItems={filteredIncidents.length} pageSize={pageSize} page={page} pageSizes={[10, 25]} onChange={({ page: p }) => { setPage(p); setExpandedId(null); }} />

      {emailRow && (
        <EmailComposerModal
          open={!!emailRow}
          onClose={() => setEmailRow(null)}
          type="sla"
          terminalId={emailRow.Terminal_ID || ''}
          siteLocation={emailRow.Site_Location || ''}
          issue={emailRow.Root_Cause || emailRow.Category || 'incident'}
          ticketId={emailRow.Ticket_ID || ''}
          priority={emailRow.Priority || ''}
        />
      )}
    </div>
  );
}
