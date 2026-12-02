import React from 'react';
import { DataBase, Terminal } from '@carbon/icons-react';
import JBSLogoWhite from '../assets/logos/JBS_Logo_White.svg';

const PAGE_TITLES = {
  overview:     { title: 'Fleet Command Center',           subtitle: 'Real-time ATM fleet status across all terminals' },
  fleet:        { title: 'Fleet Health & Telemetry',       subtitle: 'Device events, uptime analysis and XFS diagnostics' },
  cash:         { title: 'Cash Optimization',              subtitle: 'Cassette levels, CIT orders and reconciliation variances' },
  transactions: { title: 'Transaction Performance',        subtitle: 'Approval rates, latency and electronic journal disputes' },
  incidents:    { title: 'Incidents & SLA Governance',     subtitle: 'Ticket management, SLA tracking and resolution analytics' },
  security:     { title: 'Security Shield',                subtitle: 'Threat intelligence, fraud scoring and patch compliance' },
  retail:       { title: 'Retail POS & Self-Service',      subtitle: 'Basket transactions, payment methods and smart vision events' },
  terminals:    { title: 'ATM Terminals',                  subtitle: 'Map and device list — toggle between views using the button' },
};

export default function TopBar({ activeTab, onDataManagerOpen, onEmulatorOpen }) {
  const { title, subtitle } = PAGE_TITLES[activeTab] || { title: activeTab, subtitle: '' };

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexShrink: 0,
        padding: '0.6rem 1.5rem',
        borderBottom: '1px solid rgba(73,179,178,0.14)',
        backgroundColor: '#131e1e',
        gap: '1rem',
      }}
    >
      {/* Left — Logo + Page title + subtitle */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0 }}>
        <img src={JBSLogoWhite} alt="JBS Bank" style={{ height: '24px', flexShrink: 0 }} />
        <span style={{ fontSize: '0.75rem', fontWeight: 400, color: '#c6c6c6', whiteSpace: 'nowrap', flexShrink: 0 }}>
          ATM Analytics
        </span>
        <span style={{ width: '1px', height: '24px', backgroundColor: 'rgba(255,255,255,0.15)', flexShrink: 0 }} />
      <div style={{ minWidth: 0 }}>
        <h1
          style={{
            fontSize: '1.125rem',      /* 18px — readable but not massive */
            fontWeight: 600,
            lineHeight: 1.3,
            letterSpacing: '-0.01em',
            color: 'var(--cds-text-primary, #f4f4f4)',
            margin: 0,
            padding: 0,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {title}
        </h1>
        <p
          style={{
            fontSize: '0.75rem',       /* 12px — clearly secondary */
            fontWeight: 400,
            lineHeight: 1.4,
            color: 'var(--cds-text-secondary, #a8a8a8)',
            margin: '2px 0 0',
            padding: 0,
          }}
        >
          {subtitle}
        </p>
      </div>
      </div>

      {/* Right — ATM Emulator + Data Manager buttons */}
      <div style={{ display: 'flex', gap: '8px', flexShrink: 0 }}>
        <button
          onClick={onEmulatorOpen}
          title="ATM Emulator"
          aria-label="Open ATM Emulator"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            padding: '5px 12px',
            borderRadius: '4px',
            border: '1px solid rgba(73,179,178,0.4)',
            background: 'transparent',
            color: '#49B3B2',
            fontSize: '0.75rem',
            fontWeight: 500,
            cursor: 'pointer',
            transition: 'all 0.15s',
            letterSpacing: '0.01em',
          }}
          onMouseEnter={e => { e.currentTarget.style.backgroundColor = 'rgba(73,179,178,0.1)'; e.currentTarget.style.color = '#8CE6E5'; }}
          onMouseLeave={e => { e.currentTarget.style.backgroundColor = 'transparent'; e.currentTarget.style.color = '#49B3B2'; }}
        >
          <Terminal size={14} />
          <span>ATM Emulator</span>
        </button>
        <button
          onClick={onDataManagerOpen}
          title="Data Manager"
          aria-label="Open Data Manager"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            padding: '5px 12px',
            borderRadius: '4px',
            border: '1px solid rgba(73,179,178,0.4)',
            background: 'transparent',
            color: '#49B3B2',
            fontSize: '0.75rem',
            fontWeight: 500,
            cursor: 'pointer',
            transition: 'all 0.15s',
            letterSpacing: '0.01em',
          }}
          onMouseEnter={e => { e.currentTarget.style.backgroundColor = 'rgba(73,179,178,0.1)'; e.currentTarget.style.color = '#8CE6E5'; }}
          onMouseLeave={e => { e.currentTarget.style.backgroundColor = 'transparent'; e.currentTarget.style.color = '#49B3B2'; }}
        >
          <DataBase size={14} />
          <span>Data Manager</span>
        </button>
      </div>
    </div>
  );
}
