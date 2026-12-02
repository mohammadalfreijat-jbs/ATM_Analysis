import React from 'react';
import { Tag } from '@carbon/react';

/**
 * InlineDetailPanel
 * -----------------
 * Renders a full-width grid of labelled fields inside an inline expand row.
 * Drop it into a `<tr><td colSpan={n} style={{padding:0}}>` cell.
 *
 * Props
 *   fields  {Array}  — [{ label, value, type? }]
 *                      type: 'tag' | 'tag:<carbonType>' | 'money' | 'pct' | 'score' | 'status' | undefined
 *   accentColor {string}  — optional left-border and bottom-border color (default teal-500)
 */

const PANEL_STYLE = {
  background:     '#121e1e',
  borderTop:      '1px solid rgba(73,179,178,0.1)',
  padding:        '1rem 1.5rem 1.2rem',
  display:        'grid',
  gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))',
  gap:            '0.9rem 2rem',
};

const LABEL_STYLE = {
  fontSize:      '0.63rem',
  fontWeight:    700,
  letterSpacing: '0.09em',
  textTransform: 'uppercase',
  color:         '#5a8080',
  marginBottom:  '0.2rem',
  display:       'block',
};

const VALUE_STYLE = {
  fontSize:   '0.825rem',
  fontWeight: 500,
  color:      '#e8f4f4',
  wordBreak:  'break-word',
  lineHeight: 1.45,
};

/** Resolve a colour for numeric scores (0-100) */
function scoreColor(n) {
  if (n >= 90) return '#ff8389';
  if (n >= 70) return '#f1c21b';
  return '#24a148';
}

/** Resolve colour for fill-pct values (0-1 or 0-100 scale) */
function pctColor(n) {
  // normalise — if passed as 0.35 treat as fraction
  const v = n <= 1 ? n * 100 : n;
  if (v < 20) return '#ff8389';
  if (v < 35) return '#f1c21b';
  return '#24a148';
}

export default function InlineDetailPanel({ fields = [], accentColor = '#49B3B2' }) {
  return (
    <div
      style={{
        ...PANEL_STYLE,
        borderBottom: `2px solid ${accentColor}`,
      }}
    >
      {fields.map(({ label, value, type }) => {
        const strVal = value === null || value === undefined ? '—' : String(value);

        let rendered;

        if (!strVal || strVal === '—') {
          rendered = <span style={{ ...VALUE_STYLE, color: '#3d6060' }}>—</span>;

        } else if (type === 'score') {
          const n = Number(value);
          rendered = (
            <span style={{ ...VALUE_STYLE, fontWeight: 700, fontSize: '1rem', color: scoreColor(n) }}>
              {strVal}
            </span>
          );

        } else if (type === 'pct') {
          const n = Number(strVal.replace('%', ''));
          rendered = (
            <span style={{ ...VALUE_STYLE, fontWeight: 700, color: pctColor(n) }}>
              {strVal}
            </span>
          );

        } else if (type === 'money') {
          rendered = (
            <span style={{ ...VALUE_STYLE, fontWeight: 600, color: '#8CE6E5' }}>
              {strVal}
            </span>
          );

        } else if (type && type.startsWith('tag')) {
          // type can be 'tag' (gray default) or 'tag:red' / 'tag:green' etc.
          const tagType = type.includes(':') ? type.split(':')[1] : 'gray';
          rendered = <Tag type={tagType} size="sm">{strVal}</Tag>;

        } else if (type === 'variance') {
          const n = Number(value);
          const col = n === 0 ? '#8d8d8d' : n > 0 ? '#24a148' : '#ff8389';
          rendered = (
            <span style={{ ...VALUE_STYLE, fontWeight: 700, color: col }}>
              {n > 0 ? `+${strVal}` : strVal}
            </span>
          );

        } else if (type === 'status') {
          // SLA / ticket status pills
          const col =
            /breach|critical|fail|no/i.test(strVal) ? '#ff8389' :
            /ok|met|pass|yes|resol|compli/i.test(strVal) ? '#24a148' :
            /warn|progress|pend/i.test(strVal) ? '#f1c21b' : '#8CE6E5';
          rendered = (
            <span style={{
              display:      'inline-block',
              padding:      '1px 8px',
              borderRadius: '10px',
              fontSize:     '0.72rem',
              fontWeight:   600,
              background:   col + '22',
              color:        col,
              border:       `1px solid ${col}55`,
            }}>
              {strVal}
            </span>
          );

        } else {
          rendered = <span style={VALUE_STYLE}>{strVal}</span>;
        }

        return (
          <div key={label} style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={LABEL_STYLE}>{label}</span>
            {rendered}
          </div>
        );
      })}
    </div>
  );
}
