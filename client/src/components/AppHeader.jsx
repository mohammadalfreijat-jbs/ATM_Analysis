import React from 'react';
import {
  Header,
  HeaderName,
  HeaderGlobalBar,
  HeaderGlobalAction,
  SkipToContent,
  HeaderNavigation,
  HeaderMenuItem,
} from '@carbon/react';
import { Notification, Light, Asleep, DataBase } from '@carbon/icons-react';
import { useATMData } from '../hooks/useATMData';
import JBSLogoWhite from '../assets/logos/JBS_Logo_White.svg';

export default function AppHeader({ activeTab, onTabChange, theme, onThemeToggle, onDataManagerOpen }) {
  const { incidents, securityEvents } = useATMData();

  const p1Open = incidents.filter(
    (i) => i.Priority === 'P1 - Critical' && i.Ticket_Status !== 'Resolved'
  ).length;
  const criticalFraud = securityEvents.filter(
    (e) => Number(e.Correlated_Fraud_Score) >= 90
  ).length;
  const alertCount = p1Open + criticalFraud;

  const tabs = [
    { id: 'overview',      label: 'Overview' },
    { id: 'fleet',         label: 'Fleet Health' },
    { id: 'cash',          label: 'Cash' },
    { id: 'transactions',  label: 'Transactions' },
    { id: 'incidents',     label: 'Incidents' },
    { id: 'security',      label: 'Security' },
    { id: 'retail',        label: 'Retail POS' },
  ];

  return (
    <Header aria-label="JBS ATM Analytics Dashboard">
      <SkipToContent href="#main-content" />

      <HeaderName prefix="">
        <img src={JBSLogoWhite} alt="JBS Bank" style={{ height: '28px', marginRight: '1rem' }} />
        <span style={{ fontSize: '0.875rem', fontWeight: 400, color: '#c6c6c6' }}>
          ATM Analytics
        </span>
      </HeaderName>

      <HeaderNavigation aria-label="Dashboard modules">
        {tabs.map((tab) => (
          <HeaderMenuItem
            key={tab.id}
            isCurrentPage={activeTab === tab.id}
            href="#"
            onClick={(e) => { e.preventDefault(); onTabChange(tab.id); }}
          >
            {tab.label}
          </HeaderMenuItem>
        ))}
      </HeaderNavigation>

      <HeaderGlobalBar>
        <HeaderGlobalAction
          aria-label={`Alerts — ${alertCount} active`}
          tooltipAlignment="end"
          className="jbs-theme-toggle"
        >
          <Notification size={20} />
          {alertCount > 0 && (
            <span className="jbs-alert-badge" aria-hidden="true">
              {alertCount > 9 ? '9+' : alertCount}
            </span>
          )}
        </HeaderGlobalAction>

        <HeaderGlobalAction
          aria-label="Data Manager — upload or edit data"
          tooltipAlignment="end"
          onClick={onDataManagerOpen}
        >
          <DataBase size={20} />
        </HeaderGlobalAction>

        <HeaderGlobalAction
          aria-label={theme === 'g100' ? 'Switch to light theme' : 'Switch to dark theme'}
          tooltipAlignment="end"
          onClick={onThemeToggle}
        >
          {theme === 'g100' ? <Light size={20} /> : <Asleep size={20} />}
        </HeaderGlobalAction>
      </HeaderGlobalBar>
    </Header>
  );
}
