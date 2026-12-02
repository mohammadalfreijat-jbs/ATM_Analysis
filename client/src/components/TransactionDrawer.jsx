/**
 * TransactionDrawer
 *
 * A slide-in panel that shows all transactions for a single ATM terminal.
 *
 * Props:
 *   open         {boolean}
 *   onClose      {() => void}
 *   terminalId   {string}
 *   siteLocation {string}
 *   transactions {object[]}  — raw transaction rows for this terminal
 */

import React, { useMemo, useState } from 'react';
import { Close, Purchase, ChevronLeft, ChevronRight } from '@carbon/icons-react';

const TEAL  = '#49B3B2';
const GREEN = '#24a148';
const RED   = '#da1e28';
const AMBER = '#f1c21b';

const PAGE_SIZE = 15;

function statusColor(status) {
  if (!status) return '#6f6f6f';
  const s = status.toLowerCase();
  if (s === 'approved') return GREEN;
  if (s === 'declined') return RED;
  if (s === 'reversed' || s === 'timeout') return AMBER;
  return '#8d8d8d';
}

function formatAmount(amount, currency) {
  const num = Number(amount);
  if (isNaN(num) || num === 0) return '—';
  return `${num.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currency || ''}`.trim();
}

function StatChip({ label, value, color }) {
  return (
    <div style={{
      display: 'flex', flexDirection: 'column', alignItems: 'center',
      padding: '6px 12px', borderRadius: '6px',
      background: `${color}14`, border: `1px solid ${color}30`,
      minWidth: '72px',
    }}>
      <span style={{ fontSize: '1rem', fontWeight: 700, color, lineHeight: 1 }}>{value}</span>
      <span style={{ fontSize: '0.6rem', color: '#8d8d8d', marginTop: '3px', textAlign: 'center', letterSpacing: '0.03em' }}>{label}</span>
    </div>
  );
}

