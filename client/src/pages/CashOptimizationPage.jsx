import React, { useMemo, useState } from 'react';
import { Grid, Column, Tile, Tag, DataTable, TableContainer, Table, TableHead, TableRow, TableHeader, TableBody, TableCell, Pagination, Button } from '@carbon/react';
import { ChevronDown, ChevronUp, Warning, Money, Renew } from '@carbon/icons-react';
import { DonutChart, SimpleBarChart } from '@carbon/charts-react';
import { useATMData } from '../hooks/useATMData';
import KPITile from '../components/KPITile';
import InlineDetailPanel from '../components/InlineDetailPanel';
import EmailComposerModal from '../components/EmailComposerModal';
import { computeTrendWindows } from '../hooks/useTrend';
import '@carbon/charts-react/styles.css';
import { TEAL_900, TEAL_800, TEAL_500, TEAL_300, TEAL_100, CURRENCY_COLORS, CASH_FILL_COLORS } from '../styles/chartPalette';

/** Build the field list for a cash cassette inline panel */
function cashDetailFields(row) {
  const pct = row.Capacity_Pct != null ? (Number(row.Capacity_Pct) * 100).toFixed(1) + '%' : '—';
  return [
    { label: 'Terminal ID',           value: row.Terminal_ID },
    { label: 'Cassette ID',           value: row.Cassette_ID },
    { label: 'Cassette Type',         value: row.Cassette_Type },
    { label: 'Currency',              value: row.Currency },
    { label: 'Denomination',          value: row.Denomination },
    { label: 'Note Count',            value: row.Note_Count },
    { label: 'Cash Value',            value: row.Cash_Value != null ? `${Number(row.Cash_Value).toLocaleString()} ${row.Currency ?? ''}`.trim() : '—', type: 'money' },
    { label: 'Capacity %',            value: pct, type: 'pct' },
    { label: 'Forecasted Depletion',  value: row.Forecasted_Depletion_Date ?? '—' },
    { label: 'Recommended Replenish', value: row.Recommended_Replenish_Qty ?? '—' },
    { label: 'CIT Order ID',          value: row.CIT_Order_ID || '—' },
    { label: 'GS1 Container SSCC',    value: row.GS1_Container_SSCC || '—' },
    { label: 'Reconciliation Variance', value: row.Reconciliation_Variance ?? '—', type: 'variance' },
    { label: 'Timestamp UTC',         value: row.Timestamp_UTC ?? '—' },
    { label: 'City',                  value: row.City ?? '—' },
  ];
}

function downloadCSV(rows, filename) {
  if (!rows.length) return;
  const headers = Object.keys(rows[0]);
  const csv = [headers.join(','), ...rows.map((r) => headers.map((h) => JSON.stringify(r[h] ?? '')).join(','))].join('\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = filename; a.click();
}

// ── Feed mode toggle button (same pattern as SecurityPage) ────────────────────
function FeedToggleBtn({ label, Icon, active, count, danger, warning: isWarning, onClick }) {
  const accentColor = danger ? '#da1e28' : isWarning ? '#f1c21b' : '#49B3B2';
  const activeBg    = danger ? 'rgba(218,30,40,0.18)' : isWarning ? 'rgba(241,194,27,0.15)' : 'rgba(73,179,178,0.16)';
  const activeColor = danger ? '#ff8389' : isWarning ? '#f1c21b' : '#8CE6E5';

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
        border: `1px solid ${active ? accentColor : 'rgba(73,179,178,0.14)'}`,
        background: active ? activeBg : 'rgba(73,179,178,0.05)',
        color: active ? activeColor : '#6d9f9f',
        lineHeight: '1.5',
        transition: 'all 0.15s',
        fontFamily: 'inherit',
      }}
    >
      {Icon && <Icon size={14} />}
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
          background: active ? accentColor : 'rgba(73,179,178,0.2)',
          color: '#ffffff',
          padding: '0 4px',
        }}
      >
        {count}
      </span>
    </button>
  );
}


