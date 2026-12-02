import React, { useMemo, useState } from 'react';
import {
  Grid, Column, Tile, Loading, InlineNotification, Tag,
  DataTable, TableContainer, Table, TableHead, TableRow,
  TableHeader, TableBody, TableCell, Select, SelectItem,
} from '@carbon/react';
import { SimpleBarChart } from '@carbon/charts-react';
import { useATMData } from '../hooks/useATMData';
import KPITile from '../components/KPITile';
import EmailComposerModal from '../components/EmailComposerModal';
import '@carbon/charts-react/styles.css';
import { TEAL_500, STATUS_CRITICAL } from '../styles/chartPalette';

const PAGE_HEADER = {
  padding: '1.5rem 1rem 0.5rem',
  borderBottom: '1px solid rgba(73,179,178,0.14)',
  marginBottom: '1.5rem',
};

const PRIORITY_COLOR = {
  'P1 - Critical': 'red',
  'P2 - High':     'orange',
  'P3 - Medium':   'yellow',
};

export default function BranchManagerDashboard({ theme = 'g100' }) {
  const {
    branches, endpoints,
    cashInventory, transactions, incidents,
    loading, error,
  } = useATMData();

  // ── Branch selector state ─────────────────────────────────────────────────
  const [selectedBranchId, setSelectedBranchId] = useState('');
  const [fillRow,  setFillRow]  = useState(null); // cassette for fill email
  const [emailInc, setEmailInc] = useState(null); // incident for support email

  // Once branches load, default to the first one
  const activeBranchId = selectedBranchId || (branches.length > 0 ? branches[0].Branch_ID : '');
  const activeBranch   = branches.find((b) => b.Branch_ID === activeBranchId) || null;

  // Set of terminal IDs assigned to this branch
  const branchTerminalIds = useMemo(
    () => new Set(activeBranch ? activeBranch.Terminal_IDs : []),
    [activeBranch],
  );

  // ── Branch-scoped endpoint metadata (for device descriptions) ────────────
  const branchEndpoints = useMemo(
    () => endpoints.filter((e) => branchTerminalIds.has(e.Endpoint_ID)),
    [endpoints, branchTerminalIds],
  );

  // Quick lookup: terminalId → endpoint metadata
  const endpointMap = useMemo(() => {
    const map = {};
    endpoints.forEach((e) => { map[e.Endpoint_ID] = e; });
    return map;
  }, [endpoints]);

  // ── Branch-scoped filtered datasets ──────────────────────────────────────
  const branchCash         = useMemo(() => cashInventory.filter((c)  => branchTerminalIds.has(c.Terminal_ID)),  [cashInventory,  branchTerminalIds]);
  const branchTransactions = useMemo(() => transactions.filter((t)   => branchTerminalIds.has(t.Terminal_ID)),  [transactions,   branchTerminalIds]);
  const branchIncidents    = useMemo(() => incidents.filter((i)      => branchTerminalIds.has(i.Terminal_ID)),  [incidents,      branchTerminalIds]);

  // ── KPI computations ─────────────────────────────────────────────────────
  const kpis = useMemo(() => {
    const uniqueTerminals = branchTerminalIds.size;
    const cashAtRisk = branchCash.filter((c) => {
      const pct = Number(c.Capacity_Pct) <= 1 ? Number(c.Capacity_Pct) * 100 : Number(c.Capacity_Pct);
      return pct < 20;
    }).length;

    const totalTx    = branchTransactions.length;
    const approvedTx = branchTransactions.filter((t) => t.Transaction_Status === 'Approved').length;
    const approvalRate = totalTx ? ((approvedTx / totalTx) * 100).toFixed(1) : 0;

    const openIncidents = branchIncidents.filter((i) => i.Ticket_Status !== 'Resolved').length;

    return { uniqueTerminals, cashAtRisk, approvalRate, openIncidents };
  }, [branchTerminalIds, branchCash, branchTransactions, branchIncidents]);

  // ── Chart: cash capacity per terminal ─────────────────────────────────────
  const cashPerTerminal = useMemo(() => {
    const terminalMin = {};
    branchCash.forEach((c) => {
      const id  = c.Terminal_ID;
      const pct = Number(c.Capacity_Pct) <= 1 ? Number(c.Capacity_Pct) * 100 : Number(c.Capacity_Pct);
      if (!(id in terminalMin) || pct < terminalMin[id]) terminalMin[id] = pct;
    });
    return Object.entries(terminalMin)
      .map(([terminal, value]) => ({ group: 'Min Capacity %', key: terminal, value: +value.toFixed(1) }))
      .sort((a, b) => a.value - b.value);
  }, [branchCash]);

  // ── Chart: transaction volume per terminal ────────────────────────────────
  const txPerTerminal = useMemo(() => {
    const counts = {};
    branchTransactions.forEach((t) => {
      const id = t.Terminal_ID || 'Unknown';
      counts[id] = (counts[id] || 0) + 1;
    });
    return Object.entries(counts)
      .map(([terminal, value]) => ({ group: 'Transactions', key: terminal, value }))
      .sort((a, b) => b.value - a.value);
  }, [branchTransactions]);

  // ── At-risk cassettes table ───────────────────────────────────────────────
  const atRiskCassettes = useMemo(() => {
    return branchCash
      .map((c) => ({
        ...c,
        _capacityPct: Number(c.Capacity_Pct) <= 1 ? Number(c.Capacity_Pct) * 100 : Number(c.Capacity_Pct),
      }))
      .filter((c) => c._capacityPct < 20)
      .sort((a, b) => a._capacityPct - b._capacityPct)
      .slice(0, 15)
      .map((c, i) => ({
        id: `${c.Terminal_ID}-${c.Cassette_ID || i}`,
        terminal:  c.Terminal_ID || '—',
        location:  endpointMap[c.Terminal_ID]?.Site_Location || '—',
        cassette:  c.Cassette_ID || '—',
        capacity:  `${c._capacityPct.toFixed(1)}%`,
        depletion: c.Forecasted_Depletion_Date || c.Forecasted_Depletion || '—',
        status:    'At Risk',
      }));
  }, [branchCash, endpointMap]);

  // ── Open incidents table — with device description ────────────────────────
  const openIncidentRows = useMemo(() => {
    const priorityOrder = { 'P1 - Critical': 0, 'P2 - High': 1, 'P3 - Medium': 2 };
    return branchIncidents
      .filter((i) => i.Ticket_Status !== 'Resolved')
      .sort((a, b) => (priorityOrder[a.Priority] ?? 9) - (priorityOrder[b.Priority] ?? 9))
      .slice(0, 15)
      .map((i, idx) => {
        const ep = endpointMap[i.Terminal_ID];
        return {
          id:          i.Ticket_ID || String(idx),
          ticketId:    i.Ticket_ID || '—',
          terminal:    i.Terminal_ID || '—',
          deviceDesc:  ep ? `${ep.Site_Location} · ${ep.Endpoint_Type}` : (i.Site_Location || '—'),
          category:    i.Category || '—',
          description: i.Root_Cause || i.Resolution_Method || '—',
          priority:    i.Priority || '—',
          status:      i.Ticket_Status || '—',
          sla:         i.SLA_Target_Mins ? `${i.SLA_Target_Mins} min` : (i.SLA_Target || '—'),
        };
      });
  }, [branchIncidents, endpointMap]);

  // ── Assigned ATM device list ──────────────────────────────────────────────
  const deviceRows = useMemo(() => {
    return branchEndpoints.map((e, i) => ({
      id:       e.Endpoint_ID || String(i),
      termId:   e.Endpoint_ID,
      type:     e.Endpoint_Type || '—',
      location: e.Site_Location || '—',
      city:     e.City || '—',
    }));
  }, [branchEndpoints]);

  if (loading) return <div style={{ padding: '2rem' }}><Loading small description="Loading Branch Manager Dashboard…" /></div>;
  if (error)   return <div style={{ padding: '1rem' }}><InlineNotification kind="error" title="Data error" subtitle={error} hideCloseButton /></div>;

  const chartTheme = theme === 'g100' ? 'g100' : 'white';

  const cassetteHeaders = [
    { key: 'terminal',  header: 'Terminal' },
    { key: 'location',  header: 'Location' },
    { key: 'cassette',  header: 'Cassette ID' },
    { key: 'capacity',  header: 'Capacity %' },
    { key: 'depletion', header: 'Forecasted Depletion' },
    { key: 'status',    header: 'Status' },
  ];

  const incidentHeaders = [
    { key: 'ticketId',    header: 'Ticket ID' },
    { key: 'terminal',    header: 'Terminal' },
    { key: 'deviceDesc',  header: 'Device / Location' },
    { key: 'category',    header: 'Category' },
    { key: 'description', header: 'Incident Description' },
    { key: 'priority',    header: 'Priority' },
    { key: 'status',      header: 'Status' },
    { key: 'sla',         header: 'SLA Target' },
  ];

  const deviceHeaders = [
    { key: 'termId',   header: 'Terminal ID' },
    { key: 'type',     header: 'Type' },
    { key: 'location', header: 'Site Location' },
    { key: 'city',     header: 'City' },
  ];

  return (
    <div className="jbs-page-content">

      {/* ── Page Header + Branch Selector ── */}
      <div style={PAGE_HEADER}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <h2 style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--cds-text-primary, #f4f4f4)', margin: 0 }}>
              Branch Manager Dashboard
            </h2>
            <p style={{ fontSize: '0.8rem', color: 'var(--cds-text-secondary, #c6c6c6)', marginTop: '0.25rem' }}>
              {activeBranch
                ? `${activeBranch.Branch_Name} · ${activeBranch.City}, ${activeBranch.Country} · Manager: ${activeBranch.Manager}`
                : 'Local Operations — Cash Levels, Transactions & Active Incidents'}
            </p>
          </div>

          {/* Branch picker */}
          <div style={{ minWidth: '280px' }}>
            <Select
              id="branch-select"
              labelText="Branch / Zone"
              value={activeBranchId}
              onChange={(e) => setSelectedBranchId(e.target.value)}
              size="sm"
            >
              {branches.map((b) => (
                <SelectItem key={b.Branch_ID} value={b.Branch_ID} text={`${b.Branch_Name} (${b.City})`} />
              ))}
            </Select>
          </div>
        </div>
      </div>

      {/* ── Row 1 KPIs ── */}
      <Grid>
        <Column sm={4} md={4} lg={4}>
          <KPITile
            title="Terminals in Branch"
            value={kpis.uniqueTerminals}
            variant="default"
            subtitle={`ATMs & devices assigned to ${activeBranch?.Branch_Name || 'this branch'}`}
          />
        </Column>
        <Column sm={4} md={4} lg={4}>
          <KPITile
            title="Cassettes at Risk"
            value={kpis.cashAtRisk}
            variant={kpis.cashAtRisk === 0 ? 'success' : kpis.cashAtRisk <= 3 ? 'warning' : 'critical'}
            subtitle="Cassettes below 20% capacity"
            lowerIsBetter
          />
        </Column>
        <Column sm={4} md={4} lg={4}>
          <KPITile
            title="Transaction Approval Rate"
            value={`${kpis.approvalRate}`}
            unit="%"
            variant={Number(kpis.approvalRate) >= 95 ? 'success' : Number(kpis.approvalRate) >= 85 ? 'warning' : 'critical'}
            subtitle="Approved / total transactions in branch"
          />
        </Column>
        <Column sm={4} md={4} lg={4}>
          <KPITile
            title="Open Incidents"
            value={kpis.openIncidents}
            variant={kpis.openIncidents === 0 ? 'success' : kpis.openIncidents <= 3 ? 'warning' : 'critical'}
            subtitle="Unresolved tickets for branch ATMs"
            lowerIsBetter
          />
        </Column>
      </Grid>

      <div style={{ marginTop: '1.5rem' }} />

      {/* ── Row 2 Charts ── */}
      <Grid>
        <Column sm={4} md={8} lg={8}>
          <Tile>
            <p className="jbs-chart-title">Cash Capacity % by Terminal</p>
            <p style={{ fontSize: '0.75rem', color: 'var(--cds-text-helper, #8d8d8d)', marginBottom: '0.75rem', marginTop: '-0.5rem' }}>
              Minimum cassette capacity per branch terminal · sorted at-risk first
            </p>
            {cashPerTerminal.length === 0 ? (
              <p style={{ color: 'var(--cds-text-secondary, #c6c6c6)', fontSize: '0.85rem', padding: '1rem 0' }}>
                No cash inventory data for this branch.
              </p>
            ) : (
              <SimpleBarChart
                data={cashPerTerminal}
                options={{
                  title: '',
                  axes: {
                    left:   { mapsTo: 'value', title: 'Min Capacity %', domain: [0, 100], ticks: { formatter: (v) => `${v}%` } },
                    bottom: { mapsTo: 'key', scaleType: 'labels' },
                  },
                  height: '260px',
                  theme: chartTheme,
                  color: { scale: { 'Min Capacity %': STATUS_CRITICAL }, gradient: { enabled: false } },
                  toolbar: { enabled: false },
                  legend: { enabled: false },
                  grid: { x: { enabled: false }, y: { enabled: true } },
                }}
              />
            )}
          </Tile>
        </Column>
        <Column sm={4} md={4} lg={4}>
          <Tile>
            <p className="jbs-chart-title">Transaction Volume by Terminal</p>
            <p style={{ fontSize: '0.75rem', color: 'var(--cds-text-helper, #8d8d8d)', marginBottom: '0.75rem', marginTop: '-0.5rem' }}>
              Count of transactions per branch terminal
            </p>
            {txPerTerminal.length === 0 ? (
              <p style={{ color: 'var(--cds-text-secondary, #c6c6c6)', fontSize: '0.85rem', padding: '1rem 0' }}>
                No transaction data for this branch.
              </p>
            ) : (
              <SimpleBarChart
                data={txPerTerminal}
                options={{
                  title: '',
                  axes: {
                    left:   { mapsTo: 'value', title: 'Transactions' },
                    bottom: { mapsTo: 'key', scaleType: 'labels' },
                  },
                  height: '260px',
                  theme: chartTheme,
                  color: { scale: { Transactions: TEAL_500 } },
                  toolbar: { enabled: false },
                  legend: { enabled: false },
                  grid: { x: { enabled: false }, y: { enabled: true } },
                }}
              />
            )}
          </Tile>
        </Column>
      </Grid>

      <div style={{ marginTop: '1.5rem' }} />

      {/* ── Row 3: Assigned Devices + At-Risk Cassettes ── */}
      <Grid>
        {/* Assigned devices list */}
        <Column sm={4} md={4} lg={4}>
          <Tile>
            <p className="jbs-chart-title" style={{ marginBottom: '0.75rem' }}>
              Assigned Devices ({deviceRows.length})
            </p>
            {deviceRows.length === 0 ? (
              <p style={{ color: 'var(--cds-text-secondary, #c6c6c6)', fontSize: '0.85rem' }}>No devices assigned to this branch.</p>
            ) : (
              <DataTable rows={deviceRows} headers={deviceHeaders} size="sm">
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
                                {cell.info.header === 'termId'
                                  ? <span style={{ fontFamily: 'monospace', fontSize: '0.8rem', color: 'var(--cds-link-primary, #78a9ff)' }}>{cell.value}</span>
                                  : cell.info.header === 'type'
                                    ? <Tag type="teal" size="sm">{cell.value}</Tag>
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

        {/* At-risk cassettes */}
        <Column sm={4} md={8} lg={8}>
          <Tile>
            <p className="jbs-chart-title" style={{ marginBottom: '0.75rem' }}>
              Cassettes at Risk — Capacity &lt; 20%
            </p>
            {atRiskCassettes.length === 0 ? (
              <p style={{ color: '#24a148', fontSize: '0.85rem' }}>✓ No cassettes currently below 20% capacity in this branch.</p>
            ) : (
              <DataTable rows={atRiskCassettes} headers={cassetteHeaders} size="sm">
                {({ rows, headers, getTableProps, getHeaderProps, getRowProps }) => (
                  <TableContainer>
                    <Table {...getTableProps()}>
                      <TableHead>
                        <TableRow>
                          {headers.map((h) => <TableHeader key={h.key} {...getHeaderProps({ header: h })}>{h.header}</TableHeader>)}
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {rows.map((row) => {
                          const cassette = atRiskCassettes.find((c) => c.id === row.id);
                          return (
                          <TableRow key={row.id} {...getRowProps({ row })}>
                            {row.cells.map((cell) => (
                              <TableCell key={cell.id}>
                                {cell.info.header === 'status'
                                  ? <Tag type="red" size="sm">{cell.value}</Tag>
                                  : cell.info.header === 'capacity'
                                    ? <span style={{ color: '#da1e28', fontWeight: 600 }}>{cell.value}</span>
                                    : cell.value}
                              </TableCell>
                            ))}
                            <TableCell>
                              <button
                                onClick={() => cassette && setFillRow(branchCash.find((c) => c.Terminal_ID === cassette.terminal && (c.Cassette_ID || '') === (cassette.cassette === '—' ? '' : cassette.cassette)) || { Terminal_ID: cassette?.terminal, Site_Location: cassette?.location, Cassette_ID: cassette?.cassette, Capacity_Pct: parseFloat(cassette?._capacityPct) / 100 })}
                                style={{
                                  display: 'inline-flex', alignItems: 'center', gap: '4px',
                                  padding: '2px 9px', borderRadius: '4px',
                                  background: 'rgba(241,194,27,0.1)', border: '1px solid rgba(241,194,27,0.3)',
                                  color: '#f1c21b', fontSize: '0.68rem', fontWeight: 600,
                                  cursor: 'pointer', fontFamily: 'inherit', transition: 'all 0.15s',
                                  whiteSpace: 'nowrap',
                                }}
                                onMouseEnter={e => { e.currentTarget.style.background = 'rgba(241,194,27,0.2)'; }}
                                onMouseLeave={e => { e.currentTarget.style.background = 'rgba(241,194,27,0.1)'; }}
                              >
                                ⛽ Request Fill
                              </button>
                            </TableCell>
                          </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </TableContainer>
                )}
              </DataTable>
            )}
          </Tile>
        </Column>
      </Grid>

      <div style={{ marginTop: '1.5rem' }} />

      {/* ── Row 4: Open Incidents with device description ── */}
      <Grid>
        <Column sm={4} md={16} lg={16}>
          <Tile>
            <p className="jbs-chart-title" style={{ marginBottom: '0.75rem' }}>
              Open Incidents — Branch ATMs (up to 15, sorted by priority)
            </p>
            {openIncidentRows.length === 0 ? (
              <p style={{ color: '#24a148', fontSize: '0.85rem' }}>✓ No open incidents for ATMs in this branch.</p>
            ) : (
              <DataTable rows={openIncidentRows} headers={incidentHeaders} size="sm">
                {({ rows, headers, getTableProps, getHeaderProps, getRowProps }) => (
                  <TableContainer>
                    <Table {...getTableProps()}>
                      <TableHead>
                        <TableRow>
                          {headers.map((h) => (
                            <TableHeader
                              key={h.key}
                              {...getHeaderProps({ header: h })}
                              style={h.key === 'description' || h.key === 'deviceDesc' ? { minWidth: '200px' } : {}}
                            >
                              {h.header}
                            </TableHeader>
                          ))}
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {rows.map((row) => {
                          const inc = openIncidentRows.find((r) => r.id === row.id);
                          return (
                          <TableRow key={row.id} {...getRowProps({ row })}>
                            {row.cells.map((cell) => (
                              <TableCell key={cell.id}>
                                {cell.info.header === 'priority' ? (
                                  <Tag type={PRIORITY_COLOR[cell.value] || 'gray'} size="sm">{cell.value}</Tag>
                                ) : cell.info.header === 'status' ? (
                                  <Tag
                                    type={
                                      cell.value === 'Open'       ? 'red'    :
                                      cell.value === 'In Progress'? 'orange' :
                                      cell.value === 'Escalated'  ? 'purple' :
                                      cell.value === 'Dispatched' ? 'blue'   : 'gray'
                                    }
                                    size="sm"
                                  >
                                    {cell.value}
                                  </Tag>
                                ) : cell.info.header === 'terminal' ? (
                                  <span style={{ fontFamily: 'monospace', fontSize: '0.8rem', color: 'var(--cds-link-primary, #78a9ff)' }}>
                                    {cell.value}
                                  </span>
                                ) : cell.info.header === 'description' ? (
                                  <span style={{ fontSize: '0.8rem', color: 'var(--cds-text-primary, #f4f4f4)' }}>
                                    {cell.value}
                                  </span>
                                ) : (
                                  cell.value
                                )}
                              </TableCell>
                            ))}
                            <TableCell>
                              <button
                                onClick={() => inc && setEmailInc(branchIncidents.find((i) => i.Ticket_ID === inc.ticketId) || { Terminal_ID: inc?.terminal, Site_Location: endpointMap[inc?.terminal]?.Site_Location || '', Root_Cause: inc?.description, Ticket_ID: inc?.ticketId, Priority: inc?.priority })}
                                style={{
                                  display: 'inline-flex', alignItems: 'center', gap: '4px',
                                  padding: '2px 9px', borderRadius: '4px',
                                  background: 'rgba(218,30,40,0.1)', border: '1px solid rgba(218,30,40,0.3)',
                                  color: '#ff8389', fontSize: '0.68rem', fontWeight: 600,
                                  cursor: 'pointer', fontFamily: 'inherit', transition: 'all 0.15s',
                                  whiteSpace: 'nowrap',
                                }}
                                onMouseEnter={e => { e.currentTarget.style.background = 'rgba(218,30,40,0.2)'; }}
                                onMouseLeave={e => { e.currentTarget.style.background = 'rgba(218,30,40,0.1)'; }}
                              >
                                ✉ Email Support
                              </button>
                            </TableCell>
                          </TableRow>
                          );
                        })}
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

      {/* ── Email Modals ── */}
      {fillRow && (
        <EmailComposerModal
          open={!!fillRow}
          onClose={() => setFillRow(null)}
          type="fill"
          terminalId={fillRow.Terminal_ID || ''}
          siteLocation={fillRow.Site_Location || endpointMap[fillRow.Terminal_ID]?.Site_Location || ''}
          issue={`Cassette ${fillRow.Cassette_ID || ''} at ${fillRow.Capacity_Pct != null ? (Number(fillRow.Capacity_Pct) <= 1 ? (Number(fillRow.Capacity_Pct) * 100).toFixed(1) : Number(fillRow.Capacity_Pct).toFixed(1)) : '—'}% capacity`}
          currency={fillRow.Currency || ''}
          capacityPct={fillRow.Capacity_Pct != null ? (Number(fillRow.Capacity_Pct) <= 1 ? Number(fillRow.Capacity_Pct) * 100 : Number(fillRow.Capacity_Pct)) : null}
        />
      )}
      {emailInc && (
        <EmailComposerModal
          open={!!emailInc}
          onClose={() => setEmailInc(null)}
          type="sla"
          terminalId={emailInc.Terminal_ID || ''}
          siteLocation={emailInc.Site_Location || endpointMap[emailInc.Terminal_ID]?.Site_Location || ''}
          issue={emailInc.Root_Cause || emailInc.Category || 'incident'}
          ticketId={emailInc.Ticket_ID || ''}
          priority={emailInc.Priority || ''}
        />
      )}
    </div>
  );
}
