import React, { useMemo, useState, useRef, useEffect } from 'react';
import { Grid, Column, Tile, Tag, DataTable, TableContainer, Table, TableHead, TableRow, TableHeader, TableBody, TableCell, Pagination, Button } from '@carbon/react';
import { ChevronDown, ChevronUp, Warning } from '@carbon/icons-react';
import { SimpleBarChart } from '@carbon/charts-react';
import { useATMData } from '../hooks/useATMData';
import KPITile from '../components/KPITile';
import ChartFilterChip from '../components/ChartFilterChip';
import InlineDetailPanel from '../components/InlineDetailPanel';
import { computeTrendWindows } from '../hooks/useTrend';
import '@carbon/charts-react/styles.css';
import { TEAL_500, SEV_COLORS, CATEGORICAL } from '../styles/chartPalette';

const SEV_TAG = { Critical: 'red', High: 'magenta', Medium: 'yellow', Info: 'teal' };
const SEV_COLOR = { Critical: '#da1e28', High: '#d02670', Medium: '#f1c21b', Info: '#8CE6E5' };
const ACTION_TAG = {
  'Terminal_Shutdown + Camera_Triggered': 'red',
  'Blocked (Zero Trust Policy)': 'magenta',
  'Blocked (Least Privilege)': 'magenta',
  'Boot_Authorized (TLS)': 'green',
  'Blocked + Alert Dispatched': 'red',
  'Alerted + Account Locked': 'yellow',
  'Blocked (Sandboxed)': 'magenta',
  Completed: 'green',
};

// ── Inline expanded detail — field builder for SecurityEventDetail ────────────
function securityEventFields(event) {
  return [
    { label: 'Security Event ID',      value: event.Security_Event_ID },
    { label: 'Timestamp UTC',          value: event.Timestamp_UTC },
    { label: 'Terminal ID',            value: event.Terminal_ID },
    { label: 'Security Module',        value: event.Security_Module },
    { label: 'Threat Category',        value: event.Threat_Category },
    { label: 'Severity',               value: event.Severity,
      type: `tag:${SEV_TAG[event.Severity] || 'gray'}` },
    { label: 'Process or Object',      value: event.Process_or_Object },
    { label: 'Policy Action',          value: event.Policy_Action,
      type: `tag:${ACTION_TAG[event.Policy_Action] || 'gray'}` },
    { label: 'HDE Encryption State',   value: event.HDE_Encryption_State },
    { label: 'Correlated Fraud Score', value: event.Correlated_Fraud_Score, type: 'score' },
    { label: 'SIEM Forwarded',         value: event.SIEM_Forwarded },
  ];
}

function downloadCSV(rows, filename) {
  if (!rows.length) return;
  const headers = Object.keys(rows[0]);
  const csv = [headers.join(','), ...rows.map((r) => headers.map((h) => JSON.stringify(r[h] ?? '')).join(','))].join('\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = filename; a.click();
}

// ── Feed mode toggle button ───────────────────────────────────────────────────
function FeedToggleBtn({ label, active, count, danger, onClick }) {
  return (
    <button
      onClick={onClick}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '0.4rem',
        padding: '4px 14px',
        borderRadius: 20,
        fontSize: '0.78rem',
        fontWeight: 600,
        cursor: 'pointer',
        border: `1px solid ${active ? (danger ? '#da1e28' : '#49B3B2') : 'rgba(73,179,178,0.14)'}`,
        background: active ? (danger ? 'rgba(218,30,40,0.18)' : 'rgba(73,179,178,0.16)') : 'rgba(73,179,178,0.05)',
        color: active ? (danger ? '#ff8389' : '#8CE6E5') : '#6d9f9f',
        lineHeight: '1.5',
        transition: 'all 0.15s',
        fontFamily: 'inherit',
      }}
    >
      {danger && <Warning size={14} />}
      {label}
      <span
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          minWidth: '18px',
          height: '18px',
          borderRadius: '50%',
          fontSize: '0.65rem',
          fontWeight: 700,
          background: active ? (danger ? '#da1e28' : '#49B3B2') : 'rgba(73,179,178,0.2)',
          color: '#ffffff',
          padding: '0 4px',
        }}
      >
        {count}
      </span>
    </button>
  );
}

