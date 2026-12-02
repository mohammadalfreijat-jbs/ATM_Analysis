import React from 'react';
import {
  Dashboard,
  Activity,
  Money,
  Purchase,
  Warning,
  Security,
  Store,
  Switcher,
  Notification,
  Menu,
} from '@carbon/icons-react';

// ── JBS 5-step teal palette ───────────────────────────────────────────────────
const TEAL        = '#008080';          // --jbs-teal-900
const TEAL_MID    = '#49B3B2';          // --jbs-teal-500
const TEAL_PALE   = '#8CE6E5';          // --jbs-teal-300
const TEAL_LIGHT  = '#AAFFFE';          // --jbs-teal-100

// ── Shell surfaces ────────────────────────────────────────────────────────────
const SIDEBAR_BG  = '#141c1c';          // deep teal-black — enterprise sidebar
const HEADER_BG   = '#0d1616';          // darker header strip
const ROLE_BG     = '#0f1a1a';          // role tab strip
const BORDER      = 'rgba(73,179,178,0.12)';
const ACTIVE_BG   = 'rgba(0,128,128,0.2)';
const ACTIVE_BORDER = '#49B3B2';
const HOVER_BG    = 'rgba(73,179,178,0.08)';

const NAV_ITEMS = [
  { id: 'overview',     label: 'Overview',       Icon: Dashboard },
  { id: 'fleet',        label: 'Fleet Health',    Icon: Activity  },
  { id: 'cash',         label: 'Cash',            Icon: Money     },
  { id: 'transactions', label: 'Transactions',    Icon: Purchase  },
  { id: 'incidents',    label: 'Incidents',       Icon: Warning   },
  { id: 'security',     label: 'Security',        Icon: Security  },
  { id: 'retail',       label: 'Retail POS',      Icon: Store     },
  { id: 'terminals',    label: 'ATM Terminals',   Icon: Switcher  },
];

// Role tabs shown at the top of the sidebar
const ROLE_TABS = [
  { id: 'full',   label: 'Full View',   short: 'ALL' },
  { id: 'ceo',    label: 'CEO',         short: 'CEO' },
  { id: 'cto',    label: 'CTO/CIO',     short: 'CTO' },
  { id: 'branch', label: 'Branch Mgr',  short: 'BRN' },
  { id: 'ops',    label: 'Ops Mgr',     short: 'OPS' },
];

// Determine which role tab is active given the current activeTab
function getActiveRole(activeTab) {
  const rolePaths = ['ceo', 'cto', 'branch', 'ops'];
  if (rolePaths.includes(activeTab)) return activeTab;
  return 'full';
}

