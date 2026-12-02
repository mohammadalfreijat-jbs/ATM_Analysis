import React, { useMemo, useState, useRef, useEffect } from 'react';
import { Filter, ChevronDown, Close, Calendar } from '@carbon/icons-react';
import { useATMData } from '../hooks/useATMData';

// ── Design tokens — JBS 5-step teal palette ───────────────────────────────────
const BAR_BG       = '#0f1818';          // near-black teal base
const CTRL_BG      = '#162020';          // control background
const CTRL_HOVER   = '#1c2a2a';          // hover background
const CTRL_ACTIVE  = 'rgba(73,179,178,0.14)';
const CTRL_BORDER  = 'rgba(73,179,178,0.14)';
const CTRL_FOCUS   = '#49B3B2';
const TXT_PRI      = '#e8f4f4';
const TXT_MUT      = '#5a8080';
const TXT_ACTIVE   = '#8CE6E5';          // --jbs-teal-300
const TEAL         = '#49B3B2';          // --jbs-teal-500 as primary interactive
const PILL_BG      = 'rgba(73,179,178,0.16)';

// ── Dropdown control ──────────────────────────────────────────────────────────
function DropdownControl({ label, value, placeholder, options, onChange, onClear }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    function handler(e) {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  const isActive = !!value;

  return (
    <div ref={ref} style={{ position: 'relative', flexShrink: 0 }}>
      <button
        onClick={() => setOpen((o) => !o)}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '5px',
          height: '30px',
          padding: '0 10px',
          background: isActive ? CTRL_ACTIVE : CTRL_BG,
          border: `1px solid ${isActive ? TEAL : CTRL_BORDER}`,
          borderRadius: '4px',
          color: isActive ? TXT_ACTIVE : TXT_PRI,
          fontSize: '0.78rem',
          fontWeight: isActive ? 600 : 400,
          fontFamily: 'inherit',
          cursor: 'pointer',
          whiteSpace: 'nowrap',
          transition: 'background 0.12s, border-color 0.12s',
          letterSpacing: '0.01em',
        }}
        onMouseEnter={e => { if (!isActive) e.currentTarget.style.background = CTRL_HOVER; }}
        onMouseLeave={e => { if (!isActive) e.currentTarget.style.background = CTRL_BG; }}
      >
        {/* Label prefix */}
        <span style={{ fontSize: '0.65rem', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: TXT_MUT, marginRight: '1px' }}>
          {label}
        </span>
        {/* Value or placeholder */}
        <span style={{ maxWidth: '120px', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {value || placeholder}
        </span>
        {/* Icons */}
        {isActive ? (
          <span
            onClick={e => { e.stopPropagation(); onClear(); setOpen(false); }}
            style={{ display: 'flex', alignItems: 'center', marginLeft: '2px', opacity: 0.7, cursor: 'pointer' }}
            onMouseEnter={e => { e.currentTarget.style.opacity = '1'; }}
            onMouseLeave={e => { e.currentTarget.style.opacity = '0.7'; }}
          >
            <Close size={12} />
          </span>
        ) : (
          <ChevronDown size={12} style={{ color: TXT_MUT, marginLeft: '1px' }} />
        )}
      </button>

      {/* Dropdown menu */}
      {open && (
        <div
          style={{
            position: 'absolute',
            top: 'calc(100% + 4px)',
            left: 0,
            minWidth: '180px',
            maxHeight: '240px',
            overflowY: 'auto',
            background: '#121f1f',
            border: `1px solid rgba(73,179,178,0.2)`,
            borderRadius: '4px',
            boxShadow: '0 8px 32px rgba(0,0,0,0.65)',
            zIndex: 999,
          }}
        >
          {/* "All" option */}
          <div
            onClick={() => { onClear(); setOpen(false); }}
            style={{
              padding: '7px 12px',
              fontSize: '0.78rem',
              color: !value ? TXT_ACTIVE : '#8d8d8d',
              cursor: 'pointer',
              borderBottom: `1px solid rgba(255,255,255,0.05)`,
              fontWeight: !value ? 600 : 400,
              background: !value ? 'rgba(0,128,128,0.08)' : 'transparent',
            }}
            onMouseEnter={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.05)'; }}
            onMouseLeave={e => { e.currentTarget.style.background = !value ? 'rgba(0,128,128,0.08)' : 'transparent'; }}
          >
            {placeholder}
          </div>
          {options.map((opt) => (
            <div
              key={opt}
              onClick={() => { onChange(opt); setOpen(false); }}
              style={{
                padding: '7px 12px',
                fontSize: '0.78rem',
                color: opt === value ? TXT_ACTIVE : TXT_PRI,
                cursor: 'pointer',
                fontWeight: opt === value ? 600 : 400,
                background: opt === value ? 'rgba(0,128,128,0.08)' : 'transparent',
                borderLeft: opt === value ? `2px solid ${TEAL}` : '2px solid transparent',
              }}
              onMouseEnter={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.05)'; }}
              onMouseLeave={e => { e.currentTarget.style.background = opt === value ? 'rgba(0,128,128,0.08)' : 'transparent'; }}
            >
              {opt}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Date range control ────────────────────────────────────────────────────────
function DateRangeControl({ from, to, onFromChange, onToChange, onClear }) {
  const hasDate = from || to;
  const display = hasDate
    ? `${from || '…'} → ${to || '…'}`
    : null;

  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        height: '30px',
        background: hasDate ? CTRL_ACTIVE : CTRL_BG,
        border: `1px solid ${hasDate ? TEAL : CTRL_BORDER}`,
        borderRadius: '4px',
        overflow: 'hidden',
        gap: 0,
        flexShrink: 0,
      }}
    >
      {/* Label */}
      <span style={{
        display: 'flex', alignItems: 'center', gap: '5px',
        padding: '0 8px 0 10px',
        fontSize: '0.65rem', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase',
        color: TXT_MUT, whiteSpace: 'nowrap', flexShrink: 0,
        borderRight: `1px solid ${CTRL_BORDER}`,
        height: '100%',
      }}>
        <Calendar size={11} style={{ color: TXT_MUT }} />
        Date
      </span>

      {/* From date input */}
      <input
        type="date"
        value={from}
        onChange={e => onFromChange(e.target.value)}
        style={{
          appearance: 'none',
          background: 'transparent',
          border: 'none',
          borderRight: `1px solid ${CTRL_BORDER}`,
          color: from ? TXT_PRI : TXT_MUT,
          fontSize: '0.75rem',
          fontFamily: 'inherit',
          fontWeight: from ? 500 : 400,
          padding: '0 8px',
          height: '100%',
          width: '122px',
          outline: 'none',
          cursor: 'pointer',
          colorScheme: 'dark',
        }}
      />

      {/* Arrow */}
      <span style={{ padding: '0 5px', color: TXT_MUT, fontSize: '0.65rem', flexShrink: 0 }}>→</span>

      {/* To date input */}
      <input
        type="date"
        value={to}
        onChange={e => onToChange(e.target.value)}
        style={{
          appearance: 'none',
          background: 'transparent',
          border: 'none',
          color: to ? TXT_PRI : TXT_MUT,
          fontSize: '0.75rem',
          fontFamily: 'inherit',
          fontWeight: to ? 500 : 400,
          padding: '0 8px',
          height: '100%',
          width: '122px',
          outline: 'none',
          cursor: 'pointer',
          colorScheme: 'dark',
        }}
      />

      {/* Clear date */}
      {hasDate && (
        <button
          onClick={onClear}
          style={{
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            height: '100%', width: '28px',
            background: 'transparent', border: 'none',
            borderLeft: `1px solid ${CTRL_BORDER}`,
            cursor: 'pointer', color: TXT_MUT, flexShrink: 0,
          }}
          onMouseEnter={e => { e.currentTarget.style.color = TXT_PRI; e.currentTarget.style.background = 'rgba(255,255,255,0.05)'; }}
          onMouseLeave={e => { e.currentTarget.style.color = TXT_MUT; e.currentTarget.style.background = 'transparent'; }}
          title="Clear date range"
        >
          <Close size={11} />
        </button>
      )}
    </div>
  );
}

// ── Active filter count badge ─────────────────────────────────────────────────
function ActiveBadge({ count }) {
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
      minWidth: '18px', height: '18px', borderRadius: '9px',
      background: TEAL, color: '#fff',
      fontSize: '0.6rem', fontWeight: 700, padding: '0 4px',
    }}>
      {count}
    </span>
  );
}

// ── Separator ─────────────────────────────────────────────────────────────────
function Sep() {
  return <div style={{ width: '1px', height: '18px', background: 'rgba(255,255,255,0.08)', flexShrink: 0 }} />;
}

// ── Main filter bar ───────────────────────────────────────────────────────────
export default function GlobalFilterBar() {
  const { endpoints, filters, setFilter } = useATMData();

  // Restrict filter options to real physical endpoints only —
  // exclude Virtual Payment Gateways (no city, no location).
  const physicalEndpoints = useMemo(() =>
    endpoints.filter((e) => e.Endpoint_Type !== 'Virtual Payment Gateway' && e.City),
    [endpoints]
  );

  const cities = useMemo(() =>
    [...new Set(physicalEndpoints.map((e) => e.City).filter(Boolean))].sort(),
    [physicalEndpoints]
  );

  const terminals = useMemo(() => {
    const src = filters.cityFilter.length
      ? physicalEndpoints.filter((e) => filters.cityFilter.includes(e.City))
      : physicalEndpoints;
    return [...new Set(src.map((e) => e.Endpoint_ID).filter(Boolean))].sort();
  }, [physicalEndpoints, filters.cityFilter]);

  const dateFrom = filters.dateRange[0] ? filters.dateRange[0].slice(0, 10) : '';
  const dateTo   = filters.dateRange[1] ? filters.dateRange[1].slice(0, 10) : '';

  const activeCount =
    (filters.cityFilter.length > 0 ? 1 : 0) +
    (filters.terminalFilter.length > 0 ? 1 : 0) +
    (filters.dateRange[0] || filters.dateRange[1] ? 1 : 0);

  function resetAll() {
    setFilter('cityFilter', []);
    setFilter('terminalFilter', []);
    setFilter('dateRange', [null, null]);
  }

  return (
    <div
      role="search"
      aria-label="Dashboard filters"
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        padding: '0 1.5rem',
        height: '48px',
        background: BAR_BG,
        borderBottom: `1px solid ${activeCount > 0 ? 'rgba(73,179,178,0.35)' : 'rgba(73,179,178,0.1)'}`,
        flexShrink: 0,
        transition: 'border-color 0.2s',
      }}
    >
      {/* Filter icon + active badge */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '5px', flexShrink: 0, marginRight: '4px' }}>
        <Filter size={14} style={{ color: activeCount > 0 ? TEAL : TXT_MUT, transition: 'color 0.2s' }} />
        {activeCount > 0 && <ActiveBadge count={activeCount} />}
      </div>

      <Sep />

      {/* City dropdown */}
      <DropdownControl
        label="City"
        placeholder="All Cities"
        value={filters.cityFilter[0] || ''}
        options={cities}
        onChange={(v) => { setFilter('cityFilter', [v]); setFilter('terminalFilter', []); }}
        onClear={() => { setFilter('cityFilter', []); setFilter('terminalFilter', []); }}
      />

      {/* Terminal dropdown */}
      <DropdownControl
        label="Terminal"
        placeholder="All Terminals"
        value={filters.terminalFilter[0] || ''}
        options={terminals}
        onChange={(v) => setFilter('terminalFilter', [v])}
        onClear={() => setFilter('terminalFilter', [])}
      />

      <Sep />

      {/* Date range */}
      <DateRangeControl
        from={dateFrom}
        to={dateTo}
        onFromChange={(v) => setFilter('dateRange', [v ? new Date(v).toISOString() : null, filters.dateRange[1]])}
        onToChange={(v) => setFilter('dateRange', [filters.dateRange[0], v ? new Date(v).toISOString() : null])}
        onClear={() => setFilter('dateRange', [null, null])}
      />

      {/* Spacer */}
      <div style={{ flex: 1 }} />

      {/* Reset all — far right, only when active */}
      {activeCount > 0 && (
        <>
          <Sep />
          <button
            onClick={resetAll}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: '4px',
              height: '26px', padding: '0 10px',
              background: 'transparent',
              border: `1px solid rgba(255,255,255,0.1)`,
              borderRadius: '4px',
              color: '#6f6f6f',
              fontSize: '0.72rem', fontWeight: 500,
              fontFamily: 'inherit', cursor: 'pointer',
              letterSpacing: '0.02em',
              transition: 'color 0.15s, border-color 0.15s, background 0.15s',
              flexShrink: 0,
            }}
            onMouseEnter={e => {
              e.currentTarget.style.color = TXT_PRI;
              e.currentTarget.style.borderColor = 'rgba(255,255,255,0.22)';
              e.currentTarget.style.background = 'rgba(255,255,255,0.04)';
            }}
            onMouseLeave={e => {
              e.currentTarget.style.color = '#6f6f6f';
              e.currentTarget.style.borderColor = 'rgba(255,255,255,0.1)';
              e.currentTarget.style.background = 'transparent';
            }}
          >
            <Close size={11} />
            Reset filters
          </button>
        </>
      )}
    </div>
  );
}
