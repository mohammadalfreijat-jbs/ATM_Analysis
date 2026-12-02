import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Modal,
  Button,
  Select,
  SelectItem,
  TextInput,
  InlineNotification,
} from '@carbon/react';
import { Close, Terminal, Search } from '@carbon/icons-react';
import { useDataContext } from '../data/DataContext';

// ── Constants — JBS 5-step teal palette ──────────────────────────────────────
const TEAL     = '#49B3B2';              // --jbs-teal-500
const TEAL_900 = '#008080';              // --jbs-teal-900
const TEAL_DIM = 'rgba(73,179,178,0.14)';
const TEAL_MID = 'rgba(73,179,178,0.3)';

const STATUS_COLORS = {
  'In Service':                  '#24a148',
  'In Service (Degraded)':       '#f1c21b',
  'In Service (Low Cash)':       '#ff832b',
  'Out of Service':              '#da1e28',
  'Out of Service (Cash Empty)': '#da1e28',
  'Offline / Comm Loss':         '#6f6f6f',
  'Supervisor / Shutdown':       '#8a3ffc',
};

function getStatusColor(state) {
  if (!state) return '#6f6f6f';
  return STATUS_COLORS[state] ?? '#f1c21b';
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function StatusBadge({ state, large = false }) {
  if (!state) return <span style={{ color: '#6f6f6f' }}>—</span>;
  return (
    <span
      style={{
        display:      'inline-block',
        padding:      large ? '3px 10px' : '1px 7px',
        borderRadius: 20,
        fontSize:     large ? '0.78rem' : '0.68rem',
        fontWeight:   600,
        color:        '#f4f4f4',
        background:   getStatusColor(state),
        whiteSpace:   'nowrap',
        lineHeight:   '1.6',
      }}
    >
      {state}
    </span>
  );
}

function SectionHeader({ children }) {
  return (
    <div
      style={{
        fontSize:     '0.72rem',
        fontWeight:   700,
        color:        TEAL,
        textTransform:'uppercase',
        letterSpacing:'0.08em',
        padding:      '0.5rem 0 0.4rem',
        borderBottom: `1px solid #393939`,
        marginBottom: '0.6rem',
      }}
    >
      {children}
    </div>
  );
}

// ── Main Component ────────────────────────────────────────────────────────────
export default function ATMEmulator({ open, onClose }) {
  const {
    endpoints,
    telemetry,
    cashInventory,
    transactions,
    emulatorWithdraw,
    emulatorCrash,
    emulatorFix,
    emulatorFill,
  } = useDataContext();

  // ── State ──────────────────────────────────────────────────────────────────
  const [search,         setSearch]         = useState('');
  const [selectedId,     setSelectedId]     = useState(null);
  const [activeAction,   setActiveAction]   = useState(null); // 'withdraw'|'fill'|'fix'|null
  const [notification,   setNotification]   = useState(null); // { kind, title, msg }
  const [loading,        setLoading]        = useState({});

  // Withdraw form
  const [wCurrency,  setWCurrency]  = useState('');
  const [wAmount,    setWAmount]    = useState('');

  // Fill form
  const [fCurrency,  setFCurrency]  = useState('');
  const [fAmount,    setFAmount]    = useState('');
  const [fDenom,     setFDenom]     = useState('');

  // Crash modal
  const [crashOpen,  setCrashOpen]  = useState(false);
  const [crashReason,setCrashReason]= useState('Hardware Failure');
  const [crashLoading,setCrashLoading]= useState(false);

  const panelRef = useRef(null);

  // ── Escape key ────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!open) return;
    const h = (e) => { if (e.key === 'Escape' && !crashOpen) onClose(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [open, onClose, crashOpen]);

  useEffect(() => {
    if (open && panelRef.current) panelRef.current.focus();
  }, [open]);

  // Reset form state when ATM selection changes
  useEffect(() => {
    setActiveAction(null);
    setNotification(null);
    setWCurrency('');
    setWAmount('');
    setFCurrency('');
    setFAmount('');
    setFDenom('');
  }, [selectedId]);

  // ── Memos ─────────────────────────────────────────────────────────────────
  const atmList = useMemo(
    () => (endpoints || []).filter((e) => e.Endpoint_Type === 'ATM'),
    [endpoints]
  );

  // terminalId → latest telemetry row
  const telemetryMap = useMemo(() => {
    const map = {};
    for (const row of telemetry || []) {
      const tid = row.Terminal_ID;
      if (!tid) continue;
      const existing = map[tid];
      if (!existing) {
        map[tid] = row;
      } else {
        const existTs = existing.Timestamp_UTC ?? existing._id ?? 0;
        const rowTs   = row.Timestamp_UTC      ?? row._id      ?? 0;
        if (rowTs > existTs) map[tid] = row;
      }
    }
    return map;
  }, [telemetry]);

  // terminalId → array of cassette rows
  const cashMap = useMemo(() => {
    const map = {};
    for (const row of cashInventory || []) {
      const tid = row.Terminal_ID;
      if (!tid) continue;
      if (!map[tid]) map[tid] = [];
      map[tid].push(row);
    }
    return map;
  }, [cashInventory]);

  // terminalId → sorted transactions desc
  const txMap = useMemo(() => {
    const map = {};
    for (const row of transactions || []) {
      const tid = row.Terminal_ID;
      if (!tid) continue;
      if (!map[tid]) map[tid] = [];
      map[tid].push(row);
    }
    for (const tid of Object.keys(map)) {
      map[tid].sort((a, b) =>
        (b.Timestamp_UTC ?? '').localeCompare(a.Timestamp_UTC ?? '')
      );
    }
    return map;
  }, [transactions]);

  // ── Derived selection ─────────────────────────────────────────────────────
  const selectedATM = useMemo(
    () => atmList.find((e) => e.Endpoint_ID === selectedId) ?? null,
    [atmList, selectedId]
  );
  const terminalId   = selectedATM?.Terminal_ID ?? selectedATM?.Endpoint_ID ?? null;
  const latestTelem  = terminalId ? (telemetryMap[terminalId] ?? null) : null;
  const opState      = latestTelem?.Operational_State ?? null;
  const cassettes    = terminalId ? (cashMap[terminalId] ?? []) : [];
  const recentTx     = terminalId ? (txMap[terminalId] ?? []).slice(0, 5) : [];
  const currencies   = [...new Set(cassettes.map((c) => c.Currency).filter(Boolean))];

  const isInService  = opState ? opState.includes('In Service')       : false;
  const isOOS        = opState ? opState.includes('Out of Service')    : false;

  // ── Filtered ATM list ─────────────────────────────────────────────────────
  const filteredATMs = useMemo(() => {
    if (!search.trim()) return atmList;
    const q = search.toLowerCase();
    return atmList.filter(
      (e) =>
        (e.Endpoint_ID    ?? '').toLowerCase().includes(q) ||
        (e.Site_Location  ?? '').toLowerCase().includes(q) ||
        (e.City           ?? '').toLowerCase().includes(q)
    );
  }, [atmList, search]);

  // ── Helpers ───────────────────────────────────────────────────────────────
  const setLoad = (key, val) => setLoading((p) => ({ ...p, [key]: val }));

  function toggleAction(action) {
    setActiveAction((prev) => (prev === action ? null : action));
    setNotification(null);
  }

  // ── Action handlers ───────────────────────────────────────────────────────
  async function handleWithdraw(e) {
    e.preventDefault();
    if (!terminalId || !wCurrency || !wAmount) return;
    setLoad('withdraw', true);
    try {
      await emulatorWithdraw(terminalId, Number(wAmount), wCurrency);
      setNotification({ kind: 'success', title: 'Withdrawal complete', msg: `Dispensed ${Number(wAmount).toLocaleString()} ${wCurrency}.` });
      setActiveAction(null);
      setWAmount('');
    } catch (err) {
      setNotification({ kind: 'error', title: 'Withdrawal failed', msg: err.message });
    } finally {
      setLoad('withdraw', false);
    }
  }

  async function handleFill(e) {
    e.preventDefault();
    if (!terminalId || !fAmount || !fDenom) return;
    const currency = fCurrency;
    if (!currency) return;
    setLoad('fill', true);
    try {
      await emulatorFill(terminalId, currency, Number(fAmount), Number(fDenom));
      setNotification({ kind: 'success', title: 'Cash filled', msg: `Added ${Number(fAmount).toLocaleString()} ${currency} to cassette.` });
      setActiveAction(null);
      setFAmount('');
      setFDenom('');
      setFCurrency('');
    } catch (err) {
      setNotification({ kind: 'error', title: 'Fill failed', msg: err.message });
    } finally {
      setLoad('fill', false);
    }
  }

  async function handleFix() {
    if (!terminalId) return;
    setLoad('fix', true);
    try {
      await emulatorFix(terminalId);
      setNotification({ kind: 'success', title: 'ATM restored', msg: 'ATM returned to In Service.' });
      setActiveAction(null);
    } catch (err) {
      setNotification({ kind: 'error', title: 'Fix failed', msg: err.message });
    } finally {
      setLoad('fix', false);
    }
  }

  async function handleCrashConfirm() {
    if (!terminalId) return;
    setCrashLoading(true);
    try {
      await emulatorCrash(terminalId, crashReason);
      setCrashOpen(false);
      setNotification({ kind: 'success', title: 'ATM crashed', msg: `ATM set to Out of Service. Reason: ${crashReason}.` });
    } catch (err) {
      setCrashOpen(false);
      setNotification({ kind: 'error', title: 'Crash failed', msg: err.message });
    } finally {
      setCrashLoading(false);
    }
  }

  if (!open) return null;

  // ── Styles ────────────────────────────────────────────────────────────────
  const inputStyle = {
    background:   '#262626',
    border:       '1px solid #393939',
    borderBottom: `2px solid ${TEAL}`,
    color:        '#f4f4f4',
    fontSize:     '0.875rem',
    padding:      '0.45rem 0.75rem',
    borderRadius: 2,
    outline:      'none',
    width:        '100%',
    fontFamily:   'inherit',
  };

  const labelStyle = {
    display:       'block',
    fontSize:      '0.72rem',
    fontWeight:    600,
    color:         '#8d8d8d',
    marginBottom:  '0.3rem',
    letterSpacing: '0.04em',
    textTransform: 'uppercase',
  };

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <>
      {/* Backdrop — does NOT close on click */}
      <div
        style={{
          position:   'fixed',
          inset:      0,
          zIndex:     55,
          background: 'rgba(0,0,0,0.65)',
        }}
        aria-hidden="true"
      />

      {/* Modal panel */}
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="ATM Emulator"
        tabIndex={-1}
        style={{
          position:      'fixed',
          top:           '5vh',
          left:          '50%',
          transform:     'translateX(-50%)',
          zIndex:        60,
          width:         'min(1100px, 96vw)',
          maxHeight:     '90vh',
          background:    '#262626',
          border:        '1px solid #393939',
          borderTop:     `3px solid ${TEAL}`,
          borderRadius:  2,
          boxShadow:     '0 24px 64px rgba(0,0,0,0.75)',
          outline:       'none',
          display:       'flex',
          flexDirection: 'column',
        }}
      >
        {/* ── Header ──────────────────────────────────────────────────────── */}
        <div
          style={{
            display:        'flex',
            alignItems:     'center',
            justifyContent: 'space-between',
            flexShrink:     0,
            padding:        '1rem 1.5rem',
            borderBottom:   '1px solid #393939',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div
              style={{
                width:          34,
                height:         34,
                background:     TEAL_DIM,
                border:         `1px solid ${TEAL_MID}`,
                borderRadius:   4,
                display:        'flex',
                alignItems:     'center',
                justifyContent: 'center',
              }}
            >
              <Terminal size={18} style={{ color: TEAL }} />
            </div>
            <div>
              <p style={{ fontSize: '0.68rem', textTransform: 'uppercase', letterSpacing: '0.1em', color: '#6f6f6f', margin: 0 }}>
                Simulation
              </p>
              <h2 style={{ fontSize: '1rem', fontWeight: 600, color: '#f4f4f4', margin: 0, lineHeight: 1.2 }}>
                ATM Emulator
              </h2>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close ATM Emulator"
            style={{
              background:     'none',
              border:         'none',
              cursor:         'pointer',
              color:          '#6f6f6f',
              width:          32,
              height:         32,
              display:        'flex',
              alignItems:     'center',
              justifyContent: 'center',
              borderRadius:   2,
              transition:     'color 0.15s, background 0.15s',
            }}
            onMouseEnter={(e) => { e.currentTarget.style.color = '#f4f4f4'; e.currentTarget.style.background = '#393939'; }}
            onMouseLeave={(e) => { e.currentTarget.style.color = '#6f6f6f'; e.currentTarget.style.background = 'none'; }}
          >
            <Close size={20} />
          </button>
        </div>

        {/* ── Body ────────────────────────────────────────────────────────── */}
        <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>

          {/* ── LEFT PANEL: ATM List ───────────────────────────────────────── */}
          <div
            style={{
              width:        280,
              flexShrink:   0,
              borderRight:  '1px solid #393939',
              display:      'flex',
              flexDirection:'column',
              overflow:     'hidden',
            }}
          >
            {/* Search */}
            <div style={{ padding: '0.75rem', borderBottom: '1px solid #393939', flexShrink: 0 }}>
              <div style={{ position: 'relative' }}>
                <Search
                  size={14}
                  style={{
                    position: 'absolute',
                    left:     '0.6rem',
                    top:      '50%',
                    transform:'translateY(-50%)',
                    color:    '#6f6f6f',
                    pointerEvents: 'none',
                  }}
                />
                <input
                  type="text"
                  placeholder="Search ATMs…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  style={{
                    ...inputStyle,
                    paddingLeft: '1.8rem',
                    fontSize:    '0.8rem',
                  }}
                />
              </div>
            </div>

            {/* ATM list */}
            <div style={{ flex: 1, overflowY: 'auto' }}>
              {filteredATMs.length === 0 && (
                <div style={{ padding: '1rem', color: '#6f6f6f', fontSize: '0.8rem', textAlign: 'center' }}>
                  No ATMs found
                </div>
              )}
              {filteredATMs.map((atm) => {
                const tid  = atm.Terminal_ID ?? atm.Endpoint_ID;
                const telem = telemetryMap[tid] ?? null;
                const state = telem?.Operational_State ?? null;
                const isSelected = atm.Endpoint_ID === selectedId;
                return (
                  <div
                    key={atm.Endpoint_ID}
                    onClick={() => setSelectedId(atm.Endpoint_ID)}
                    style={{
                      padding:     '0.65rem 0.75rem',
                      cursor:      'pointer',
                      borderBottom:'1px solid #393939',
                      background:  isSelected ? 'rgba(0,128,128,0.12)' : 'transparent',
                      borderLeft:  isSelected ? `3px solid ${TEAL}` : '3px solid transparent',
                      transition:  'background 0.12s',
                    }}
                    onMouseEnter={(e) => { if (!isSelected) e.currentTarget.style.background = '#2e2e2e'; }}
                    onMouseLeave={(e) => { if (!isSelected) e.currentTarget.style.background = 'transparent'; }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.4rem', marginBottom: '0.2rem' }}>
                      <span style={{ color: '#f4f4f4', fontSize: '0.8rem', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {atm.Endpoint_ID}
                      </span>
                      <StatusBadge state={state} />
                    </div>
                    <div style={{ color: '#8d8d8d', fontSize: '0.72rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {atm.Site_Location ?? '—'}{atm.City ? ` · ${atm.City}` : ''}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Count footer */}
            <div style={{ padding: '0.5rem 0.75rem', borderTop: '1px solid #393939', flexShrink: 0 }}>
              <span style={{ fontSize: '0.7rem', color: '#6f6f6f' }}>
                {filteredATMs.length} of {atmList.length} ATMs
              </span>
            </div>
          </div>

          {/* ── RIGHT PANEL ───────────────────────────────────────────────── */}
          <div style={{ flex: 1, overflowY: 'auto', padding: '1rem 1.25rem' }}>
            {!selectedATM ? (
              <div
                style={{
                  display:        'flex',
                  alignItems:     'center',
                  justifyContent: 'center',
                  height:         '100%',
                  color:          '#6f6f6f',
                  fontSize:       '0.9rem',
                  textAlign:      'center',
                }}
              >
                <div>
                  <Terminal size={32} style={{ color: '#393939', display: 'block', margin: '0 auto 0.75rem' }} />
                  Select an ATM from the list to begin
                </div>
              </div>
            ) : (
              <>
                {/* ── ATM Header ─────────────────────────────────────────── */}
                <div
                  style={{
                    display:      'flex',
                    alignItems:   'flex-start',
                    gap:          '1rem',
                    marginBottom: '1rem',
                    paddingBottom:'0.75rem',
                    borderBottom: '1px solid #393939',
                  }}
                >
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
                      <span style={{ color: '#f4f4f4', fontWeight: 700, fontSize: '1rem' }}>
                        {selectedATM.Endpoint_ID}
                      </span>
                      <StatusBadge state={opState} large />
                    </div>
                    <div style={{ color: '#8d8d8d', fontSize: '0.8rem' }}>
                      {selectedATM.Site_Location ?? '—'}
                      {selectedATM.City    ? ` · ${selectedATM.City}`    : ''}
                      {selectedATM.Country ? ` · ${selectedATM.Country}` : ''}
                    </div>
                  </div>
                </div>

                {/* ── Cash Balances ──────────────────────────────────────── */}
                <SectionHeader>Cash Balances</SectionHeader>
                {cassettes.length === 0 ? (
                  <p style={{ color: '#6f6f6f', fontSize: '0.8rem', marginBottom: '1rem' }}>No cassette data available.</p>
                ) : (
                  <div style={{ overflowX: 'auto', marginBottom: '1rem' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
                      <thead>
                        <tr style={{ borderBottom: '1px solid #393939' }}>
                          {['Currency', 'Denomination', 'Cash Value', 'Note Count', 'Capacity %'].map((h) => (
                            <th
                              key={h}
                              style={{ textAlign: 'left', padding: '0.3rem 0.5rem', color: '#8d8d8d', fontWeight: 600, whiteSpace: 'nowrap' }}
                            >
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {cassettes.map((c, i) => {
                          const pct = c.Capacity_Pct != null
                            ? (c.Capacity_Pct * 100).toFixed(0)
                            : '—';
                          const pctNum = c.Capacity_Pct != null ? c.Capacity_Pct * 100 : null;
                          const pctColor = pctNum === null ? '#6f6f6f'
                            : pctNum >= 50 ? '#24a148'
                            : pctNum >= 20 ? '#f1c21b'
                            : '#da1e28';
                          return (
                            <tr
                              key={i}
                              style={{ borderBottom: '1px solid #2a2a2a' }}
                            >
                              <td style={{ padding: '0.35rem 0.5rem', color: '#f4f4f4', fontWeight: 600 }}>{c.Currency ?? '—'}</td>
                              <td style={{ padding: '0.35rem 0.5rem', color: '#c6c6c6' }}>{c.Denomination ?? '—'}</td>
                              <td style={{ padding: '0.35rem 0.5rem', color: '#c6c6c6' }}>
                                {c.Cash_Value != null ? Number(c.Cash_Value).toLocaleString() : '—'}
                              </td>
                              <td style={{ padding: '0.35rem 0.5rem', color: '#c6c6c6' }}>
                                {c.Note_Count != null ? Number(c.Note_Count).toLocaleString() : '—'}
                              </td>
                              <td style={{ padding: '0.35rem 0.5rem' }}>
                                <span style={{ color: pctColor, fontWeight: 600 }}>
                                  {pctNum !== null ? `${pct}%` : '—'}
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* ── Action Buttons ─────────────────────────────────────── */}
                <SectionHeader>Actions</SectionHeader>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.75rem' }}>
                  {/* Withdraw */}
                  <button
                    disabled={!isInService || loading.withdraw}
                    onClick={() => toggleAction('withdraw')}
                    style={{
                      padding:      '0.45rem 1rem',
                      borderRadius: 2,
                      fontSize:     '0.8rem',
                      fontWeight:   600,
                      cursor:       (!isInService || loading.withdraw) ? 'not-allowed' : 'pointer',
                      border:       '1px solid #24a148',
                      background:   activeAction === 'withdraw' ? '#24a148' : 'transparent',
                      color:        '#24a148',
                      opacity:      (!isInService || loading.withdraw) ? 0.45 : 1,
                      transition:   'background 0.15s, color 0.15s',
                      fontFamily:   'inherit',
                    }}
                    onMouseEnter={(e) => { if (isInService && !loading.withdraw) { e.currentTarget.style.background = '#24a148'; e.currentTarget.style.color = '#fff'; }}}
                    onMouseLeave={(e) => { if (activeAction !== 'withdraw') { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = '#24a148'; }}}
                  >
                    {loading.withdraw ? '…' : '↓ Withdraw'}
                  </button>

                  {/* Fill Cash */}
                  <button
                    disabled={!selectedATM || loading.fill}
                    onClick={() => toggleAction('fill')}
                    style={{
                      padding:      '0.45rem 1rem',
                      borderRadius: 2,
                      fontSize:     '0.8rem',
                      fontWeight:   600,
                      cursor:       (!selectedATM || loading.fill) ? 'not-allowed' : 'pointer',
                      border:       `1px solid ${TEAL}`,
                      background:   activeAction === 'fill' ? TEAL : 'transparent',
                      color:        activeAction === 'fill' ? '#fff' : TEAL,
                      opacity:      (!selectedATM || loading.fill) ? 0.45 : 1,
                      transition:   'background 0.15s, color 0.15s',
                      fontFamily:   'inherit',
                    }}
                    onMouseEnter={(e) => { if (selectedATM && !loading.fill) { e.currentTarget.style.background = TEAL; e.currentTarget.style.color = '#fff'; }}}
                    onMouseLeave={(e) => { if (activeAction !== 'fill') { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = TEAL; }}}
                  >
                    {loading.fill ? '…' : '⬆ Fill Cash'}
                  </button>

                  {/* Crash ATM */}
                  <button
                    disabled={isOOS || !selectedATM}
                    onClick={() => { setNotification(null); setCrashOpen(true); }}
                    style={{
                      padding:      '0.45rem 1rem',
                      borderRadius: 2,
                      fontSize:     '0.8rem',
                      fontWeight:   600,
                      cursor:       (isOOS || !selectedATM) ? 'not-allowed' : 'pointer',
                      border:       '1px solid #da1e28',
                      background:   'transparent',
                      color:        '#da1e28',
                      opacity:      (isOOS || !selectedATM) ? 0.45 : 1,
                      transition:   'background 0.15s, color 0.15s',
                      fontFamily:   'inherit',
                    }}
                    onMouseEnter={(e) => { if (!isOOS && selectedATM) { e.currentTarget.style.background = '#da1e28'; e.currentTarget.style.color = '#fff'; }}}
                    onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = '#da1e28'; }}
                  >
                    💥 Crash ATM
                  </button>

                  {/* Fix ATM */}
                  <button
                    disabled={isInService || !selectedATM || loading.fix}
                    onClick={() => toggleAction('fix')}
                    style={{
                      padding:      '0.45rem 1rem',
                      borderRadius: 2,
                      fontSize:     '0.8rem',
                      fontWeight:   600,
                      cursor:       (isInService || !selectedATM || loading.fix) ? 'not-allowed' : 'pointer',
                      border:       '1px solid #ff832b',
                      background:   activeAction === 'fix' ? '#ff832b' : 'transparent',
                      color:        '#ff832b',
                      opacity:      (isInService || !selectedATM || loading.fix) ? 0.45 : 1,
                      transition:   'background 0.15s, color 0.15s',
                      fontFamily:   'inherit',
                    }}
                    onMouseEnter={(e) => { if (!isInService && selectedATM && !loading.fix) { e.currentTarget.style.background = '#ff832b'; e.currentTarget.style.color = '#fff'; }}}
                    onMouseLeave={(e) => { if (activeAction !== 'fix') { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = '#ff832b'; }}}
                  >
                    {loading.fix ? '…' : '🔧 Fix ATM'}
                  </button>
                </div>

                {/* ── Withdraw Form ──────────────────────────────────────── */}
                {activeAction === 'withdraw' && (
                  <div
                    style={{
                      background:   '#1e1e1e',
                      border:       '1px solid #393939',
                      borderRadius: 4,
                      padding:      '0.875rem 1rem',
                      marginBottom: '0.75rem',
                    }}
                  >
                    <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#24a148', marginBottom: '0.6rem' }}>
                      Withdraw Cash
                    </div>
                    <form onSubmit={handleWithdraw} style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'flex-end' }}>
                      <div style={{ flex: '1 1 140px' }}>
                        <label style={labelStyle}>Currency</label>
                        <select
                          required
                          value={wCurrency}
                          onChange={(e) => setWCurrency(e.target.value)}
                          style={{ ...inputStyle, appearance: 'none' }}
                        >
                          <option value="" disabled>Select currency</option>
                          {currencies.map((c) => (
                            <option key={c} value={c} style={{ background: '#262626' }}>{c}</option>
                          ))}
                        </select>
                      </div>
                      <div style={{ flex: '1 1 140px' }}>
                        <label style={labelStyle}>Amount</label>
                        <input
                          required
                          type="number"
                          min="1"
                          step="1"
                          placeholder="e.g. 200"
                          value={wAmount}
                          onChange={(e) => setWAmount(e.target.value)}
                          style={inputStyle}
                        />
                      </div>
                      <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <button
                          type="submit"
                          disabled={loading.withdraw}
                          style={{
                            padding:      '0.45rem 1.1rem',
                            background:   '#24a148',
                            border:       'none',
                            borderRadius: 2,
                            color:        '#fff',
                            fontSize:     '0.8rem',
                            fontWeight:   600,
                            cursor:       loading.withdraw ? 'not-allowed' : 'pointer',
                            fontFamily:   'inherit',
                          }}
                        >
                          {loading.withdraw ? '…' : 'Withdraw'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveAction(null)}
                          style={{
                            padding:      '0.45rem 0.75rem',
                            background:   'transparent',
                            border:       '1px solid #525252',
                            borderRadius: 2,
                            color:        '#8d8d8d',
                            fontSize:     '0.8rem',
                            cursor:       'pointer',
                            fontFamily:   'inherit',
                          }}
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  </div>
                )}

                {/* ── Fill Cash Form ─────────────────────────────────────── */}
                {activeAction === 'fill' && (
                  <div
                    style={{
                      background:   '#1e1e1e',
                      border:       '1px solid #393939',
                      borderRadius: 4,
                      padding:      '0.875rem 1rem',
                      marginBottom: '0.75rem',
                    }}
                  >
                    <div style={{ fontSize: '0.78rem', fontWeight: 700, color: TEAL, marginBottom: '0.6rem' }}>
                      Fill Cash Cassette
                    </div>
                    <form onSubmit={handleFill} style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'flex-end' }}>
                      <div style={{ flex: '1 1 160px' }}>
                        <label style={labelStyle}>Currency</label>
                        <select
                          required
                          value={fCurrency}
                          onChange={(e) => setFCurrency(e.target.value)}
                          style={{ ...inputStyle, appearance: 'none' }}
                        >
                          <option value="" disabled>Select cassette</option>
                          {currencies.map((c) => (
                            <option key={c} value={c} style={{ background: '#262626' }}>{c}</option>
                          ))}
                        </select>
                      </div>
                      <div style={{ flex: '1 1 130px' }}>
                        <label style={labelStyle}>Add Amount</label>
                        <input
                          required
                          type="number"
                          min="1"
                          step="1"
                          placeholder="e.g. 10000"
                          value={fAmount}
                          onChange={(e) => setFAmount(e.target.value)}
                          style={inputStyle}
                        />
                      </div>
                      <div style={{ flex: '1 1 120px' }}>
                        <label style={labelStyle}>Denomination</label>
                        <input
                          required
                          type="number"
                          min="1"
                          step="1"
                          placeholder="e.g. 20"
                          value={fDenom}
                          onChange={(e) => setFDenom(e.target.value)}
                          style={inputStyle}
                        />
                      </div>
                      <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <button
                          type="submit"
                          disabled={loading.fill}
                          style={{
                            padding:      '0.45rem 1.1rem',
                            background:   TEAL,
                            border:       'none',
                            borderRadius: 2,
                            color:        '#fff',
                            fontSize:     '0.8rem',
                            fontWeight:   600,
                            cursor:       loading.fill ? 'not-allowed' : 'pointer',
                            fontFamily:   'inherit',
                          }}
                        >
                          {loading.fill ? '…' : 'Fill ATM'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveAction(null)}
                          style={{
                            padding:      '0.45rem 0.75rem',
                            background:   'transparent',
                            border:       '1px solid #525252',
                            borderRadius: 2,
                            color:        '#8d8d8d',
                            fontSize:     '0.8rem',
                            cursor:       'pointer',
                            fontFamily:   'inherit',
                          }}
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  </div>
                )}

                {/* ── Fix ATM Inline Confirm ─────────────────────────────── */}
                {activeAction === 'fix' && (
                  <div
                    style={{
                      background:   '#1e1e1e',
                      border:       '1px solid #393939',
                      borderRadius: 4,
                      padding:      '0.75rem 1rem',
                      marginBottom: '0.75rem',
                      display:      'flex',
                      alignItems:   'center',
                      gap:          '0.75rem',
                      flexWrap:     'wrap',
                    }}
                  >
                    <span style={{ color: '#c6c6c6', fontSize: '0.82rem' }}>
                      🔧 Restore this ATM to service?
                    </span>
                    <button
                      onClick={handleFix}
                      disabled={loading.fix}
                      style={{
                        padding:      '0.4rem 0.9rem',
                        background:   '#ff832b',
                        border:       'none',
                        borderRadius: 2,
                        color:        '#fff',
                        fontSize:     '0.8rem',
                        fontWeight:   600,
                        cursor:       loading.fix ? 'not-allowed' : 'pointer',
                        fontFamily:   'inherit',
                      }}
                    >
                      {loading.fix ? '…' : 'Confirm Fix'}
                    </button>
                    <button
                      onClick={() => setActiveAction(null)}
                      style={{
                        padding:      '0.4rem 0.75rem',
                        background:   'transparent',
                        border:       '1px solid #525252',
                        borderRadius: 2,
                        color:        '#8d8d8d',
                        fontSize:     '0.8rem',
                        cursor:       'pointer',
                        fontFamily:   'inherit',
                      }}
                    >
                      Cancel
                    </button>
                  </div>
                )}

                {/* ── Inline Notification ────────────────────────────────── */}
                {notification && (
                  <div style={{ marginBottom: '0.75rem' }}>
                    <InlineNotification
                      kind={notification.kind}
                      title={notification.title}
                      subtitle={notification.msg}
                      onCloseButtonClick={() => setNotification(null)}
                      lowContrast
                    />
                  </div>
                )}

                {/* ── Recent Transactions ────────────────────────────────── */}
                <SectionHeader>Recent Transactions</SectionHeader>
                {recentTx.length === 0 ? (
                  <p style={{ color: '#6f6f6f', fontSize: '0.8rem' }}>No transactions found for this ATM.</p>
                ) : (
                  <div style={{ overflowX: 'auto' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem' }}>
                      <thead>
                        <tr style={{ borderBottom: '1px solid #393939' }}>
                          {['Type', 'Amount', 'Currency', 'Status', 'Time'].map((h) => (
                            <th
                              key={h}
                              style={{ textAlign: 'left', padding: '0.3rem 0.5rem', color: '#8d8d8d', fontWeight: 600, whiteSpace: 'nowrap' }}
                            >
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {recentTx.map((tx, i) => {
                          const statusColor =
                            tx.Status === 'Approved'  ? '#24a148' :
                            tx.Status === 'Declined'  ? '#da1e28' :
                            tx.Status === 'Reversed'  ? '#f1c21b' : '#8d8d8d';
                          return (
                            <tr key={tx.Transaction_ID ?? i} style={{ borderBottom: '1px solid #2a2a2a' }}>
                              <td style={{ padding: '0.3rem 0.5rem', color: '#c6c6c6' }}>{tx.Transaction_Type ?? '—'}</td>
                              <td style={{ padding: '0.3rem 0.5rem', color: '#f4f4f4', fontWeight: 600 }}>
                                {tx.Amount != null ? Number(tx.Amount).toLocaleString() : '—'}
                              </td>
                              <td style={{ padding: '0.3rem 0.5rem', color: '#c6c6c6' }}>{tx.Currency ?? '—'}</td>
                              <td style={{ padding: '0.3rem 0.5rem' }}>
                                <span style={{ color: statusColor, fontWeight: 600 }}>{tx.Status ?? '—'}</span>
                              </td>
                              <td style={{ padding: '0.3rem 0.5rem', color: '#6f6f6f', whiteSpace: 'nowrap' }}>
                                {tx.Timestamp_UTC ? tx.Timestamp_UTC.slice(0, 19).replace('T', ' ') : '—'}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* ── Crash ATM Carbon Modal ─────────────────────────────────────────── */}
      {crashOpen && (
        <Modal
          open={crashOpen}
          modalHeading="Simulate ATM Crash"
          primaryButtonText={crashLoading ? 'Crashing…' : 'Confirm Crash'}
          secondaryButtonText="Cancel"
          danger
          onRequestClose={() => setCrashOpen(false)}
          onSecondarySubmit={() => setCrashOpen(false)}
          onRequestSubmit={handleCrashConfirm}
          primaryButtonDisabled={crashLoading}
          size="sm"
        >
          <div style={{ marginBottom: '1rem' }}>
            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#c6c6c6', marginBottom: '0.4rem' }}>
              Crash Reason
            </label>
            <select
              value={crashReason}
              onChange={(e) => setCrashReason(e.target.value)}
              style={{
                width:         '100%',
                appearance:    'none',
                background:    '#262626',
                border:        '1px solid #393939',
                borderBottom:  '2px solid #da1e28',
                color:         '#f4f4f4',
                fontSize:      '0.875rem',
                padding:       '0.5rem 2.5rem 0.5rem 0.75rem',
                borderRadius:  2,
                outline:       'none',
                cursor:        'pointer',
                fontFamily:    'inherit',
              }}
            >
              {['Hardware Failure', 'Software Error', 'Network Loss', 'Power Outage'].map((r) => (
                <option key={r} value={r} style={{ background: '#262626' }}>{r}</option>
              ))}
            </select>
          </div>
          <p style={{ fontSize: '0.8rem', color: '#8d8d8d' }}>
            This will set the ATM's operational state to <strong style={{ color: '#da1e28' }}>Out of Service</strong> and
            create a P1 incident ticket in the system.
          </p>
        </Modal>
      )}
    </>
  );
}