export default function Sidebar({
  activeTab,
  onTabChange,
  collapsed,
  onToggleCollapse,
  alertCount,
  onAlertOpen,
}) {
  const activeRole = getActiveRole(activeTab);

  // When Full View is selected, navigate to overview (or stay on current nav page)
  function handleRoleTab(roleId) {
    if (roleId === 'full') {
      // Go to overview only if currently on a role dashboard
      const rolePaths = ['ceo', 'cto', 'branch', 'ops'];
      if (rolePaths.includes(activeTab)) {
        onTabChange('overview');
      }
      // Otherwise stay on current nav tab
    } else {
      onTabChange(roleId);
    }
  }

  return (
    <aside
      className={`fixed top-0 left-0 h-screen flex flex-col z-30 transition-all duration-300 ease-in-out ${
        collapsed ? 'w-14' : 'w-[220px]'
      }`}
      style={{ backgroundColor: SIDEBAR_BG, borderRight: `1px solid ${BORDER}` }}
      aria-label="Main navigation"
    >
      {/* ── Header: Logo + Hamburger ── */}
      <div
        className="flex items-center h-12 shrink-0 px-3 gap-2"
        style={{ borderBottom: `1px solid ${BORDER}`, backgroundColor: HEADER_BG }}
      >
        {/* Hamburger toggle */}
        <button
          onClick={onToggleCollapse}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={collapsed ? 'Expand' : 'Collapse'}
          className="flex items-center justify-center cursor-pointer border-0 rounded p-1 transition-colors duration-150 shrink-0"
          style={{ background: 'none', color: '#ffffff' }}
          onMouseEnter={e => { e.currentTarget.style.backgroundColor = HOVER_BG; }}
          onMouseLeave={e => { e.currentTarget.style.backgroundColor = 'transparent'; }}
        >
          <Menu size={20} />
        </button>
      </div>

      {/* ── Role Tab Switcher ── */}
      <div
        style={{
          borderBottom: `1px solid ${BORDER}`,
          backgroundColor: ROLE_BG,
          flexShrink: 0,
        }}
        aria-label="Role view selector"
      >
        {collapsed ? (
          /* Collapsed: show short labels stacked vertically */
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px', padding: '6px 0' }}>
            {ROLE_TABS.map(({ id, short, label }) => {
              const isActive = activeRole === id;
              return (
                <button
                  key={id}
                  onClick={() => handleRoleTab(id)}
                  title={label}
                  aria-label={`Switch to ${label} view`}
                  aria-pressed={isActive}
                  style={{
                    width: '36px',
                    height: '22px',
                    fontSize: '0.55rem',
                    fontWeight: 700,
                    letterSpacing: '0.04em',
                    cursor: 'pointer',
                    border: 'none',
                    borderRadius: '3px',
                    background: isActive ? TEAL_MID : 'transparent',
                     color: isActive ? TEAL_LIGHT : '#6d8f8f',
                    transition: 'all 0.15s',
                    fontFamily: 'inherit',
                  }}
                  onMouseEnter={e => { if (!isActive) { e.currentTarget.style.background = HOVER_BG; e.currentTarget.style.color = TEAL_PALE; } }}
                  onMouseLeave={e => { if (!isActive) { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = '#6d8f8f'; } }}
                >
                  {short}
                </button>
              );
            })}
          </div>
        ) : (
          /* Expanded: horizontal scrollable tab strip */
          <div
            style={{
              display: 'flex',
              overflowX: 'auto',
              scrollbarWidth: 'none',
              msOverflowStyle: 'none',
            }}
          >
            {ROLE_TABS.map(({ id, label }) => {
              const isActive = activeRole === id;
              return (
                <button
                  key={id}
                  onClick={() => handleRoleTab(id)}
                  aria-label={`Switch to ${label} view`}
                  aria-pressed={isActive}
                  style={{
                    flexShrink: 0,
                    padding: '8px 10px 7px',
                    fontSize: '0.7rem',
                    fontWeight: isActive ? 700 : 500,
                    cursor: 'pointer',
                    border: 'none',
                    borderBottom: isActive ? `2px solid ${TEAL_MID}` : '2px solid transparent',
                     background: 'transparent',
                     color: isActive ? TEAL_PALE : '#6d8f8f',
                    transition: 'all 0.15s',
                    fontFamily: 'inherit',
                    letterSpacing: '0.02em',
                    whiteSpace: 'nowrap',
                  }}
                  onMouseEnter={e => { if (!isActive) { e.currentTarget.style.color = TEAL_PALE; } }}
                  onMouseLeave={e => { if (!isActive) { e.currentTarget.style.color = '#6d8f8f'; } }}
                >
                  {label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* ── Nav Items ── */}
      <nav className="flex-1 overflow-y-auto py-2" aria-label="Dashboard modules">
        {NAV_ITEMS.map(({ id, label, Icon }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              onClick={() => onTabChange(id)}
              aria-current={isActive ? 'page' : undefined}
              title={collapsed ? label : undefined}
              className={`w-full flex items-center gap-3 transition-colors duration-150 border-0 cursor-pointer relative ${
                collapsed ? 'justify-center px-0 py-3' : 'px-4 py-3'
              }`}
              style={{
                background: isActive ? ACTIVE_BG : 'none',
                color: isActive ? TEAL_PALE : '#a8c5c5',
              }}
              onMouseEnter={e => {
                if (!isActive) {
                  e.currentTarget.style.backgroundColor = HOVER_BG;
                  e.currentTarget.style.color = TEAL_PALE;
                }
              }}
              onMouseLeave={e => {
                if (!isActive) {
                  e.currentTarget.style.backgroundColor = 'transparent';
                  e.currentTarget.style.color = '#a8c5c5';
                }
              }}
            >
              {/* Active left accent bar */}
              {isActive && (
                <span
                  className="absolute left-0 top-0 bottom-0 w-[3px] rounded-r"
                  style={{ backgroundColor: TEAL_MID }}
                />
              )}
              <Icon size={18} style={{ flexShrink: 0 }} />
              {!collapsed && (
                <span style={{ fontSize: '0.8125rem', fontWeight: 500, whiteSpace: 'nowrap', letterSpacing: '0.01em' }}>{label}</span>
              )}
            </button>
          );
        })}
      </nav>

      {/* ── Bottom: Alerts ── */}
      <div
        className={`shrink-0 py-2 flex flex-col ${collapsed ? 'items-center' : 'items-stretch'}`}
        style={{ borderTop: `1px solid ${BORDER}` }}
      >
        <button
          onClick={onAlertOpen}
          title="Alerts"
          aria-label={`Alerts — ${alertCount} active`}
          className={`flex items-center gap-3 transition-colors duration-150 border-0 cursor-pointer relative ${
            collapsed ? 'justify-center px-0 py-3' : 'px-4 py-3'
          }`}
          style={{ background: 'none', color: '#a8c5c5' }}
          onMouseEnter={e => { e.currentTarget.style.backgroundColor = HOVER_BG; e.currentTarget.style.color = TEAL_PALE; }}
          onMouseLeave={e => { e.currentTarget.style.backgroundColor = 'transparent'; e.currentTarget.style.color = '#a8c5c5'; }}
        >
          <span className="relative shrink-0">
            <Notification size={20} />
            {alertCount > 0 && (
              <span
                className="absolute bg-red-600 text-white rounded-full flex items-center justify-center font-bold pointer-events-none leading-none"
                style={{ top: '-5px', right: '-5px', width: '15px', height: '15px', fontSize: '9px' }}
              >
                {alertCount > 9 ? '9+' : alertCount}
              </span>
            )}
          </span>
          {!collapsed && <span style={{ fontSize: '0.8125rem', fontWeight: 500 }}>Alerts</span>}
        </button>
      </div>
    </aside>
  );
}
