import React, { useEffect, useRef, useMemo, useState } from 'react';
import { Close, CheckmarkFilled, Warning, Security, Search, Email } from '@carbon/icons-react';
import { useATMData } from '../hooks/useATMData';
import EmailComposerModal from './EmailComposerModal';

// ── Design tokens — JBS 5-step teal palette ───────────────────────────────────
const TEAL   = '#49B3B2';          // --jbs-teal-500
const TEAL_DARK = '#008080';       // --jbs-teal-900
const RED    = '#da1e28';
const YELLOW = '#f1c21b';
const GREEN  = '#24a148';

// ── Tab button ────────────────────────────────────────────────────────────────
function TabBtn({ label, count, color, active, onClick }) {
  return (
    <button
      onClick={onClick}
      style={{
        display: 'inline-flex', alignItems: 'center', gap: '5px',
        height: '28px', padding: '0 10px', borderRadius: '14px',
        fontSize: '0.72rem', fontWeight: active ? 600 : 400,
        fontFamily: 'inherit', cursor: 'pointer',
        border: `1px solid ${active ? color : 'rgba(255,255,255,0.08)'}`,
        background: active ? `${color}22` : '#1e1e1e',
        color: active ? color : '#8d8d8d',
        transition: 'all 0.15s',
        flexShrink: 0,
      }}
    >
      {label}
      <span style={{
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        minWidth: '16px', height: '16px', borderRadius: '8px',
        fontSize: '0.6rem', fontWeight: 700, padding: '0 3px',
        background: active ? color : '#3d3d3d', color: '#fff',
      }}>
        {count}
      </span>
    </button>
  );
}

// ── Category stat chip ────────────────────────────────────────────────────────
function StatChip({ label, count, color }) {
  return (
    <div style={{
      display: 'flex', flexDirection: 'column', alignItems: 'center',
      padding: '6px 10px', borderRadius: '6px',
      background: `${color}14`, border: `1px solid ${color}30`,
      minWidth: '70px',
    }}>
      <span style={{ fontSize: '1rem', fontWeight: 700, color, lineHeight: 1 }}>{count}</span>
      <span style={{ fontSize: '0.6rem', color: '#8d8d8d', marginTop: '3px', textAlign: 'center', letterSpacing: '0.03em' }}>{label}</span>
    </div>
  );
}

