import React, { useEffect, useRef } from 'react';
import { Close } from '@carbon/icons-react';
import { Tag } from '@carbon/react';

// Tags for well-known status fields
const FIELD_TAG_MAP = {
  Priority: { 'P1 - Critical': 'red', 'P2 - High': 'magenta', 'P3 - Medium': 'yellow' },
  Ticket_Status: { Resolved: 'green', 'In Progress': 'blue', Open: 'gray', Dispatched: 'teal', Escalated: 'red' },
  Severity: { Critical: 'red', High: 'magenta', Medium: 'yellow', Warning: 'yellow', Info: 'blue' },
  Deployment_Status: { Compliant: 'green', 'Pending Reboot': 'yellow' },
  SLA_Breached: { YES: 'red', NO: 'green' },
};

/** Convert snake_case / UPPER_CASE field name to human-readable label */
function humanize(key) {
  return key
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * DetailDrawer — fixed right overlay panel showing all fields of a clicked record.
 *
 * Props:
 *   record   {Object|null} — the row object to display; null = closed
 *   title    {string}      — panel heading
 *   onClose  {Function}
 */
export default function DetailDrawer({ record, title = 'Record Detail', onClose }) {
  const drawerRef = useRef(null);

  // Close on Escape key
  useEffect(() => {
    if (!record) return;
    const handler = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [record, onClose]);

  // Focus the drawer when it opens
  useEffect(() => {
    if (record && drawerRef.current) drawerRef.current.focus();
  }, [record]);

  if (!record) return null;

  const entries = Object.entries(record).filter(([k]) => !k.startsWith('_'));

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-40"
        style={{ backgroundColor: 'rgba(0,0,0,0.45)' }}
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Panel */}
      <aside
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className="fixed top-0 right-0 bottom-0 z-50 flex flex-col overflow-hidden"
        style={{
          width: '400px',
          backgroundColor: '#0d1818',
          borderLeft: '1px solid rgba(73,179,178,0.18)',
          boxShadow: '-8px 0 32px rgba(0,0,0,0.65)',
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between px-5 py-4 shrink-0"
          style={{ borderBottom: '1px solid rgba(73,179,178,0.15)' }}
        >
          <h2 className="text-sm font-semibold" style={{ color: '#8CE6E5' }}>
            {title}
          </h2>
          <button
            onClick={onClose}
            aria-label="Close detail panel"
            className="flex items-center justify-center cursor-pointer border-0 rounded p-1 transition-colors duration-150"
            style={{ background: 'none', color: '#8d8d8d' }}
            onMouseEnter={e => { e.currentTarget.style.color = '#f4f4f4'; }}
            onMouseLeave={e => { e.currentTarget.style.color = '#8d8d8d'; }}
          >
            <Close size={20} />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          <dl className="space-y-3">
            {entries.map(([key, val]) => {
              const tagMap = FIELD_TAG_MAP[key];
              const strVal = val === null || val === undefined ? '—' : String(val);
              const tagType = tagMap?.[strVal];

              return (
                <div key={key} className="flex flex-col gap-0.5">
                  <dt className="text-xs uppercase tracking-wider" style={{ color: '#6f6f6f' }}>
                    {humanize(key)}
                  </dt>
                  <dd className="text-sm" style={{ color: 'var(--cds-text-primary, #f4f4f4)', wordBreak: 'break-word' }}>
                    {tagType ? (
                      <Tag type={tagType} size="sm">{strVal}</Tag>
                    ) : key === 'Correlated_Fraud_Score' ? (
                      <span style={{ color: Number(val) >= 90 ? '#ff8389' : Number(val) >= 70 ? '#f1c21b' : '#24a148', fontWeight: 700 }}>
                        {strVal}
                      </span>
                    ) : (
                      strVal || '—'
                    )}
                  </dd>
                </div>
              );
            })}
          </dl>
        </div>
      </aside>
    </>
  );
}
