import React, { useMemo, useState } from 'react';
import { Grid, Column, Tile, Tag, DataTable, TableContainer, Table, TableHead, TableRow, TableHeader, TableBody, TableCell, Pagination, Button } from '@carbon/react';
import { ChevronDown, ChevronUp } from '@carbon/icons-react';
import { SimpleBarChart, PieChart } from '@carbon/charts-react';
import { useATMData } from '../hooks/useATMData';
import KPITile from '../components/KPITile';
import InlineDetailPanel from '../components/InlineDetailPanel';
import { computeTrendWindows } from '../hooks/useTrend';
import '@carbon/charts-react/styles.css';
import { TEAL_500, CATEGORICAL } from '../styles/chartPalette';

function basketDetailFields(row) {
  return [
    { label: 'Basket ID',           value: row.Basket_ID },
    { label: 'Timestamp UTC',       value: row.Timestamp_UTC },
    { label: 'Store Location',      value: row.Site_Location },
    { label: 'Touchpoint Type',     value: row.Touchpoint_Type },
    { label: 'Cashier / Terminal',  value: row.Terminal_ID || row.Cashier_ID },
    { label: 'Items Count',         value: row.Items_Count },
    { label: 'Gross Amount (JOD)',  value: row.Gross_Amount != null ? Number(row.Gross_Amount).toLocaleString() : '—', type: 'money' },
    { label: 'Discount Amount',     value: row.Discount_Amount != null ? Number(row.Discount_Amount).toLocaleString() : '—' },
    { label: 'Net Amount (JOD)',    value: row.Net_Amount != null ? Number(row.Net_Amount).toLocaleString() : '—', type: 'money' },
    { label: 'Payment Method',      value: row.Payment_Method },
    { label: 'Smart Vision Event',  value: row.Smart_Vision_Event,
      type: row.Smart_Vision_Event?.includes('Shrink') || row.Smart_Vision_Event?.includes('Potential') ? 'tag:red' : row.Smart_Vision_Event ? 'tag:green' : undefined },
    { label: 'Cash Recycler Status',value: row.Cash_Recycler_Status,
      type: row.Cash_Recycler_Status === 'Normal' ? 'tag:green' : row.Cash_Recycler_Status ? 'tag:yellow' : undefined },
    { label: 'Loyalty Points',      value: row.Loyalty_Points_Earned },
    { label: 'Customer Segment',    value: row.Customer_Segment },
  ];
}