// ── Incident list row ─────────────────────────────────────────────────────────
function IncidentRow({ inc, onEmailClick }) {
  const catColor = inc.Category === 'Hardware Fault' ? '#ff832b'
    : inc.Category === 'Cash Threshold' ? YELLOW
    : inc.Category === 'Physical Security' ? RED
    : '#8d8d8d';

  return (
    <div style={{
      padding: '8px 12px',
      borderRadius: '4px',
      background: '#121e1e',
      borderLeft: `3px solid ${RED}`,
    }}>
      {/* Top row — ID, category badge, P1 badge */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
        <span style={{ fontSize: '0.68rem', fontFamily: 'monospace', fontWeight: 600, color: '#ff8389', flexShrink: 0 }}>
          {inc.Ticket_ID}
        </span>
        <span style={{
          display: 'inline-block', padding: '0 5px', borderRadius: '3px',
          fontSize: '0.6rem', fontWeight: 600,
          background: `${catColor}22`, color: catColor,
          whiteSpace: 'nowrap', flexShrink: 0,
        }}>
          {inc.Category}
        </span>
        <span style={{
          display: 'inline-flex', alignItems: 'center',
          padding: '1px 6px', borderRadius: '3px',
          fontSize: '0.6rem', fontWeight: 700,
          background: RED, color: '#fff',
          flexShrink: 0, whiteSpace: 'nowrap', marginLeft: 'auto',
        }}>
          P1
        </span>
      </div>

      {/* Terminal + timestamp */}
      <div style={{ fontSize: '0.78rem', fontWeight: 500, color: '#e0e0e0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
        {inc.Terminal_ID}{inc.Site_Location ? ` · ${inc.Site_Location}` : ''}
      </div>
      {inc.Root_Cause && (
        <div style={{ fontSize: '0.7rem', color: '#a8a8a8', marginTop: '2px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {inc.Root_Cause}
        </div>
      )}
      <div style={{ fontSize: '0.65rem', color: '#525252', marginTop: '1px', fontVariantNumeric: 'tabular-nums' }}>
        {inc.Created_UTC || '—'}
      </div>

      {/* Email support button */}
      <button
        onClick={() => onEmailClick(inc)}
        style={{
          display: 'inline-flex', alignItems: 'center', gap: '5px',
          marginTop: '7px',
          padding: '3px 10px', borderRadius: '4px',
          background: 'rgba(218,30,40,0.12)', border: '1px solid rgba(218,30,40,0.35)',
          color: '#ff8389', fontSize: '0.68rem', fontWeight: 600,
          cursor: 'pointer', fontFamily: 'inherit', transition: 'all 0.15s',
        }}
        onMouseEnter={e => { e.currentTarget.style.background = 'rgba(218,30,40,0.22)'; }}
        onMouseLeave={e => { e.currentTarget.style.background = 'rgba(218,30,40,0.12)'; }}
      >
        <Email size={12} />
        Email Support Team
      </button>
    </div>
  );
}

// ── Fraud alert row ───────────────────────────────────────────────────────────
function FraudRow({ evt }) {
  const score = Number(evt.Correlated_Fraud_Score);
  const scoreColor = score >= 95 ? RED : '#ff832b';

  return (
    <div style={{
      display: 'grid',
      gridTemplateColumns: '1fr auto',
      alignItems: 'center',
      padding: '8px 12px',
      borderRadius: '4px',
      background: '#121e1e',
      borderLeft: `3px solid ${YELLOW}`,
      gap: '8px',
    }}>
      <div style={{ minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '2px' }}>
          <span style={{ fontSize: '0.68rem', fontFamily: 'monospace', fontWeight: 600, color: YELLOW, flexShrink: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {evt.Terminal_ID}
          </span>
          <span style={{
            display: 'inline-block', padding: '0 5px', borderRadius: '3px',
            fontSize: '0.6rem', fontWeight: 600,
            background: 'rgba(255,131,43,0.15)', color: '#ff832b',
            whiteSpace: 'nowrap', flexShrink: 0,
          }}>
            {evt.Threat_Category}
          </span>
        </div>
        <div style={{ fontSize: '0.78rem', fontWeight: 500, color: '#e0e0e0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {evt.Policy_Action || '—'}
        </div>
        <div style={{ fontSize: '0.65rem', color: '#525252', marginTop: '1px', fontVariantNumeric: 'tabular-nums' }}>
          {evt.Timestamp_UTC || '—'}
        </div>
      </div>
      <span style={{
        display: 'inline-flex', alignItems: 'center',
        padding: '2px 7px', borderRadius: '3px',
        fontSize: '0.65rem', fontWeight: 700,
        background: `${scoreColor}22`, color: scoreColor,
        border: `1px solid ${scoreColor}44`,
        flexShrink: 0, whiteSpace: 'nowrap',
      }}>
        {score}
      </span>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────
export default function AlertDrawer({ open, onClose }) {
  const { incidents, securityEvents } = useATMData();
  const drawerRef = useRef(null);
  const [tab, setTab]           = useState('incidents'); // 'incidents' | 'fraud'
  const [search, setSearch]     = useState('');
  const [emailInc, setEmailInc] = useState(null); // incident being composed

  const p1Open = useMemo(() =>
    incidents.filter((i) => i.Priority === 'P1 - Critical' && i.Ticket_Status !== 'Resolved'),
    [incidents]
  );
  const criticalFraud = useMemo(() =>
    securityEvents.filter((e) => Number(e.Correlated_Fraud_Score) >= 90),
    [securityEvents]
  );
  const totalAlerts = p1Open.length + criticalFraud.length;
  const hasAlerts   = totalAlerts > 0;

  // Category breakdown for incidents
  const incidentCats = useMemo(() => {
    const map = {};
    p1Open.forEach((i) => { const c = i.Category || 'Other'; map[c] = (map[c] || 0) + 1; });
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }, [p1Open]);

  // Filtered lists
  const filteredIncidents = useMemo(() => {
    const q = search.toLowerCase();
    return q ? p1Open.filter((i) => JSON.stringify(i).toLowerCase().includes(q)) : p1Open;
  }, [p1Open, search]);

  const filteredFraud = useMemo(() => {
    const q = search.toLowerCase();
    return q ? criticalFraud.filter((e) => JSON.stringify(e).toLowerCase().includes(q)) : criticalFraud;
  }, [criticalFraud, search]);

  useEffect(() => {
    if (!open) return;
    const handler = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, onClose]);

  useEffect(() => {
    if (open && drawerRef.current) drawerRef.current.focus();
  }, [open]);

  if (!open) return null;

  const CAT_COLORS = {
    'Hardware Fault':    '#ff832b',
    'Cash Threshold':    YELLOW,
    'Physical Security': RED,
    'Network Fault':     '#8CE6E5',   // teal-300 — on-brand informational
    'Software Fault':    '#a56eff',
  };

  return (
    <>
      {/* Backdrop */}
      <div
        style={{ position: 'fixed', inset: 0, zIndex: 40, backgroundColor: 'rgba(0,0,0,0.55)' }}
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Panel */}
      <aside
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-label="Active Alerts"
        tabIndex={-1}
        style={{
          position: 'fixed', top: 0, right: 0, bottom: 0, zIndex: 50,
          display: 'flex', flexDirection: 'column',
          width: '400px',
          background: '#0d1818',
          borderLeft: '1px solid rgba(73,179,178,0.18)',
          boxShadow: '-12px 0 48px rgba(0,0,0,0.75)',
          outline: 'none',
        }}
      >
        {/* ── Header ── */}
        <div style={{ flexShrink: 0, padding: '16px 16px 12px', borderBottom: '1px solid rgba(73,179,178,0.14)' }}>
          {/* Title row */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
            <div>
              <p style={{ fontSize: '0.6rem', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: '#6f6f6f', marginBottom: '2px' }}>
                Alert Centre
              </p>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <h2 style={{ fontSize: '1rem', fontWeight: 600, color: '#f4f4f4', margin: 0, lineHeight: 1.2 }}>
                  Active Alerts
                </h2>
                {hasAlerts && (
                  <span style={{
                    display: 'inline-flex', alignItems: 'center', gap: '4px',
                    padding: '1px 8px', borderRadius: '20px',
                    fontSize: '0.68rem', fontWeight: 600,
                    background: 'rgba(218,30,40,0.15)', color: '#ff8389',
                    border: '1px solid rgba(218,30,40,0.3)',
                  }}>
                    <span style={{ width: 5, height: 5, borderRadius: '50%', background: RED, flexShrink: 0 }} />
                    {totalAlerts} requiring attention
                  </span>
                )}
              </div>
            </div>
            <button
              onClick={onClose}
              aria-label="Close alerts panel"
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

          {/* Category stat chips (incidents) */}
          {hasAlerts && tab === 'incidents' && incidentCats.length > 0 && (
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '10px' }}>
              {incidentCats.map(([cat, cnt]) => (
                <StatChip key={cat} label={cat} count={cnt} color={CAT_COLORS[cat] || '#8d8d8d'} />
              ))}
            </div>
          )}

          {/* Tab switcher */}
          {hasAlerts && (
            <div style={{ display: 'flex', gap: '6px', marginBottom: '10px' }}>
              <TabBtn label="P1 Incidents" count={p1Open.length} color={RED}    active={tab === 'incidents'} onClick={() => { setTab('incidents'); setSearch(''); }} />
              <TabBtn label="High Fraud"   count={criticalFraud.length} color={YELLOW} active={tab === 'fraud'}     onClick={() => { setTab('fraud');     setSearch(''); }} />
            </div>
          )}

          {/* Search */}
          {hasAlerts && (
            <div style={{ position: 'relative' }}>
              <Search size={14} style={{ position: 'absolute', left: '9px', top: '50%', transform: 'translateY(-50%)', color: '#6f6f6f', pointerEvents: 'none' }} />
              <input
                type="text"
                placeholder="Search…"
                value={search}
                onChange={e => setSearch(e.target.value)}
                style={{
                  width: '100%', height: '30px',
                  background: '#162020', border: '1px solid rgba(73,179,178,0.18)', borderRadius: '4px',
                  color: '#e8f4f4', fontSize: '0.75rem', fontFamily: 'inherit',
                  padding: '0 10px 0 28px', outline: 'none', boxSizing: 'border-box',
                  transition: 'border-color 0.15s',
                }}
                onFocus={e => { e.target.style.borderColor = TEAL; }}
                onBlur={e =>  { e.target.style.borderColor = 'rgba(73,179,178,0.18)'; }}
              />
            </div>
          )}
        </div>

        {/* ── Content ── */}
        <div style={{ flex: 1, overflowY: 'auto', scrollbarWidth: 'thin', scrollbarColor: '#3d3d3d transparent' }}>
          {!hasAlerts ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '12px', padding: '80px 24px 24px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 56, height: 56, borderRadius: '50%', background: 'rgba(36,161,72,0.12)', border: '1px solid rgba(36,161,72,0.25)' }}>
                <CheckmarkFilled size={28} style={{ color: GREEN }} />
              </div>
              <div style={{ textAlign: 'center' }}>
                <p style={{ fontSize: '0.875rem', fontWeight: 600, color: GREEN, margin: '0 0 4px' }}>All Systems Clear</p>
                <p style={{ fontSize: '0.75rem', color: '#6f6f6f', lineHeight: 1.6, margin: 0 }}>No active P1 incidents or high-risk fraud events detected.</p>
              </div>
            </div>
          ) : tab === 'incidents' ? (
            <div style={{ padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: '5px' }}>
              {filteredIncidents.length === 0 ? (
                <p style={{ fontSize: '0.75rem', color: '#6f6f6f', textAlign: 'center', paddingTop: '24px' }}>No results for "{search}"</p>
              ) : filteredIncidents.map((inc, i) => (
                <IncidentRow key={inc.Ticket_ID || i} inc={inc} onEmailClick={setEmailInc} />
              ))}
            </div>
          ) : (
            <div style={{ padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: '5px' }}>
              {filteredFraud.length === 0 ? (
                <p style={{ fontSize: '0.75rem', color: '#6f6f6f', textAlign: 'center', paddingTop: '24px' }}>No results for "{search}"</p>
              ) : filteredFraud.map((evt, i) => (
                <FraudRow key={evt.Security_Event_ID || i} evt={evt} />
              ))}
            </div>
          )}
        </div>

        {/* ── Footer ── */}
        <div style={{ flexShrink: 0, padding: '10px 16px', borderTop: '1px solid rgba(73,179,178,0.14)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ fontSize: '0.68rem', color: '#525252' }}>Live data · updates automatically</span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '0.68rem', color: GREEN }}>
            <span style={{ width: 6, height: 6, borderRadius: '50%', background: GREEN, display: 'inline-block' }} />
            Connected
          </span>
        </div>
      </aside>

      {/* ── Email Composer Modal ── */}
      {emailInc && (
        <EmailComposerModal
          open={!!emailInc}
          onClose={() => setEmailInc(null)}
          type="sla"
          terminalId={emailInc.Terminal_ID || ''}
          siteLocation={emailInc.Site_Location || ''}
          issue={emailInc.Root_Cause || emailInc.Category || 'P1 Critical incident'}
          ticketId={emailInc.Ticket_ID || ''}
          priority={emailInc.Priority || 'P1 - Critical'}
        />
      )}
    </>
  );
}
