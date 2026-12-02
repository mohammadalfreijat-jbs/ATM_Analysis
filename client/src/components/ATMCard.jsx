import React, { useState } from 'react';
import {
  IbmCloudDedicatedHost,
  Building,
  Globe,
  Location,
  CircleDash,
  Activity,
  Money,
  Warning,
  Purchase,
} from '@carbon/icons-react';

const STATUS_COLORS = {
  'In Service':                  '#24a148',
  'In Service (Degraded)':       '#f1c21b',
  'In Service (Low Cash)':       '#ff832b',
  'Out of Service':              '#da1e28',
  'Out of Service (Cash Empty)': '#da1e28',
  'Offline / Comm Loss':         '#6f6f6f',
  'Supervisor / Shutdown':       '#8a3ffc',
};

const SEVERITY_COLORS = {
  'Critical': '#da1e28',
  'Warning':  '#f1c21b',
  'Info':     '#8CE6E5',   // teal-300 — on-brand
};

function Badge({ label, color }) {
  return (
    <span
      style={{
        display: 'inline-block',
        padding: '1px 7px',
        borderRadius: 20,
        fontSize: '0.7rem',
        fontWeight: 600,
        color: '#f4f4f4',
        background: color,
        lineHeight: '1.6',
        whiteSpace: 'nowrap',
      }}
    >
      {label}
    </span>
  );
}

function FieldRow({ icon: Icon, label, children }) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '0.45rem',
        minHeight: '1.5rem',
      }}
    >
      <Icon size={14} style={{ color: '#8d8d8d', flexShrink: 0 }} />
      <span style={{ color: '#8d8d8d', fontSize: '0.8rem', flexShrink: 0 }}>
        {label}:
      </span>
      <span
        style={{
          color: '#f4f4f4',
          fontSize: '0.8rem',
          marginLeft: 'auto',
          textAlign: 'right',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}
      >
        {children}
      </span>
    </div>
  );
}