function downloadCSV(rows, filename) {
  if (!rows.length) return;
  const headers = Object.keys(rows[0]);
  const csv = [headers.join(','), ...rows.map((r) => headers.map((h) => JSON.stringify(r[h] ?? '')).join(','))].join('\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = filename; a.click();
}

export default function RetailPOSPage() {
  const { retailBaskets } = useATMData();
  const [page, setPage] = useState(1);
  const [pageSize] = useState(10);
  const [expandedId, setExpandedId] = useState(null);

  const totalSales = useMemo(() =>
    retailBaskets.reduce((s, b) => s + Number(b.Net_Amount || 0), 0).toFixed(2),
    [retailBaskets]
  );
  const totalDiscounts = useMemo(() =>
    retailBaskets.reduce((s, b) => s + Number(b.Discount_Amount || 0), 0).toFixed(2),
    [retailBaskets]
  );
  const smartVisionEvents = useMemo(() =>
    retailBaskets.filter((b) => b.Smart_Vision_Event && b.Smart_Vision_Event !== '').length,
    [retailBaskets]
  );

  // Sales by store bar
  const storeBarData = useMemo(() => {
    const agg = {};
    retailBaskets.forEach((b) => { const s = b.Site_Location || 'Unknown'; agg[s] = (agg[s] || 0) + Number(b.Net_Amount || 0); });
    return Object.entries(agg).map(([key, value]) => ({ group: 'Net Sales (JOD)', key, value: +value.toFixed(2) }));
  }, [retailBaskets]);

  // Payment method pie
  const paymentData = useMemo(() => {
    const counts = {};
    retailBaskets.forEach((b) => { const p = b.Payment_Method || 'Other'; counts[p] = (counts[p] || 0) + 1; });
    return Object.entries(counts).map(([group, value]) => ({ group, value }));
  }, [retailBaskets]);

  const headers = [
    { key: 'Basket_ID', header: 'Basket' },
    { key: 'Timestamp_UTC', header: 'Timestamp' },
    { key: 'Site_Location', header: 'Store' },
    { key: 'Touchpoint_Type', header: 'Touchpoint' },
    { key: 'Net_Amount', header: 'Net (JOD)' },
    { key: 'Payment_Method', header: 'Payment' },
    { key: 'Smart_Vision_Event', header: 'Smart Vision' },
    { key: 'Cash_Recycler_Status', header: 'Cash Recycler' },
  ];

  const paged = retailBaskets.slice((page - 1) * pageSize, page * pageSize);

  const salesTrend = useMemo(() => computeTrendWindows(retailBaskets, (rows) => rows.reduce((s, b) => s + Number(b.Net_Amount || 0), 0), 'Timestamp_UTC'), [retailBaskets]);

  return (
    <div className="jbs-page-content">
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '1rem' }}>
        <Button kind="ghost" size="sm" onClick={() => downloadCSV(retailBaskets, 'retail_baskets.csv')}>Export CSV</Button>
      </div>

      <Grid>
        <Column sm={4} md={4} lg={4}><KPITile title="Total Net Sales" value={totalSales} unit=" JOD" previousValue={salesTrend.previous} /></Column>
        <Column sm={4} md={4} lg={4}><KPITile title="Total Discounts" value={totalDiscounts} unit=" JOD" /></Column>
        <Column sm={4} md={4} lg={4}><KPITile title="Smart Vision Events" value={smartVisionEvents} subtitle="AI-detected product/shrink events" /></Column>
      </Grid>

      <div style={{ marginTop: '1.5rem' }} />

      <Grid>
        <Column sm={4} md={8} lg={8}>
          <Tile>
            <p className="jbs-chart-title">Net Sales by Store</p>
            <SimpleBarChart
              data={storeBarData}
              options={{ title: '', axes: { left: { mapsTo: 'value', title: 'JOD' }, bottom: { mapsTo: 'key', scaleType: 'labels' } }, height: '240px', theme: 'g100', color: { scale: { 'Net Sales (JOD)': TEAL_500 } } }}
            />
          </Tile>
        </Column>
        <Column sm={4} md={4} lg={4}>
          <Tile>
            <p className="jbs-chart-title">Payment Methods</p>
            <PieChart data={paymentData} options={{ title: '', height: '240px', theme: 'g100', resizable: true, color: { scale: Object.fromEntries(paymentData.map((d, i) => [d.group, CATEGORICAL[i % CATEGORICAL.length]])) } }} />
          </Tile>
        </Column>
      </Grid>

      <div style={{ marginTop: '1.5rem' }} />

      <DataTable rows={paged.map((r, i) => ({ ...r, id: r.Basket_ID || String(i) }))} headers={headers} size="sm">
        {({ rows, headers, getTableProps, getHeaderProps, getRowProps, getTableContainerProps }) => (
          <TableContainer title="Basket Transactions" {...getTableContainerProps()}>
            <Table {...getTableProps()}>
              <TableHead>
                <TableRow>
                  <TableHeader style={{ width: '2.5rem' }} />
                  {headers.map((h) => <TableHeader {...getHeaderProps({ header: h })} key={h.key}>{h.header}</TableHeader>)}
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((row) => {
                  const originalRow = paged.find((r, i) => (r.Basket_ID || String(i)) === row.id);
                  if (!originalRow) return null;
                  const isExpanded = expandedId === row.id;
                  return (
                    <React.Fragment key={row.id}>
                      <TableRow
                        {...getRowProps({ row })}
                        style={{
                          cursor: 'pointer',
                          background: isExpanded ? '#0d1a1a' : undefined,
                          borderLeft: `3px solid ${isExpanded ? '#49B3B2' : 'transparent'}`,
                        }}
                        onClick={() => setExpandedId(isExpanded ? null : row.id)}
                      >
                        <TableCell style={{ width: '2.5rem', paddingRight: 0 }}>
                          <span style={{ color: '#49B3B2', display: 'flex', alignItems: 'center' }}>
                            {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                          </span>
                        </TableCell>
                        {row.cells.map((cell) => (
                          <TableCell key={cell.id}>
                            {cell.info.header === 'Smart Vision' && cell.value ? (
                              <Tag type={cell.value.includes('Shrink') || cell.value.includes('Potential') ? 'red' : 'green'} size="sm">{cell.value}</Tag>
                            ) : cell.info.header === 'Cash Recycler' && cell.value ? (
                              <Tag type={cell.value === 'Normal' ? 'green' : 'yellow'} size="sm">{cell.value}</Tag>
                            ) : cell.value}
                          </TableCell>
                        ))}
                      </TableRow>
                      {isExpanded && (
                        <tr>
                          <td colSpan={headers.length + 1} style={{ padding: 0 }}>
                            <InlineDetailPanel fields={basketDetailFields(originalRow)} />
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
      <Pagination totalItems={retailBaskets.length} pageSize={pageSize} page={page} pageSizes={[10, 25]} onChange={({ page: p }) => { setPage(p); setExpandedId(null); }} />
    </div>
  );
}