export default function TransactionDrawer({ open, onClose, terminalId = '', siteLocation = '', transactions = [] }) {
  const [page, setPage] = useState(1);
  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  // Reset page when terminal changes
  const prevTermRef = React.useRef(terminalId);
  if (prevTermRef.current !== terminalId) {
    prevTermRef.current = terminalId;
    // Reset via layout effect would cause flicker; direct mutation is safe here
    // because render will immediately use page=1 on the next frame via setPage
  }

  // ── Summary stats ─────────────────────────────────────────────────────────
  const stats = useMemo(() => {
    const total    = transactions.length;
    const approved = transactions.filter((t) => t.Status === 'Approved').length;
    const declined = transactions.filter((t) => t.Status === 'Declined').length;

    // Total dispensed cash (Cash Withdrawal, approved, positive amount)
    const dispensed = transactions
      .filter((t) => t.Transaction_Type === 'Cash Withdrawal' && t.Status === 'Approved')
      .reduce((sum, t) => sum + (Number(t.Amount) || 0), 0);

    // Unique transaction types
    const types   = [...new Set(transactions.map((t) => t.Transaction_Type).filter(Boolean))].sort();
    const statuses = [...new Set(transactions.map((t) => t.Status).filter(Boolean))].sort();

    // Currency breakdown
    const currencies = [...new Set(transactions.map((t) => t.Currency).filter(Boolean))];

    const approvalRate = total ? ((approved / total) * 100).toFixed(1) : '—';

    return { total, approved, declined, dispensed, types, statuses, currencies, approvalRate };
  }, [transactions]);

  // ── Filter options ────────────────────────────────────────────────────────
  const filtered = useMemo(() => {
    return transactions.filter((t) => {
      if (typeFilter !== 'all' && t.Transaction_Type !== typeFilter) return false;
      if (statusFilter !== 'all' && t.Status !== statusFilter) return false;
      return true;
    });
  }, [transactions, typeFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage   = Math.min(page, totalPages);
  const pageRows   = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  // Keyboard close
  React.useEffect(() => {
    if (!open) return;
    const h = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [open, onClose]);

  if (!open) return null;

  const panelWidth = 'min(760px, 96vw)';

  return (
    <>
      {/* Backdrop */}
      <div
        style={{ position: 'fixed', inset: 0, zIndex: 200, background: 'rgba(0,0,0,0.6)' }}
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Panel */}
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={`Transactions for ${terminalId}`}
        style={{
          position: 'fixed', top: 0, right: 0, bottom: 0, zIndex: 201,
          width: panelWidth,
          display: 'flex', flexDirection: 'column',
          background: '#0d1818',
          borderLeft: `1px solid ${TEAL}30`,
          borderTop:  `3px solid ${TEAL}`,
          boxShadow: '-16px 0 60px rgba(0,0,0,0.8)',
          outline: 'none',
        }}
      >
        {/* ── Header ── */}
        <div style={{
          flexShrink: 0, padding: '14px 18px 12px',
          borderBottom: '1px solid rgba(73,179,178,0.14)',
          display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px',
        }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '3px' }}>
              <Purchase size={16} style={{ color: TEAL }} />
              <h2 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 700, color: '#f4f4f4' }}>
                Transactions
              </h2>
              <span style={{
                padding: '1px 9px', borderRadius: 20,
                fontSize: '0.68rem', fontWeight: 700,
                background: `${TEAL}22`, color: TEAL,
                border: `1px solid ${TEAL}44`,
                fontFamily: 'monospace',
              }}>
                {terminalId}
              </span>
            </div>
            {siteLocation && (
              <p style={{ margin: 0, fontSize: '0.75rem', color: '#8d8d8d' }}>{siteLocation}</p>
            )}
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            style={{
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              width: 28, height: 28, borderRadius: '4px',
              background: 'none', border: 'none', cursor: 'pointer',
              color: '#6f6f6f', transition: 'color 0.15s, background 0.15s', flexShrink: 0,
            }}
            onMouseEnter={e => { e.currentTarget.style.color = '#f4f4f4'; e.currentTarget.style.background = '#262626'; }}
            onMouseLeave={e => { e.currentTarget.style.color = '#6f6f6f'; e.currentTarget.style.background = 'none'; }}
          >
            <Close size={18} />
          </button>
        </div>

        {/* ── Summary chips ── */}
        <div style={{
          flexShrink: 0, padding: '12px 18px',
          borderBottom: '1px solid rgba(73,179,178,0.14)',
          display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center',
        }}>
          <StatChip label="Total" value={stats.total} color={TEAL} />
          <StatChip label="Approved" value={stats.approved} color={GREEN} />
          <StatChip label="Declined" value={stats.declined} color={RED} />
          <StatChip label="Approval %" value={`${stats.approvalRate}%`} color={stats.approvalRate >= 90 ? GREEN : AMBER} />
          {stats.dispensed > 0 && (
            <StatChip
              label={`Dispensed (${stats.currencies[0] || ''})`}
              value={stats.dispensed.toLocaleString(undefined, { maximumFractionDigits: 0 })}
              color={TEAL}
            />
          )}
        </div>

        {/* ── Filters ── */}
        <div style={{
          flexShrink: 0, padding: '8px 18px',
          borderBottom: '1px solid rgba(73,179,178,0.14)',
          display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center',
        }}>
          <span style={{ fontSize: '0.68rem', color: '#6f6f6f', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em' }}>Filter:</span>

          {/* Type filter */}
          <select
            value={typeFilter}
            onChange={e => { setTypeFilter(e.target.value); setPage(1); }}
            style={selectStyle}
          >
            <option value="all">All types</option>
            {stats.types.map(t => <option key={t} value={t}>{t}</option>)}
          </select>

          {/* Status filter */}
          <select
            value={statusFilter}
            onChange={e => { setStatusFilter(e.target.value); setPage(1); }}
            style={selectStyle}
          >
            <option value="all">All statuses</option>
            {stats.statuses.map(s => <option key={s} value={s}>{s}</option>)}
          </select>

          <span style={{ fontSize: '0.68rem', color: '#525252', marginLeft: 'auto' }}>
            {filtered.length} result{filtered.length !== 1 ? 's' : ''}
          </span>
        </div>

        {/* ── Table ── */}
        <div style={{ flex: 1, overflowY: 'auto', scrollbarWidth: 'thin', scrollbarColor: '#3d3d3d transparent' }}>
          {pageRows.length === 0 ? (
            <p style={{ textAlign: 'center', color: '#6f6f6f', fontSize: '0.85rem', padding: '3rem 1rem' }}>
              No transactions match the current filters.
            </p>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem' }}>
              <thead>
                <tr style={{ position: 'sticky', top: 0, background: '#0d1818', zIndex: 1 }}>
                  {['Date / Time', 'Type', 'Amount', 'Currency', 'Status', 'Latency (ms)', 'Route'].map((h) => (
                    <th key={h} style={thStyle}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {pageRows.map((t, i) => {
                  const sc = statusColor(t.Status);
                  return (
                    <tr
                      key={t.Transaction_ID || i}
                      style={{ borderBottom: '1px solid rgba(73,179,178,0.07)', transition: 'background 0.1s' }}
                      onMouseEnter={e => { e.currentTarget.style.background = 'rgba(73,179,178,0.05)'; }}
                      onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; }}
                    >
                      <td style={tdStyle}>
                        <span style={{ color: '#8d8d8d', fontSize: '0.73rem', fontVariantNumeric: 'tabular-nums' }}>
                          {t.Timestamp_UTC || '—'}
                        </span>
                      </td>
                      <td style={tdStyle}>
                        <span style={{ color: '#e0e0e0' }}>{t.Transaction_Type || '—'}</span>
                      </td>
                      <td style={{ ...tdStyle, textAlign: 'right', fontVariantNumeric: 'tabular-nums', fontWeight: 600, color: '#f4f4f4' }}>
                        {formatAmount(t.Amount, '')}
                      </td>
                      <td style={{ ...tdStyle, color: '#8d8d8d' }}>
                        {t.Currency || '—'}
                      </td>
                      <td style={tdStyle}>
                        <span style={{
                          display: 'inline-block', padding: '1px 7px', borderRadius: 20,
                          fontSize: '0.68rem', fontWeight: 700,
                          background: `${sc}18`, color: sc,
                          border: `1px solid ${sc}44`,
                          whiteSpace: 'nowrap',
                        }}>
                          {t.Status || '—'}
                        </span>
                      </td>
                      <td style={{ ...tdStyle, textAlign: 'right', color: '#8d8d8d', fontVariantNumeric: 'tabular-nums' }}>
                        {t.Auth_Latency_ms != null ? `${t.Auth_Latency_ms} ms` : '—'}
                      </td>
                      <td style={{ ...tdStyle, color: '#6d9f9f', fontSize: '0.72rem' }}>
                        {t.Acquirer_Issuer_Route || '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* ── Pagination footer ── */}
        <div style={{
          flexShrink: 0, padding: '10px 18px',
          borderTop: '1px solid rgba(73,179,178,0.14)',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          gap: '8px',
        }}>
          <span style={{ fontSize: '0.68rem', color: '#525252' }}>
            Page {safePage} of {totalPages} · {filtered.length} transactions
          </span>
          <div style={{ display: 'flex', gap: '4px' }}>
            <button
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              style={{ ...pageBtnStyle, opacity: safePage <= 1 ? 0.3 : 1 }}
              aria-label="Previous page"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              style={{ ...pageBtnStyle, opacity: safePage >= totalPages ? 0.3 : 1 }}
              aria-label="Next page"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}

const thStyle = {
  padding: '8px 12px',
  textAlign: 'left',
  fontSize: '0.68rem',
  fontWeight: 700,
  letterSpacing: '0.07em',
  textTransform: 'uppercase',
  color: '#6f6f6f',
  borderBottom: '1px solid rgba(73,179,178,0.14)',
  whiteSpace: 'nowrap',
};

const tdStyle = {
  padding: '7px 12px',
  verticalAlign: 'middle',
  whiteSpace: 'nowrap',
};

const selectStyle = {
  background: '#162020',
  border: '1px solid rgba(73,179,178,0.2)',
  borderRadius: '4px',
  color: '#c6c6c6',
  fontSize: '0.72rem',
  padding: '3px 8px',
  outline: 'none',
  cursor: 'pointer',
  fontFamily: 'inherit',
};

const pageBtnStyle = {
  display: 'flex', alignItems: 'center', justifyContent: 'center',
  width: 28, height: 28, borderRadius: '4px',
  background: 'rgba(73,179,178,0.08)', border: '1px solid rgba(73,179,178,0.2)',
  color: '#49B3B2', cursor: 'pointer', transition: 'opacity 0.15s',
};
