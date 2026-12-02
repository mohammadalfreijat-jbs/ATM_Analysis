import React, { useMemo, useState } from 'react';
import { Grid, Column, Tile, Tag, DataTable, TableContainer, Table, TableHead, TableRow, TableHeader, TableBody, TableCell, TableToolbar, TableToolbarContent, TableToolbarSearch, Pagination, Button } from '@carbon/react';
import { ChevronDown, ChevronUp } from '@carbon/icons-react';
import { StackedBarChart, SimpleBarChart, DonutChart } from '@carbon/charts-react';
import { useATMData } from '../hooks/useATMData';
import KPITile from '../components/KPITile';
import InlineDetailPanel from '../components/InlineDetailPanel';
import { computeTrendWindows } from '../hooks/useTrend';
import '@carbon/charts-react/styles.css';
import { TEAL_500, TX_STATUS_COLORS, CATEGORICAL } from '../styles/chartPalette';

/** Full field set revealed when an EJ Dispute row is expanded */
function ejDetailFields(row) {
  return [
    { label: 'EJ Entry ID',         value: row.EJ_Entry_ID },
    { label: 'Timestamp UTC',       value: row.Timestamp_UTC },
    { label: 'Terminal ID',         value: row.Terminal_ID },
    { label: 'Event Code',          value: row.Event_Code },
    { label: 'Masked Card Ref',     value: row.Masked_Card_Ref },
    { label: 'Transaction Amount',  value: row.Transaction_Amount != null ? Number(row.Transaction_Amount).toLocaleString() : '—', type: 'money' },
    { label: 'Currency',            value: row.Currency },
    { label: 'Dispense Audit Status', value: row.Dispense_Audit_Status,
      type: row.Dispense_Audit_Status === 'Matched' ? 'tag:green' : row.Dispense_Audit_Status ? 'tag:red' : undefined },
    { label: 'Dispute Flag',        value: row.Dispute_Flag === true || row.Dispute_Flag === 'Yes' ? 'Yes' : 'No',
      type: row.Dispute_Flag === true || row.Dispute_Flag === 'Yes' ? 'tag:red' : 'tag:green' },
    { label: 'Journal Detail',      value: row.Journal_Detail_Raw },
    { label: 'Operator Notes',      value: row.Operator_Notes },
  ];
}

