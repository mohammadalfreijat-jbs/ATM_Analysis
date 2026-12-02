import React, { useMemo, useState } from 'react';
import { Grid, Column, Tile, Tag, DataTable, TableContainer, Table, TableHead, TableRow, TableHeader, TableBody, TableCell, Pagination, Button } from '@carbon/react';
import { ChevronDown, ChevronUp } from '@carbon/icons-react';
import { StackedBarChart, PieChart } from '@carbon/charts-react';
import { useATMData } from '../hooks/useATMData';
import KPITile from '../components/KPITile';
import InlineDetailPanel from '../components/InlineDetailPanel';
import { computeTrendWindows } from '../hooks/useTrend';
import '@carbon/charts-react/styles.css';
import { TEAL_500, TEAL_900, TEAL_300, TEAL_100, CATEGORICAL, CUSTOMER_ACTION_COLORS } from '../styles/chartPalette';

/** All fields shown in the expanded campaign row */
function campaignDetailFields(row) {
  const rateNum = parseInt(row.Conversion_Rate) || 0;
  return [
    { label: 'Campaign ID',         value: row.Campaign_ID },
    { label: 'Campaign Name',       value: row.Campaign_Name },
    { label: 'Offer Type',          value: row.Offer_Type },
    { label: 'Impressions',         value: row.impressions },
    { label: 'Conversions',         value: row.conversions },
    { label: 'Conversion Rate',     value: row.Conversion_Rate,
      type: rateNum >= 50 ? 'tag:green' : 'tag:yellow' },
    { label: 'Avg Dwell (sec)',      value: row.Avg_Dwell_Sec },
    { label: 'Lead Value (JOD)',     value: row.Lead_Value, type: 'money' },
  ];
}

