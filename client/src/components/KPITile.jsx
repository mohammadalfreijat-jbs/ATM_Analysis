import React, { useState } from 'react';
import { useCountUp } from '../hooks/useCountUp';
import { useTrend } from '../hooks/useTrend';

/*
 * Variant config — accent colour + icon background tint
 */
const VARIANTS = {
  default:  { accent: '#008080', iconBg: 'rgba(0,128,128,0.14)',   iconColor: '#008080' },
  success:  { accent: '#008080', iconBg: 'rgba(0,128,128,0.14)',   iconColor: '#008080' },
  warning:  { accent: '#008080', iconBg: 'rgba(0,128,128,0.14)',   iconColor: '#008080' },
  critical: { accent: '#008080', iconBg: 'rgba(0,128,128,0.14)',   iconColor: '#008080' },
};

/*
 * Small SVG icons per variant — avoids Carbon icon dependency inside the tile
 */
function VariantIcon({ variant, color }) {
  const size = 18;
  if (variant === 'success') {
    return (
      <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
        <circle cx="8" cy="8" r="7" stroke={color} strokeWidth="1.5"/>
        <path d="M4.5 8.5l2.5 2.5 4-5" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
      </svg>
    );
  }
  if (variant === 'warning') {
    return (
      <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
        <path d="M8 2L14.5 13.5H1.5L8 2Z" stroke={color} strokeWidth="1.5" strokeLinejoin="round"/>
        <path d="M8 7v3" stroke={color} strokeWidth="1.5" strokeLinecap="round"/>
        <circle cx="8" cy="11.5" r="0.75" fill={color}/>
      </svg>
    );
  }
  if (variant === 'critical') {
    return (
      <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
        <circle cx="8" cy="8" r="7" stroke={color} strokeWidth="1.5"/>
        <path d="M8 4.5v4" stroke={color} strokeWidth="1.5" strokeLinecap="round"/>
        <circle cx="8" cy="11" r="0.75" fill={color}/>
      </svg>
    );
  }
  // default — chart/metric icon
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
      <rect x="1" y="9" width="3" height="6" rx="1" fill={color}/>
      <rect x="6" y="5" width="3" height="10" rx="1" fill={color}/>
      <rect x="11" y="2" width="3" height="13" rx="1" fill={color}/>
    </svg>
  );
}