export default function SecurityPage() {
  const { securityEvents, softwareInventory } = useATMData();
  const [page, setPage] = useState(1);
  const [pageSize] = useState(10);
  const [chartFilter, setChartFilter] = useState(null);
  const [expandedId, setExpandedId] = useState(null);
  const [feedMode, setFeedMode] = useState('threats'); // 'threats' | 'fraud' | 'compliance'

  const criticalFraud = useMemo(() =>
    securityEvents.filter((e) => Number(e.Correlated_Fraud_Score) >= 90),
    [securityEvents]
  );

  const threatBarData = useMemo(() => {
    const counts = {};
    securityEvents.forEach((e) => { const v = e.Threat_Category || 'Other'; counts[v] = (counts[v] || 0) + 1; });
    return Object.entries(counts).map(([key, value]) => ({ group: 'Events', key, value }));
  }, [securityEvents]);

  const patchCompliant = useMemo(() =>
    softwareInventory.filter((s) => s.Deployment_Status === 'Compliant').length,
    [softwareInventory]
  );
  const tpmActive = useMemo(() =>
    softwareInventory.filter((s) => s.TPM_Status === 'TPM 2.0 Active').length,
    [softwareInventory]
  );

  const secHeaders = [
    { key: 'Timestamp_UTC', header: 'Timestamp' },
    { key: 'Terminal_ID', header: 'Terminal' },
    { key: 'Threat_Category', header: 'Threat' },
    { key: 'Severity', header: 'Severity' },
    { key: 'Correlated_Fraud_Score', header: 'Fraud Score' },
    { key: 'Policy_Action', header: 'Action Taken' },
    { key: 'HDE_Encryption_State', header: 'Encryption' },
  ];

  const swHeaders = [
    { key: 'Terminal_ID', header: 'Terminal' },
    { key: 'Model', header: 'Model' },
    { key: 'OS_Version', header: 'OS' },
    { key: 'Deployment_Status', header: 'Patch Status' },
    { key: 'TPM_Status', header: 'TPM' },
    { key: 'BIOS_Password_Managed', header: 'BIOS Managed' },
  ];

  const filteredEvents = useMemo(() => {
    if (!chartFilter) return securityEvents;
    return securityEvents.filter((e) => (e.Threat_Category || 'Other') === chartFilter);
  }, [securityEvents, chartFilter]);

  // Active dataset depends on the selected feed mode
  const activeFeed = feedMode === 'fraud' ? criticalFraud : filteredEvents;
  const pagedSec  = activeFeed.slice((page - 1) * pageSize, page * pageSize);
  const pagedSw   = softwareInventory.slice((page - 1) * pageSize, page * pageSize);

  const threatBarRef = useRef(null);

  useEffect(() => {
    const chart = threatBarRef.current?.chart;
    if (!chart) return;
    const handler = (evt) => {
      const key = evt?.detail?.datum?.key;
      if (key) { setChartFilter(key); setPage(1); }
    };
    chart.services.events.addEventListener('bar-click', handler);
    return () => chart.services.events.removeEventListener('bar-click', handler);
  }, []);

  const threatBarOptions = {
    title: '', axes: { left: { mapsTo: 'value' }, bottom: { mapsTo: 'key', scaleType: 'labels' } },
    height: '260px', theme: 'g100',
    color: { scale: { Events: TEAL_500 } },
  };

  const fraudTrend = useMemo(() => computeTrendWindows(securityEvents, (rows) => rows.filter((e) => Number(e.Correlated_Fraud_Score) >= 90).length, 'Timestamp_UTC'), [securityEvents]);

  function switchMode(mode) {
    setFeedMode(mode);
    setPage(1);
    setExpandedId(null);
  }

  return (
    <div className="jbs-page-content">
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '1rem' }}>
        <Button kind="ghost" size="sm" onClick={() => downloadCSV(securityEvents, 'security_events.csv')}>Export CSV</Button>
      </div>

      <Grid>
        <Column sm={4} md={4} lg={4}><KPITile title="Security Events" value={securityEvents.length} /></Column>
        <Column sm={4} md={4} lg={4}><KPITile title="Fraud Score ≥90" value={criticalFraud.length} variant="critical" subtitle="Requires investigation" previousValue={fraudTrend.previous} lowerIsBetter /></Column>
        <Column sm={4} md={4} lg={4}><KPITile title="Patch Compliant" value={`${patchCompliant}/${softwareInventory.length}`} variant={patchCompliant === softwareInventory.length ? 'success' : 'warning'} subtitle="Software inventory" /></Column>
        <Column sm={4} md={4} lg={4}><KPITile title="TPM 2.0 Active" value={`${tpmActive}/${softwareInventory.length}`} variant={tpmActive === softwareInventory.length ? 'success' : 'critical'} /></Column>
      </Grid>

      <div style={{ marginTop: '1.5rem' }} />

      <Grid>
        <Column sm={4} md={8} lg={16}>
          <Tile style={{ height: '100%' }}>
            <p className="jbs-chart-title">Threat Events by Category</p>
            <p className="text-xs mb-3" style={{ color: '#8d8d8d' }}>Click a bar to filter the feed</p>
            <SimpleBarChart
              ref={threatBarRef}
              data={threatBarData}
              options={threatBarOptions}
            />
          </Tile>
        </Column>
      </Grid>

      <div style={{ marginTop: '1.5rem' }} />

      {/* Feed mode toggle + threat category chip */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem', flexWrap: 'wrap' }}>
        <FeedToggleBtn
          label="Threat Event Feed"
          active={feedMode === 'threats'}
          count={filteredEvents.length}
          onClick={() => switchMode('threats')}
        />
        <FeedToggleBtn
          label="High Fraud Risk"
          active={feedMode === 'fraud'}
          count={criticalFraud.length}
          danger
          onClick={() => switchMode('fraud')}
        />
        <FeedToggleBtn
          label="Software Compliance"
          active={feedMode === 'compliance'}
          count={softwareInventory.length}
          onClick={() => switchMode('compliance')}
        />
        {feedMode === 'threats' && chartFilter && (
          <ChartFilterChip label="Threat category" value={chartFilter} onClear={() => { setChartFilter(null); setPage(1); }} />
        )}
      </div>

      {feedMode === 'compliance' ? (
        <>
          <DataTable rows={pagedSw.map((r, i) => ({ ...r, id: r.Terminal_ID || String(i) }))} headers={swHeaders} size="sm">
            {({ rows, headers, getTableProps, getHeaderProps, getRowProps, getTableContainerProps }) => (
              <TableContainer title="Software Compliance" {...getTableContainerProps()}>
                <Table {...getTableProps()}>
                  <TableHead>
                    <TableRow>
                      {headers.map((h) => <TableHeader {...getHeaderProps({ header: h })} key={h.key}>{h.header}</TableHeader>)}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {rows.map((row) => (
                      <TableRow {...getRowProps({ row })} key={row.id}>
                        {row.cells.map((cell) => (
                          <TableCell key={cell.id}>
                            {cell.info.header === 'Patch Status' ? (
                              <Tag type={cell.value === 'Compliant' ? 'green' : cell.value === 'Pending Reboot' ? 'yellow' : 'red'} size="sm">{cell.value}</Tag>
                            ) : cell.info.header === 'TPM' ? (
                              <Tag type={cell.value === 'TPM 2.0 Active' ? 'green' : 'red'} size="sm">{cell.value}</Tag>
                            ) : cell.info.header === 'BIOS Managed' ? (
                              <Tag type={cell.value === 'Yes' ? 'green' : 'red'} size="sm">{cell.value}</Tag>
                            ) : cell.value}
                          </TableCell>
                        ))}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </DataTable>
          <Pagination totalItems={softwareInventory.length} pageSize={pageSize} page={page} pageSizes={[10, 25]} onChange={({ page: p }) => setPage(p)} />
        </>
      ) : (
        <>
          <DataTable rows={pagedSec.map((r, i) => ({ ...r, id: r.Security_Event_ID || String(i) }))} headers={secHeaders} size="sm">
            {({ rows, headers, getTableProps, getHeaderProps, getRowProps, getTableContainerProps }) => (
              <TableContainer title={feedMode === 'fraud' ? 'High Fraud Risk Events' : 'Threat Event Feed'} {...getTableContainerProps()}>
                <Table {...getTableProps()}>
                  <TableHead>
                    <TableRow>
                      <TableHeader style={{ width: '2.5rem' }} />
                      {headers.map((h) => <TableHeader {...getHeaderProps({ header: h })} key={h.key}>{h.header}</TableHeader>)}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {rows.map((row) => {
                      const originalRow = pagedSec.find((r, i) => (r.Security_Event_ID || String(i)) === row.id);
                      if (!originalRow) return null;
                      const isExpanded = expandedId === originalRow.Security_Event_ID;
                      const isFraudRow = feedMode === 'fraud';
                      return (
                        <React.Fragment key={row.id}>
                          <TableRow
                            {...getRowProps({ row })}
                            style={{
                              cursor: 'pointer',
                              background: isExpanded ? (isFraudRow ? '#2a1a1a' : '#0f1e1e') : undefined,
                              borderLeft: isFraudRow ? '3px solid #da1e28' : undefined,
                            }}
                            onClick={() => setExpandedId(isExpanded ? null : originalRow.Security_Event_ID)}
                          >
                            <TableCell style={{ width: '2.5rem', paddingRight: 0 }}>
                              <span style={{ color: '#49B3B2', display: 'flex', alignItems: 'center' }}>
                                {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                              </span>
                            </TableCell>
                            {row.cells.map((cell) => (
                              <TableCell key={cell.id}>
                                {cell.info.header === 'Severity' ? (
                                  <Tag type={SEV_TAG[cell.value] || 'gray'} size="sm">{cell.value}</Tag>
                                ) : cell.info.header === 'Action Taken' ? (
                                  <Tag type={ACTION_TAG[cell.value] || 'gray'} size="sm" style={{ maxWidth: '200px', whiteSpace: 'normal' }}>{cell.value}</Tag>
                                ) : cell.info.header === 'Fraud Score' ? (
                                  <span style={{ color: Number(cell.value) >= 90 ? '#ff8389' : Number(cell.value) >= 70 ? '#f1c21b' : '#24a148', fontWeight: 700 }}>{cell.value}</span>
                                ) : cell.value}
                              </TableCell>
                            ))}
                          </TableRow>
                          {isExpanded && (
                            <tr>
                              <td colSpan={secHeaders.length + 1} style={{ padding: 0 }}>
                                <InlineDetailPanel
                                  fields={securityEventFields(originalRow)}
                                  accentColor={isFraudRow ? '#da1e28' : '#49B3B2'}
                                />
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
          <Pagination totalItems={activeFeed.length} pageSize={pageSize} page={page} pageSizes={[10, 25]} onChange={({ page: p }) => setPage(p)} />
        </>
      )}
    </div>
  );
}
