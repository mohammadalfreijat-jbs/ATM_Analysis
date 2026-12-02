import React from 'react';
import { Close } from '@carbon/icons-react';

/**
 * ChartFilterChip — shown above a table when a chart element is selected.
 * Displays the active filter and allows clearing it.
 */
export default function ChartFilterChip({ label, value, onClear }) {
  if (!value) return null;
  return (
    <div className="flex items-center gap-2 mb-3">
      <span className="text-xs" style={{ color: 'var(--cds-text-secondary, #c6c6c6)' }}>
        {label}:
      </span>
      <span
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium"
        style={{
          backgroundColor: 'rgba(73,179,178,0.14)',
          color: '#8CE6E5',
          border: '1px solid rgba(73,179,178,0.3)',
        }}
      >
        {value}
        <button
          onClick={onClear}
          aria-label={`Clear filter: ${value}`}
          className="flex items-center cursor-pointer border-0 p-0"
          style={{ background: 'none', color: '#8CE6E5' }}
        >
          <Close size={12} />
        </button>
      </span>
    </div>
  );
}