// ── Cash section with optional currency switcher ──────────────────────────────
function CashSection({ cashData }) {
  const currencies = cashData ? Object.keys(cashData).sort() : [];
  const [activeCur, setActiveCur] = useState(() => currencies[0] ?? null);

  // Keep activeCur in sync if currencies change (e.g. filter change)
  const resolvedCur = currencies.includes(activeCur) ? activeCur : (currencies[0] ?? null);

  if (currencies.length === 0 || !resolvedCur) {
    return (
      <FieldRow icon={Money} label="Cash">
        <span style={{ color: '#6f6f6f' }}>—</span>
      </FieldRow>
    );
  }

  const { totalValue, avgPct } = cashData[resolvedCur];
  const pctNum  = avgPct != null ? avgPct * 100 : null;
  const pctColor = pctNum === null
    ? '#6f6f6f'
    : pctNum >= 50 ? '#24a148'
    : pctNum >= 20 ? '#f1c21b'
    : '#da1e28';

  const formatted = totalValue != null
    ? totalValue.toLocaleString(undefined, { maximumFractionDigits: 0 })
    : '—';
  const pctDisplay = pctNum !== null ? ` (${pctNum.toFixed(0)}%)` : '';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
      {/* Currency toggle buttons — only shown when >1 currency */}
      {currencies.length > 1 && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', marginBottom: '0.1rem' }}>
          <Money size={14} style={{ color: '#8d8d8d', flexShrink: 0 }} />
          <span style={{ color: '#8d8d8d', fontSize: '0.8rem', flexShrink: 0 }}>Cash:</span>
          <div style={{ marginLeft: 'auto', display: 'flex', gap: '3px' }}>
            {currencies.map((cur) => (
              <button
                key={cur}
                onClick={() => setActiveCur(cur)}
                style={{
                  padding: '1px 7px',
                  borderRadius: 20,
                  fontSize: '0.68rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  border: `1px solid ${resolvedCur === cur ? '#49B3B2' : 'rgba(73,179,178,0.15)'}`,
                  background: resolvedCur === cur ? '#008080' : 'rgba(73,179,178,0.05)',
                  color: resolvedCur === cur ? '#AAFFFE' : '#6d9f9f',
                  lineHeight: '1.5',
                  transition: 'background 0.12s, color 0.12s, border-color 0.12s',
                  fontFamily: 'inherit',
                }}
              >
                {cur}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Cash value row */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.45rem',
          minHeight: '1.5rem',
          paddingLeft: currencies.length === 1 ? 0 : '1.4rem',
        }}
      >
        {currencies.length === 1 && (
          <>
            <Money size={14} style={{ color: '#8d8d8d', flexShrink: 0 }} />
            <span style={{ color: '#8d8d8d', fontSize: '0.8rem', flexShrink: 0 }}>Cash:</span>
          </>
        )}
        <span style={{ marginLeft: 'auto', textAlign: 'right' }}>
          <span style={{ color: pctColor, fontWeight: 700, fontSize: '0.8rem' }}>
            {formatted} {resolvedCur}
          </span>
          {pctDisplay && (
            <span style={{ color: pctColor, fontSize: '0.75rem', marginLeft: '4px' }}>
              {pctDisplay}
            </span>
          )}
        </span>
      </div>
    </div>
  );
}

// ── ATMCard ───────────────────────────────────────────────────────────────────
export default function ATMCard({ endpoint, telemetry, cashData, incidentSeverity, txCount = 0, onViewTransactions }) {
  const atmId        = endpoint?.Endpoint_ID    ?? '—';
  const endpointType = endpoint?.Endpoint_Type  ?? '—';
  const siteLocation = endpoint?.Site_Location  ?? '—';
  const city         = endpoint?.City           ?? '—';
  const country      = endpoint?.Country        ?? '—';

  const opState   = telemetry?.Operational_State ?? null;
  const uptimePct = telemetry?.Uptime_Pct_24h != null
    ? (telemetry.Uptime_Pct_24h * 100).toFixed(1) + '%'
    : '—';

  const severityColor = incidentSeverity
    ? (SEVERITY_COLORS[incidentSeverity] ?? '#8d8d8d')
    : '#24a148';
  const severityLabel = incidentSeverity ?? 'None';

  return (
    <div
      style={{
        background:    '#121e1e',
        border:        '1px solid rgba(73,179,178,0.12)',
        borderTop:     '3px solid #49B3B2',
        borderRadius:  6,
        padding:       '1rem 1.1rem',
        display:       'flex',
        flexDirection: 'column',
        gap:           '0.55rem',
        marginBottom:  '1rem',
        transition:    'border-color 0.2s, box-shadow 0.2s',
      }}
      onMouseEnter={e => { e.currentTarget.style.borderColor = 'rgba(73,179,178,0.28)'; e.currentTarget.style.boxShadow = '0 4px 20px rgba(0,0,0,0.5)'; }}
      onMouseLeave={e => { e.currentTarget.style.borderColor = 'rgba(73,179,178,0.12)'; e.currentTarget.style.boxShadow = 'none'; }}
    >
      {/* Skip render of view-transactions button when no handler supplied (e.g. other pages) */}
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
        <IbmCloudDedicatedHost size={14} style={{ color: '#49B3B2', flexShrink: 0 }} />
        <span style={{ color: '#f4f4f4', fontWeight: 700, fontSize: '0.85rem', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {atmId}
        </span>
        <span
          style={{
            padding:      '1px 8px',
            borderRadius: 20,
            fontSize:     '0.68rem',
            fontWeight:   600,
            color:        '#c6c6c6',
            background:   '#3d3d3d',
            border:       '1px solid #525252',
            whiteSpace:   'nowrap',
            flexShrink:   0,
          }}
        >
          {endpointType}
        </span>
      </div>

      {/* Divider */}
      <div style={{ height: 1, background: 'rgba(73,179,178,0.1)', margin: '0 -1.1rem' }} />

      {/* Body fields */}
      <FieldRow icon={Building} label="Site">
        {siteLocation}
      </FieldRow>
      <FieldRow icon={Globe} label="Country">
        {country}
      </FieldRow>
      <FieldRow icon={Location} label="City">
        {city}
      </FieldRow>
      <FieldRow icon={CircleDash} label="State">
        {opState
          ? <Badge label={opState} color={STATUS_COLORS[opState] ?? '#6f6f6f'} />
          : <span style={{ color: '#6f6f6f' }}>—</span>
        }
      </FieldRow>
      <FieldRow icon={Activity} label="Uptime">
        {uptimePct}
      </FieldRow>

      {/* Cash — multi-currency aware */}
      <CashSection cashData={cashData} />

      {/* Transactions row */}
      <FieldRow icon={Purchase} label="Transactions">
        <span style={{ fontWeight: 700, color: '#49B3B2' }}>
          {txCount.toLocaleString()}
        </span>
      </FieldRow>

      <FieldRow icon={Warning} label="Incident">
        <Badge label={severityLabel} color={severityColor} />
      </FieldRow>

      {/* View Transactions button */}
      {onViewTransactions && (
        <>
          <div style={{ height: 1, background: 'rgba(73,179,178,0.1)', margin: '0.1rem -1.1rem' }} />
          <button
            onClick={onViewTransactions}
            style={{
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px',
              width: '100%', padding: '6px 0', borderRadius: '4px',
              background: 'rgba(73,179,178,0.08)', border: '1px solid rgba(73,179,178,0.25)',
              color: '#49B3B2', fontSize: '0.75rem', fontWeight: 600,
              cursor: 'pointer', fontFamily: 'inherit', transition: 'all 0.15s',
            }}
            onMouseEnter={e => { e.currentTarget.style.background = 'rgba(73,179,178,0.16)'; e.currentTarget.style.borderColor = '#49B3B2'; }}
            onMouseLeave={e => { e.currentTarget.style.background = 'rgba(73,179,178,0.08)'; e.currentTarget.style.borderColor = 'rgba(73,179,178,0.25)'; }}
          >
            <Purchase size={14} />
            View All Transactions
          </button>
        </>
      )}
    </div>
  );
}