export default function CashOptimizationPage() {
  const { cashInventory } = useATMData();
  const [page, setPage]           = useState(1);
  const [pageSize]                 = useState(10);
  const [expandedId, setExpandedId] = useState(null);
  const [feedMode, setFeedMode]    = useState('cit'); // 'cit' | 'critical' | 'recon'
  const [fillRow, setFillRow]      = useState(null);  // cassette row for fill email

  const critical = useMemo(() => cashInventory.filter((c) => Number(c.Capacity_Pct) < 0.2), [cashInventory]);

  // Total cash per currency — sum across all cassettes — passed as object to KPITile
  const totalCashByCurrency = useMemo(() => {
    const map = {};
    cashInventory.forEach((c) => {
      if (!c.Currency) return;
      map[c.Currency] = (map[c.Currency] || 0) + Number(c.Cash_Value || 0);
    });
    return map; // { JOD: 123456, USD: 78900, ... }
  }, [cashInventory]);

  // Currency share donut — total cash value per currency
  const currencyDonutData = useMemo(() =>
    Object.entries(totalCashByCurrency)
      .map(([group, value]) => ({ group, value }))
      .sort((a, b) => b.value - a.value),
    [totalCashByCurrency]
  );

  // Top 5 terminals by total cash value
  const top5Terminals = useMemo(() => {
    const agg = {};
    cashInventory.forEach((c) => {
      const id = c.Terminal_ID || 'Unknown';
      agg[id] = (agg[id] || 0) + Number(c.Cash_Value || 0);
    });
    return Object.entries(agg)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 5)
      .map(([id, total]) => ({ id, total }));
  }, [cashInventory]);

  const citOrders = useMemo(() =>
    cashInventory.filter((c) => c.CIT_Order_ID && c.CIT_Order_ID !== ''),
    [cashInventory]
  );

  const reconVariances = useMemo(() =>
    cashInventory.filter((c) => Number(c.Reconciliation_Variance) !== 0),
    [cashInventory]
  );

  // Average fill % per city (dispense/recycle cassettes only) — sorted worst → best
  const fillBarData = useMemo(() => {
    const agg = {};
    cashInventory
      .filter((c) => !/reject|retract/i.test(c.Cassette_Type || ''))
      .forEach((c) => {
        const city = c.City || 'Unknown';
        if (!agg[city]) agg[city] = { sum: 0, count: 0 };
        agg[city].sum   += Number(c.Capacity_Pct) * 100;
        agg[city].count += 1;
      });
    return Object.entries(agg)
      .map(([city, { sum, count }]) => {
        const pct = +(sum / count).toFixed(1);
        const group =
          pct < 20  ? 'Critical (<20%)'  :
          pct < 35  ? 'Low (20–35%)'     :
                      'Healthy (≥35%)';
        return { group, key: city, value: pct };
      })
      .sort((a, b) => a.value - b.value); // worst fill first (left)
  }, [cashInventory]);

  const criticalTrend = useMemo(() => computeTrendWindows(cashInventory, (rows) => rows.filter((c) => Number(c.Capacity_Pct) < 0.2).length, 'Timestamp_UTC'), [cashInventory]);

  // ── Table config per feed mode ────────────────────────────────────────────
  const feedConfig = {
    cit: {
      title: 'Active CIT Orders',
      dataset: citOrders,
      rowKey: (r, i) => r.CIT_Order_ID || String(i),
      headers: [
        { key: 'CIT_Order_ID',              header: 'CIT Order' },
        { key: 'Terminal_ID',               header: 'Terminal' },
        { key: 'Cassette_ID',               header: 'Cassette' },
        { key: 'Recommended_Replenish_Qty', header: 'Replenish Qty' },
        { key: 'Forecasted_Depletion_Date', header: 'Depletion Date' },
        { key: 'GS1_Container_SSCC',        header: 'GS1 SSCC' },
      ],
    },
    critical: {
      title: 'Critical Low Cash',
      dataset: critical,
      rowKey: (r, i) => `${r.Terminal_ID}-${r.Cassette_ID}` || String(i),
      headers: [
        { key: 'Terminal_ID',               header: 'Terminal' },
        { key: 'Cassette_ID',               header: 'Cassette' },
        { key: 'Currency',                  header: 'Currency' },
        { key: 'Capacity_Pct',              header: 'Fill %' },
        { key: 'Cash_Value',                header: 'Cash Value' },
        { key: 'Forecasted_Depletion_Date', header: 'Depletion Date' },
      ],
    },
    recon: {
      title: 'Reconciliation Variances',
      dataset: reconVariances,
      rowKey: (r, i) => `${r.Terminal_ID}-${r.Cassette_ID}-recon` || String(i),
      headers: [
        { key: 'Terminal_ID',               header: 'Terminal' },
        { key: 'Cassette_ID',               header: 'Cassette' },
        { key: 'Currency',                  header: 'Currency' },
        { key: 'Denomination',              header: 'Denomination' },
        { key: 'Note_Count',                header: 'Note Count' },
        { key: 'Reconciliation_Variance',   header: 'Variance (notes)' },
      ],
    },
  };

  const { title: tableTitle, dataset: activeFeed, rowKey, headers: activeHeaders } = feedConfig[feedMode];
  const paged = activeFeed.slice((page - 1) * pageSize, page * pageSize);

  function switchMode(mode) {
    setFeedMode(mode);
    setPage(1);
    setExpandedId(null);
  }

  return (
    <div className="jbs-page-content">
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '1rem' }}>
        <Button kind="ghost" size="sm" onClick={() => downloadCSV(cashInventory, 'cash_inventory.csv')}>Export CSV</Button>
      </div>

      <Grid>
        <Column sm={4} md={4} lg={4}><KPITile title="Total Cash in Fleet" value={totalCashByCurrency} /></Column>
        <Column sm={4} md={4} lg={4}><KPITile title="Critical Cassettes" value={critical.length} variant="critical" subtitle="< 20% capacity" previousValue={criticalTrend.previous} lowerIsBetter /></Column>
        <Column sm={4} md={4} lg={4}><KPITile title="Active CIT Orders" value={citOrders.length} subtitle="Pending replenishment" /></Column>
      </Grid>

      <div style={{ marginTop: '1.5rem' }} />

      <Grid fullWidth>
        <Column sm={4} md={8} lg={8}>
          <Tile style={{ borderTop: '3px solid #49B3B2', paddingTop: '1rem' }}>
            <p className="jbs-chart-title">Fleet Cash by Currency</p>
            <p style={{ fontSize: '0.75rem', color: 'var(--cds-text-helper, #8d8d8d)', marginBottom: '0.75rem', marginTop: '-0.5rem' }}>
              Share of total cash value across all cassettes
            </p>
            <DonutChart
              data={currencyDonutData}
              options={{
                title: '',
                resizable: true,
                donut: { center: { label: 'Total Cash' } },
                height: '260px', theme: 'g100',
                color: { scale: CURRENCY_COLORS },
                toolbar: { enabled: false },
                legend: { alignment: 'left' },
              }}
            />
            {/* Top 5 terminals ranked list */}
            <div style={{ marginTop: '1rem', borderTop: '1px solid rgba(73,179,178,0.12)', paddingTop: '0.75rem' }}>
              <p style={{ fontSize: '0.7rem', fontWeight: 600, letterSpacing: '0.07em', textTransform: 'uppercase', color: 'var(--cds-text-secondary, #c6c6c6)', marginBottom: '0.5rem' }}>
                Top 5 Terminals by Cash Value
              </p>
              {top5Terminals.map(({ id, total }, i) => {
                const max = top5Terminals[0]?.total || 1;
                const pct = (total / max) * 100;
                return (
                  <div key={id} style={{ marginBottom: '0.45rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem', marginBottom: '2px' }}>
                      <span style={{ color: '#c6c6c6' }}>{i + 1}. {id}</span>
                      <span style={{ color: TEAL_300, fontWeight: 600 }}>{total.toLocaleString()}</span>
                    </div>
                    <div style={{ height: '4px', borderRadius: '2px', background: 'rgba(73,179,178,0.12)' }}>
                      <div style={{ height: '100%', width: `${pct}%`, borderRadius: '2px', background: TEAL_500, transition: 'width 0.4s ease' }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </Tile>
        </Column>

        <Column sm={4} md={8} lg={8}>
          <Tile style={{ borderTop: '3px solid #1B807F', paddingTop: '1rem' }}>
            <p className="jbs-chart-title">Avg Cassette Fill Level by City (%)</p>
            <p style={{ fontSize: '0.75rem', color: 'var(--cds-text-helper, #8d8d8d)', marginBottom: '0.75rem', marginTop: '-0.5rem' }}>
              Average across dispense &amp; recycle cassettes · sorted worst → best
            </p>
            <SimpleBarChart
              data={fillBarData}
              options={{
                title: '',
                axes: {
                  left: { mapsTo: 'value', title: 'Fill %', domain: [0, 100], ticks: { formatter: (v) => `${v}%` } },
                  bottom: { mapsTo: 'key', scaleType: 'labels' },
                },
                height: '320px', theme: 'g100',
                color: { scale: CASH_FILL_COLORS },
                toolbar: { enabled: false },
                legend: { alignment: 'left' },
                grid: { x: { enabled: false }, y: { enabled: true } },
              }}
            />
          </Tile>
        </Column>
      </Grid>

      <div style={{ marginTop: '1.5rem' }} />

      {/* Feed mode toggles */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem', flexWrap: 'wrap' }}>
        <FeedToggleBtn
          label="Active CIT Orders"
          Icon={Renew}
          active={feedMode === 'cit'}
          count={citOrders.length}
          onClick={() => switchMode('cit')}
        />
        <FeedToggleBtn
          label="Critical Low Cash"
          Icon={Warning}
          active={feedMode === 'critical'}
          count={critical.length}
          danger
          onClick={() => switchMode('critical')}
        />
        <FeedToggleBtn
          label="Reconciliation Variances"
          Icon={Money}
          active={feedMode === 'recon'}
          count={reconVariances.length}
          warning
          onClick={() => switchMode('recon')}
        />
      </div>

      {/* Unified expandable table */}
      <DataTable
        key={feedMode}
        rows={paged.map((r, i) => ({ ...r, id: rowKey(r, i) }))}
        headers={activeHeaders}
        size="sm"
      >
        {({ rows, headers, getTableProps, getHeaderProps, getRowProps, getTableContainerProps }) => (
          <TableContainer title={tableTitle} {...getTableContainerProps()}>
            <Table {...getTableProps()}>
              <TableHead>
                <TableRow>
                  <TableHeader style={{ width: '2.5rem' }} />
                  {headers.map((h) => <TableHeader {...getHeaderProps({ header: h })} key={h.key}>{h.header}</TableHeader>)}
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((row) => {
                  const originalRow = paged.find((r, i) => rowKey(r, i) === row.id);
                  if (!originalRow) return null;
                  const rowId = row.id;
                  const isExpanded = expandedId === rowId;
                  const isCritical = feedMode === 'critical';
                  const isRecon    = feedMode === 'recon';
                  const accentLeft = isCritical ? '3px solid #da1e28' : isRecon ? '3px solid #f1c21b' : undefined;

                  return (
                    <React.Fragment key={rowId}>
                      <TableRow
                        {...getRowProps({ row })}
                        style={{
                          cursor: 'pointer',
                          background: isExpanded
                            ? (isCritical ? '#2a1a1a' : isRecon ? '#2a2510' : '#0f1e1e')
                            : undefined,
                          borderLeft: accentLeft,
                        }}
                        onClick={() => setExpandedId(isExpanded ? null : rowId)}
                      >
                        <TableCell style={{ width: '2.5rem', paddingRight: 0 }}>
                          <span style={{ color: isCritical ? '#da1e28' : isRecon ? '#f1c21b' : '#49B3B2', display: 'flex', alignItems: 'center' }}>
                            {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                          </span>
                        </TableCell>
                        {row.cells.map((cell) => (
                          <TableCell key={cell.id}>
                            {cell.info.header === 'Fill %' ? (
                              <span style={{
                                fontWeight: 700,
                                color: Number(cell.value) < 0.2 ? '#ff8389' : Number(cell.value) < 0.35 ? '#f1c21b' : '#24a148',
                              }}>
                                {(Number(cell.value) * 100).toFixed(1)}%
                              </span>
                            ) : cell.info.header === 'Cash Value' ? (
                              <span>{Number(cell.value).toLocaleString()} {originalRow.Currency}</span>
                            ) : cell.info.header === 'Variance (notes)' ? (
                              <span style={{
                                fontWeight: 700,
                                color: Number(cell.value) > 0 ? '#24a148' : '#ff8389',
                              }}>
                                {cell.value > 0 ? '+' : ''}{cell.value}
                              </span>
                            ) : cell.value}
                          </TableCell>
                        ))}
                      </TableRow>
                      {isExpanded && (
                        <tr>
                          <td colSpan={activeHeaders.length + 1} style={{ padding: 0 }}>
                            <InlineDetailPanel
                              fields={cashDetailFields(originalRow)}
                              accentColor={isCritical ? '#da1e28' : isRecon ? '#f1c21b' : '#49B3B2'}
                            />
                            {/* Request ATM Fill button — only on critical low cash rows */}
                            {isCritical && (
                              <div style={{ padding: '6px 12px 10px' }}>
                                <button
                                  onClick={() => setFillRow(originalRow)}
                                  style={{
                                    display: 'inline-flex', alignItems: 'center', gap: '6px',
                                    padding: '5px 14px', borderRadius: '4px',
                                    background: 'rgba(241,194,27,0.1)', border: '1px solid rgba(241,194,27,0.35)',
                                    color: '#f1c21b', fontSize: '0.78rem', fontWeight: 600,
                                    cursor: 'pointer', fontFamily: 'inherit', transition: 'all 0.15s',
                                  }}
                                  onMouseEnter={e => { e.currentTarget.style.background = 'rgba(241,194,27,0.2)'; }}
                                  onMouseLeave={e => { e.currentTarget.style.background = 'rgba(241,194,27,0.1)'; }}
                                >
                                  ⛽ Request ATM Fill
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
      <Pagination
        totalItems={activeFeed.length}
        pageSize={pageSize}
        page={page}
        pageSizes={[10, 25]}
        onChange={({ page: p }) => setPage(p)}
      />

      {fillRow && (
        <EmailComposerModal
          open={!!fillRow}
          onClose={() => setFillRow(null)}
          type="fill"
          terminalId={fillRow.Terminal_ID || ''}
          siteLocation={fillRow.Site_Location || fillRow.City || ''}
          issue={`Cassette ${fillRow.Cassette_ID || ''} at ${fillRow.Capacity_Pct != null ? (Number(fillRow.Capacity_Pct) * 100).toFixed(1) : '—'}% capacity`}
          currency={fillRow.Currency || ''}
          capacityPct={fillRow.Capacity_Pct != null ? Number(fillRow.Capacity_Pct) * 100 : null}
        />
      )}
    </div>
  );
}