function downloadCSV(rows, filename) {
  if (!rows.length) return;
  const headers = Object.keys(rows[0]);
  const csv = [headers.join(','), ...rows.map((r) => headers.map((h) => JSON.stringify(r[h] ?? '')).join(','))].join('\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = filename; a.click();
}

const CONVERTED = new Set(['Accepted', 'Callback_Requested', 'QR_Scanned']);

export default function MarketingPage() {
  const { marketing } = useATMData();
  const [page, setPage] = useState(1);
  const [pageSize] = useState(10);
  const [expandedId, setExpandedId] = useState(null);

  const totalImpressions = marketing.filter((m) => m.Impression_Flag === 1 || m.Impression_Flag === true).length;
  const conversions = marketing.filter((m) => CONVERTED.has(m.Customer_Action)).length;
  const conversionRate = totalImpressions > 0 ? ((conversions / totalImpressions) * 100).toFixed(1) : 0;
  const totalLeadValue = marketing.reduce((s, m) => s + Number(m.Estimated_Lead_Value || 0), 0).toLocaleString();

  // Campaign outcome stacked bar
  const campaignData = useMemo(() => {
    return marketing.map((m) => ({
      group: m.Customer_Action || 'Unknown',
      key: m.Campaign_ID || 'Unknown',
      value: 1,
    }));
  }, [marketing]);

  // Lead value by segment pie
  const segmentData = useMemo(() => {
    const agg = {};
    marketing.forEach((m) => {
      const seg = m.Customer_Segment || 'Other';
      agg[seg] = (agg[seg] || 0) + Number(m.Estimated_Lead_Value || 0);
    });
    return Object.entries(agg).map(([group, value]) => ({ group, value }));
  }, [marketing]);

  // Campaign summary table
  const campaignSummary = useMemo(() => {
    const agg = {};
    marketing.forEach((m) => {
      const id = m.Campaign_ID;
      if (!agg[id]) agg[id] = { Campaign_ID: id, Campaign_Name: m.Campaign_Name, Offer_Type: m.Offer_Type, impressions: 0, conversions: 0, totalDwell: 0, totalLead: 0 };
      agg[id].impressions += 1;
      if (CONVERTED.has(m.Customer_Action)) agg[id].conversions += 1;
      agg[id].totalDwell += Number(m.Dwell_Time_Sec || 0);
      agg[id].totalLead += Number(m.Estimated_Lead_Value || 0);
    });
    return Object.values(agg).map((c) => ({
      ...c,
      Conversion_Rate: c.impressions > 0 ? `${((c.conversions / c.impressions) * 100).toFixed(0)}%` : '0%',
      Avg_Dwell_Sec: c.impressions > 0 ? (c.totalDwell / c.impressions).toFixed(1) : 0,
      Lead_Value: c.totalLead.toLocaleString(),
    }));
  }, [marketing]);

  const tableHeaders = [
    { key: 'Campaign_ID', header: 'ID' },
    { key: 'Campaign_Name', header: 'Campaign' },
    { key: 'Offer_Type', header: 'Offer Type' },
    { key: 'impressions', header: 'Impressions' },
    { key: 'conversions', header: 'Conversions' },
    { key: 'Conversion_Rate', header: 'Rate' },
    { key: 'Avg_Dwell_Sec', header: 'Avg Dwell (s)' },
    { key: 'Lead_Value', header: 'Lead Value (JOD)' },
  ];

  const paged = campaignSummary.slice((page - 1) * pageSize, page * pageSize);

  const conversionTrend = useMemo(() => computeTrendWindows(marketing, (rows) => { const imp = rows.filter((m) => m.Impression_Flag === 1 || m.Impression_Flag === true).length; const conv = rows.filter((m) => CONVERTED.has(m.Customer_Action)).length; return imp > 0 ? (conv / imp) * 100 : 0; }, 'Timestamp_UTC'), [marketing]);

  return (
    <div className="jbs-page-content">
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '1rem' }}>
        <Button kind="ghost" size="sm" onClick={() => downloadCSV(marketing, 'marketing.csv')}>Export CSV</Button>
      </div>

      <Grid>
        <Column sm={4} md={4} lg={4}><KPITile title="Total Impressions" value={totalImpressions} /></Column>
        <Column sm={4} md={4} lg={4}><KPITile title="Conversion Rate" value={conversionRate} unit="%" variant={conversionRate >= 50 ? 'success' : 'warning'} previousValue={conversionTrend.previous} /></Column>
        <Column sm={4} md={4} lg={4}><KPITile title="Lead Pipeline" value={totalLeadValue} unit=" JOD" /></Column>
      </Grid>

      <div style={{ marginTop: '1.5rem' }} />

      <Grid>
        <Column sm={4} md={8} lg={8}>
          <Tile>
            <p className="jbs-chart-title">Campaign Outcomes</p>
            <StackedBarChart
              data={campaignData}
              options={{ title: '', axes: { left: { mapsTo: 'value' }, bottom: { mapsTo: 'key', scaleType: 'labels' } }, height: '260px', theme: 'g100', color: { scale: CUSTOMER_ACTION_COLORS } }}
            />
          </Tile>
        </Column>
        <Column sm={4} md={4} lg={4}>
          <Tile>
            <p className="jbs-chart-title">Lead Value by Segment</p>
            <PieChart data={segmentData} options={{ title: '', height: '260px', theme: 'g100', resizable: true, color: { scale: Object.fromEntries(segmentData.map((d, i) => [d.group, CATEGORICAL[i % CATEGORICAL.length]])) } }} />
          </Tile>
        </Column>
      </Grid>

      <div style={{ marginTop: '1.5rem' }} />

      <DataTable rows={paged.map((r) => ({ ...r, id: r.Campaign_ID }))} headers={tableHeaders} size="sm">
        {({ rows, headers, getTableProps, getHeaderProps, getRowProps, getTableContainerProps }) => (
          <TableContainer title="Campaign Performance" {...getTableContainerProps()}>
            <Table {...getTableProps()}>
              <TableHead>
                <TableRow>
                  <TableHeader style={{ width: '2.5rem' }} />
                  {headers.map((h) => <TableHeader {...getHeaderProps({ header: h })} key={h.key}>{h.header}</TableHeader>)}
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((row) => {
                  const originalRow = paged.find((r) => r.Campaign_ID === row.id);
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
                            {cell.info.header === 'Rate' ? (
                              <Tag type={parseInt(cell.value) >= 50 ? 'green' : 'yellow'} size="sm">{cell.value}</Tag>
                            ) : cell.value}
                          </TableCell>
                        ))}
                      </TableRow>
                      {isExpanded && (
                        <tr>
                          <td colSpan={headers.length + 1} style={{ padding: 0 }}>
                            <InlineDetailPanel fields={campaignDetailFields(originalRow)} />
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
      <Pagination totalItems={campaignSummary.length} pageSize={pageSize} page={page} pageSizes={[10, 25]} onChange={({ page: p }) => { setPage(p); setExpandedId(null); }} />
    </div>
  );
}
