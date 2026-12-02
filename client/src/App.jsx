import React, { useState, useEffect } from 'react';
import { Theme, GlobalTheme } from '@carbon/react';
import { DataProvider } from './data/DataContext';
import AppShell from './components/AppShell';
import Sidebar from './components/Sidebar';
import TopBar from './components/TopBar';
import GlobalFilterBar from './components/GlobalFilterBar';
import DataManager from './components/DataManager';
import ATMEmulator from './components/ATMEmulator';
import AlertDrawer from './components/AlertDrawer';
import OverviewPage from './pages/OverviewPage';
import FleetHealthPage from './pages/FleetHealthPage';
import CashOptimizationPage from './pages/CashOptimizationPage';
import TransactionPage from './pages/TransactionPage';
import IncidentsPage from './pages/IncidentsPage';
import SecurityPage from './pages/SecurityPage';
import RetailPOSPage from './pages/RetailPOSPage';
import ATMTerminalsPage from './pages/ATMTerminalsPage';
import CEODashboard from './pages/CEODashboard';
import CTODashboard from './pages/CTODashboard';
import BranchManagerDashboard from './pages/BranchManagerDashboard';
import OpsManagerDashboard from './pages/OpsManagerDashboard';
import { useATMData } from './hooks/useATMData';
import './styles/jbs-theme.scss';

const PAGES = {
  overview:     OverviewPage,
  fleet:        FleetHealthPage,
  cash:         CashOptimizationPage,
  transactions: TransactionPage,
  incidents:    IncidentsPage,
  security:     SecurityPage,
  retail:       RetailPOSPage,
  terminals:    ATMTerminalsPage,
  ceo:          CEODashboard,
  cto:          CTODashboard,
  branch:       BranchManagerDashboard,
  ops:          OpsManagerDashboard,
};

// Role tab IDs — used to sync Sidebar role tabs with PAGES
export const ROLE_TAB_IDS = ['ceo', 'cto', 'branch', 'ops'];

// Inner component so it can call useATMData (must be inside DataProvider)
function DashboardShell({ activeTab, setActiveTab, theme, onThemeToggle, collapsed, setCollapsed, dataManagerOpen, setDataManagerOpen, alertOpen, setAlertOpen, emulatorOpen, setEmulatorOpen }) {
  const { incidents, securityEvents } = useATMData();

  const p1Open = incidents.filter(
    (i) => i.Priority === 'P1 - Critical' && i.Ticket_Status !== 'Resolved'
  ).length;
  const criticalFraud = securityEvents.filter(
    (e) => Number(e.Correlated_Fraud_Score) >= 90
  ).length;
  const alertCount = p1Open + criticalFraud;

  const PageComponent = PAGES[activeTab] || OverviewPage;

  return (
    <AppShell
      collapsed={collapsed}
      sidebar={
        <Sidebar
          activeTab={activeTab}
          onTabChange={setActiveTab}
          theme={theme}
          collapsed={collapsed}
          onToggleCollapse={() => setCollapsed((c) => !c)}
          alertCount={alertCount}
          onAlertOpen={() => setAlertOpen(true)}
        />
      }
    >
      <TopBar activeTab={activeTab} onDataManagerOpen={() => setDataManagerOpen(true)} onEmulatorOpen={() => setEmulatorOpen(true)} />
      <GlobalFilterBar />
      <main
        id="main-content"
        className="flex-1 overflow-y-auto"
        style={{ backgroundColor: 'var(--jbs-surface-00, #101010)' }}
      >
        <PageComponent theme={theme} />
      </main>
      <DataManager open={dataManagerOpen} onClose={() => setDataManagerOpen(false)} />
      <ATMEmulator open={emulatorOpen} onClose={() => setEmulatorOpen(false)} />
      <AlertDrawer open={alertOpen} onClose={() => setAlertOpen(false)} />
    </AppShell>
  );
}

export default function App() {
  const [activeTab, setActiveTab] = useState('overview');
  const [theme, setTheme] = useState('g100');
  const [dataManagerOpen, setDataManagerOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem('jbs-sidebar-collapsed') === 'true'; }
    catch { return false; }
  });
  const [alertOpen, setAlertOpen] = useState(false);
  const [emulatorOpen, setEmulatorOpen] = useState(false);

  const handleThemeToggle = () => {
    setTheme((t) => (t === 'g100' ? 'white' : 'g100'));
  };

  useEffect(() => {
    const html = document.documentElement;
    html.setAttribute('data-carbon-theme', theme);
    html.classList.remove('cds--g100', 'cds--white');
    html.classList.add(theme === 'g100' ? 'cds--g100' : 'cds--white');
  }, [theme]);

  useEffect(() => {
    try { localStorage.setItem('jbs-sidebar-collapsed', String(collapsed)); }
    catch {}
  }, [collapsed]);

  return (
    <DataProvider>
      <GlobalTheme theme={theme} />
      <Theme theme={theme}>
        <DashboardShell
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          theme={theme}
          onThemeToggle={handleThemeToggle}
          collapsed={collapsed}
          setCollapsed={setCollapsed}
          dataManagerOpen={dataManagerOpen}
          setDataManagerOpen={setDataManagerOpen}
          alertOpen={alertOpen}
          setAlertOpen={setAlertOpen}
          emulatorOpen={emulatorOpen}
          setEmulatorOpen={setEmulatorOpen}
        />
      </Theme>
    </DataProvider>
  );
}