// ── Multi-currency inner component (needs its own state for active currency) ──
function MultiCurrencyTile({ title, currencyMap, variant, subtitle, icon }) {
  const v = VARIANTS[variant] || VARIANTS.default;
  const currencies = Object.keys(currencyMap).sort();
  const [activeCur, setActiveCur] = useState(currencies[0] ?? 'JOD');
  const resolvedCur = currencies.includes(activeCur) ? activeCur : (currencies[0] ?? '');
  const activeValue = currencyMap[resolvedCur] ?? 0;
  const animatedNum = useCountUp(activeValue);
  const displayValue = Math.round(animatedNum).toLocaleString();

  return (
    <div
      style={{
        background: '#141e1e',
        border: '1px solid rgba(73,179,178,0.1)',
        borderTop: `3px solid ${v.accent}`,
        borderRadius: '6px',
        padding: '1.1rem 1.25rem 1rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '0',
        minHeight: '130px',
        position: 'relative',
        transition: 'box-shadow 0.2s, border-color 0.2s',
      }}
      onMouseEnter={e => { e.currentTarget.style.boxShadow = `0 4px 24px rgba(0,0,0,0.5)`; e.currentTarget.style.borderColor = 'rgba(73,179,178,0.22)'; }}
      onMouseLeave={e => { e.currentTarget.style.boxShadow = 'none'; e.currentTarget.style.borderColor = 'rgba(73,179,178,0.1)'; }}
    >
      {/* Top row: title + icon bubble */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '0.65rem' }}>
        <span style={{ fontSize: '0.68rem', fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--cds-text-secondary, #c6c6c6)', lineHeight: 1.3, paddingRight: '0.5rem' }}>
          {title}
        </span>
        <span style={{ flexShrink: 0, width: '32px', height: '32px', borderRadius: '8px', background: v.iconBg, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          {icon || <VariantIcon variant={variant} color={v.iconColor} />}
        </span>
      </div>

      {/* Big value */}
      <div style={{ fontSize: '2rem', fontWeight: 700, lineHeight: 1.1, color: 'var(--cds-text-primary, #f4f4f4)', letterSpacing: '-0.01em', marginBottom: '0.5rem' }}
           aria-label={`${title}: ${displayValue} ${resolvedCur}`}>
        {displayValue}
        <span style={{ fontSize: '0.875rem', fontWeight: 400, marginLeft: '0.4rem', color: 'var(--cds-text-secondary, #c6c6c6)' }}>
          {resolvedCur}
        </span>
      </div>

      {/* Divider */}
      <div style={{ height: '1px', background: 'rgba(73,179,178,0.1)', marginBottom: '0.6rem' }} />

      {/* Bottom: subtitle + currency pills */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', marginTop: 'auto', flexWrap: 'wrap' }}>
        {subtitle && (
          <span style={{ fontSize: '0.72rem', color: 'var(--cds-text-helper, #8d8d8d)', lineHeight: 1.4 }}>
            {subtitle}
          </span>
        )}
        {/* Currency toggle pills */}
        <div style={{ display: 'flex', gap: '4px', flexShrink: 0 }}>
          {currencies.map((cur) => {
            const isActive = cur === resolvedCur;
            return (
              <button
                key={cur}
                onClick={() => setActiveCur(cur)}
                style={{
                  padding: '2px 8px',
                  borderRadius: 20,
                  fontSize: '0.68rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  border: `1px solid ${isActive ? v.accent : 'rgba(73,179,178,0.15)'}`,
                  background: isActive ? v.accent : 'rgba(73,179,178,0.05)',
                  color: isActive ? '#ffffff' : '#6d9f9f',
                  lineHeight: '1.5',
                  transition: 'all 0.12s',
                  fontFamily: 'inherit',
                  letterSpacing: '0.03em',
                }}
              >
                {cur}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default function KPITile({
  title,
  value,
  unit = '',
  variant = 'default',
  subtitle,
  previousValue = null,
  lowerIsBetter = false,
  icon,
}) {
  // If value is a plain object (currency map), render the multi-currency tile
  if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
    return (
      <MultiCurrencyTile
        title={title}
        currencyMap={value}
        variant={variant}
        subtitle={subtitle}
        icon={icon}
      />
    );
  }

  const v = VARIANTS[variant] || VARIANTS.default;

  // Extract numeric portion for animation
  const rawStr = String(value);
  const isRatio = rawStr.includes('/');
  const numericPart = isRatio
    ? parseFloat(rawStr.split('/')[0].replace(/,/g, '').trim()) || 0
    : parseFloat(rawStr.replace(/,/g, '').replace(/[^0-9.-]/g, '')) || 0;
  const animatedNum = useCountUp(numericPart);

  // Format displayed value
  let displayValue;
  if (isRatio) {
    const parts = rawStr.split('/');
    displayValue = `${Math.round(animatedNum)} / ${parts[1].trim()}`;
  } else if (rawStr.includes('.')) {
    displayValue = animatedNum.toFixed(1);
  } else if (rawStr.includes(',')) {
    displayValue = Math.round(animatedNum).toLocaleString();
  } else {
    displayValue = Math.round(animatedNum);
  }

  // Trend
  const { direction, delta, positive } = useTrend(numericPart, previousValue, { lowerIsBetter });
  const showTrend = previousValue !== null && direction !== 'neutral';
  const trendColor  = positive ? '#24a148' : '#da1e28';
  const trendBg     = positive ? 'rgba(36,161,72,0.12)' : 'rgba(218,30,40,0.12)';
  const trendArrow  = direction === 'up' ? '↑' : '↓';

  return (
    <div
      style={{
        background: '#141e1e',
        border: '1px solid rgba(73,179,178,0.1)',
        borderTop: `3px solid ${v.accent}`,
        borderRadius: '6px',
        padding: '1.1rem 1.25rem 1rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '0',
        minHeight: '130px',
        position: 'relative',
        transition: 'box-shadow 0.2s, border-color 0.2s',
      }}
      onMouseEnter={e => { e.currentTarget.style.boxShadow = `0 4px 24px rgba(0,0,0,0.5)`; e.currentTarget.style.borderColor = 'rgba(73,179,178,0.22)'; }}
      onMouseLeave={e => { e.currentTarget.style.boxShadow = 'none'; e.currentTarget.style.borderColor = 'rgba(73,179,178,0.1)'; }}
    >
      {/* ── Top row: title + icon bubble ── */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '0.65rem' }}>
        <span
          style={{
            fontSize: '0.68rem',
            fontWeight: 600,
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
            color: 'var(--cds-text-secondary, #c6c6c6)',
            lineHeight: 1.3,
            paddingRight: '0.5rem',
          }}
        >
          {title}
        </span>
        {/* Icon bubble */}
        <span
          style={{
            flexShrink: 0,
            width: '32px',
            height: '32px',
            borderRadius: '8px',
            background: v.iconBg,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {icon || <VariantIcon variant={variant} color={v.iconColor} />}
        </span>
      </div>

      {/* ── Value ── */}
      <div
        style={{
          fontSize: '2rem',
          fontWeight: 700,
          lineHeight: 1.1,
          color: 'var(--cds-text-primary, #f4f4f4)',
          letterSpacing: '-0.01em',
          marginBottom: '0.5rem',
        }}
        aria-label={`${title}: ${value}${unit}`}
      >
        {displayValue}
        {unit && (
          <span
            style={{
              fontSize: '0.875rem',
              fontWeight: 400,
              marginLeft: '0.3rem',
              color: 'var(--cds-text-secondary, #c6c6c6)',
            }}
          >
            {unit}
          </span>
        )}
      </div>

      {/* ── Divider ── */}
      <div style={{ height: '1px', background: 'rgba(73,179,178,0.1)', marginBottom: '0.6rem' }} />

      {/* ── Bottom row: subtitle + trend pill ── */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', marginTop: 'auto' }}>
        {subtitle && (
          <span style={{ fontSize: '0.72rem', color: 'var(--cds-text-helper, #8d8d8d)', lineHeight: 1.4 }}>
            {subtitle}
          </span>
        )}
        {showTrend && (
          <span
            style={{
              flexShrink: 0,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '2px',
              fontSize: '0.7rem',
              fontWeight: 700,
              color: trendColor,
              background: trendBg,
              borderRadius: '20px',
              padding: '2px 7px',
              letterSpacing: '0.02em',
            }}
            aria-label={`Trend: ${delta}`}
          >
            <span>{trendArrow}</span>
            <span>{delta}</span>
          </span>
        )}
      </div>
    </div>
  );
}
