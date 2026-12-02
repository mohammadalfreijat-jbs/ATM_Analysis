import React from 'react';

/**
 * AppShell — provides the two-column layout:
 *   [Sidebar] [Main content area]
 *
 * The sidebar width is controlled by the `collapsed` prop.
 * The main area shifts its left margin to match, with a smooth CSS transition.
 */
export default function AppShell({ sidebar, children, collapsed }) {
  const sidebarWidth = collapsed ? '56px' : '220px';

  return (
    <div className="flex h-screen overflow-hidden">
      {/* Sidebar — fixed, rendered externally and passed as prop */}
      {sidebar}

      {/* Main content area — shifts with sidebar width */}
      <div
        className="flex flex-col flex-1 overflow-hidden transition-all duration-300 ease-in-out"
        style={{ marginLeft: sidebarWidth }}
      >
        {children}
      </div>
    </div>
  );
}