function downloadCSV(rows, filename) {
  if (!rows.length) return;
  const headers = Object.keys(rows[0]);
  const csv = [headers.join(','), ...rows.map((r) => headers.map((h) => JSON.stringify(r[h] ?? '')).join(','))].join('\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = filename; a.click();
}

export default function TransactionPage() {
  const { endpoints, transactions, electronicJournals } = useATMData();
  const [page, setPage] = useState(1);
  const [pageSize] = useState(10);
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState(null);

  // Build Terminal_ID → City lookup from endpoints (transactions have no City field)
  const terminalCityMap = useMemo(() => {
    const map = {};
    endpoints.forEach((e) => { if (e.Endpoint_ID && e.City) map[e.Endpoint_ID] = e.City; });
    return map;
  }, [endpoints]);

  // Status stacked bar — count per city per status, sorted by total volume desc
  const statusBarData = useMemo(() => {
    const counts = {};
    transactions.forEach((t) => {
      const city = terminalCityMap[t.Terminal_ID] || 'Unknown';
      const key  = `${city}||${t.Status || 'Unknown'}`;
      counts[key] = (counts[key] || 0) + 1;
    });
    // Convert to chart rows
    const rows = Object.entries(counts).map(([k, value]) => {
      const [city, status] = k.split('||');
      return { group: status, key: city, value };
    });
    // Sort cities by total transaction count descending
    const cityTotals = {};
    rows.forEach((r) => { cityTotals[r.key] = (cityTotals[r.key] || 0) + r.value; });
    return rows.sort((a, b) => (cityTotals[b.key] || 0) - (cityTotals[a.key] || 0));
  }, [transactions, terminalCityMap]);

  // Auth latency by route
  const latencyData = useMemo(() => {
    const agg = {};
    transactions.forEach((t) => {
      const r = t.Acquirer_Issuer_Route || 'Unknown';
      if (!agg[r]) agg[r] = { sum: 0, count: 0 };
      agg[r].sum += Number(t.Auth_Latency_ms || 0);
      agg[r].count += 1;
    });
    return Object.entries(agg).map(([group, { sum, count }]) => ({
      group: 'Avg Latency (ms)', key: group, value: +(sum / count).toFixed(0),
    }));
  }, [transactions]);

  // Transaction type donut
  const txTypeData = useMemo(() => {
    const counts = {};
    transactions.forEach((t) => { const v = t.Transaction_Type || 'Other'; counts[v] = (counts[v] || 0) + 1; });
    return Object.entries(counts).map(([group, value]) => ({ group, value }));
  }, [transactions]);

  const approvalRate = useMemo(() => {
    const approved = transactions.filter((t) => t.Status === 'Approved').length;
    return transactions.length > 0 ? ((approved / transactions.length) * 100).toFixed(1) : 0;
  }, [transactions]);

  // EJ disputes
  const disputes = useMemo(() =>
    electronicJournals.filter((e) => e.Dispute_Flag === 'Yes' || e.Dispute_Flag === true),
    [electronicJournals]
  );

  const ejHeaders = [
    { key: 'Timestamp_UTC', header: 'Timestamp' },
    { key: 'Terminal_ID', header: 'Terminal' },
    { key: 'Event_Code', header: 'Event Code' },
    { key: 'Masked_Card_Ref', header: 'Card Ref' },
    { key: 'Dispense_Audit_Status', header: 'Audit Status' },
    { key: 'Journal_Detail_Raw', header: 'Detail' },
  ];

  const filteredEJ = disputes.filter((e) =>
    !search || JSON.stringify(e).toLowerCase().includes(search.toLowerCase())
  );
  const paged = filteredEJ.slice((page - 1) * pageSize, page * pageSize);

  const approvalTrend = useMemo(() => computeTrendWindows(transactions, (rows) => { const a = rows.filter((t) => t.Status === 'Approved').length; return rows.length > 0 ? (a / rows.length) * 100 : 0; }, 'Timestamp_UTC'), [transactions]);
  const disputeTrend  = useMemo(() => computeTrendWindows(electronicJournals, (rows) => rows.filter((e) => e.Dispute_Flag === 'Yes' || e.Dispute_Flag === true).length, 'Timestamp_UTC'), [electronicJournals]);

  return (
    <div className="jbs-page-content">
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '1rem' }}>
        <Button kind="ghost" size="sm" onClick={() => downloadCSV(transactions, 'transactions.csv')}>Export CSV</Button>
      </div>

      <Grid>
        <Column sm={4} md={4} lg={4}><KPITile title="Total Transactions" value={transactions.length} /></Column>
        <Column sm={4} md={4} lg={4}><KPITile title="Approval Rate" value={approvalRate} unit="%" variant={approvalRate >= 90 ? 'success' : 'warning'} previousValue={approvalTrend.previous} /></Column>
        <Column sm={4} md={4} lg={4}><KPITile title="Disputes / EJ Flags" value={disputes.length} variant={disputes.length > 0 ? 'critical' : 'success'} previousValue={disputeTrend.previous} lowerIsBetter /></Column>
      </Grid>

      <div style={{ marginTop: '1.5rem' }} />

      <Grid>
        <Column sm={4} md={8} lg={10}>
          <Tile style={{ height: '100%' }}>
            <p className="jbs-chart-title">Transaction Status by City</p>
            <StackedBarChart
              data={statusBarData}
              options={{
                title: '',
                axes: {
                  left: { mapsTo: 'value', title: 'Transactions', ticks: { formatter: (v) => v >= 1000 ? `${(v / 1000).toFixed(0)}K` : String(v) } },
                  bottom: { mapsTo: 'key', scaleType: 'labels' },
                },
                height: '260px',
                theme: 'g100',
                color: { scale: TX_STATUS_COLORS },
                toolbar: { enabled: false },
                legend: { alignment: 'left' },
                grid: { x: { enabled: false }, y: { enabled: true } },
              }}
            />
          </Tile>
        </Column>
        <Column sm={4} md={8} lg={6}>
          <Tile style={{ height: '100%' }}>
            <p className="jbs-chart-title">Transaction Types</p>
            <DonutChart
              data={txTypeData}
              options={{
                title: '',
                height: '420px',
                theme: 'g100',
                resizable: true,
                legend: { position: 'bottom', alignment: 'center' },
                donut: { center: { label: 'Types' } },
                color: { scale: Object.fromEntries(txTypeData.map((d, i) => [d.group, CATEGORICAL[i % CATEGORICAL.length]])) },
              }}
            />
          </Tile>
        </Column>
      </Grid>

      <div style={{ marginTop: '1.5rem' }} />

      <Tile>
        <p className="jbs-chart-title">Avg Auth Latency by Route (ms)</p>
        <SimpleBarChart
          data={latencyData}
          options={{ title: '', axes: { left: { mapsTo: 'value', title: 'ms' }, bottom: { mapsTo: 'key', scaleType: 'labels' } }, height: '220px', theme: 'g100', color: { scale: { 'Avg Latency (ms)': TEAL_500 } } }}
        />
      </Tile>

      <div style={{ marginTop: '1.5rem' }} />

      <DataTable rows={paged.map((r, i) => ({ ...r, id: r.EJ_Entry_ID || String(i) }))} headers={ejHeaders} size="sm">
        {({ rows, headers, getTableProps, getHeaderProps, getRowProps, getTableContainerProps, getToolbarProps }) => (
          <TableContainer title="EJ Dispute Flags" {...getTableContainerProps()}>
            <TableToolbar {...getToolbarProps()}>
              <TableToolbarContent>
                <TableToolbarSearch value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); setExpandedId(null); }} />
              </TableToolbarContent>
            </TableToolbar>
            <Table {...getTableProps()}>
              <TableHead>
                <TableRow>
                  <TableHeader style={{ width: '2.5rem' }} />
                  {headers.map((h) => <TableHeader {...getHeaderProps({ header: h })} key={h.key}>{h.header}</TableHeader>)}
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((row) => {
                  const originalRow = paged.find((r, i) => (r.EJ_Entry_ID || String(i)) === row.id);
                  if (!originalRow) return null;
                  const isExpanded = expandedId === row.id;
                  return (
                    <React.Fragment key={row.id}>
                      <TableRow
                        {...getRowProps({ row })}
                        style={{
                          cursor: 'pointer',
                          background: isExpanded ? '#0d1a1a' : undefined,
                          borderLeft: `3px solid ${isExpanded ? '#da1e28' : 'transparent'}`,
                        }}
                        onClick={() => setExpandedId(isExpanded ? null : row.id)}
                      >
                        <TableCell style={{ width: '2.5rem', paddingRight: 0 }}>
                          <span style={{ color: '#da1e28', display: 'flex', alignItems: 'center' }}>
                            {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                          </span>
                        </TableCell>
                        {row.cells.map((cell) => (
                          <TableCell key={cell.id} style={cell.info.header === 'Detail' ? { maxWidth: '300px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } : {}}>
                            {cell.info.header === 'Audit Status' ? (
                              <Tag type={cell.value === 'Matched' ? 'green' : cell.value ? 'red' : 'gray'} size="sm">{cell.value || '—'}</Tag>
                            ) : cell.value}
                          </TableCell>
                        ))}
                      </TableRow>
                      {isExpanded && (
                        <tr>
                          <td colSpan={headers.length + 1} style={{ padding: 0 }}>
                            <InlineDetailPanel fields={ejDetailFields(originalRow)} accentColor="#da1e28" />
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
      <Pagination totalItems={filteredEJ.length} pageSize={pageSize} page={page} pageSizes={[10, 25]} onChange={({ page: p }) => { setPage(p); setExpandedId(null); }} />
    </div>
  );
}
