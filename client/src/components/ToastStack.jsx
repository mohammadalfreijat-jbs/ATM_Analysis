import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';

/*
 * ToastStack — fixed top-right floating notification stack.
 *
 * Props:
 *   toasts  {Array}   — [{ id, kind: 'error'|'warning'|'info'|'success', title, message }]
 *
 * Renders into document.body via a portal so it never affects page layout.
 */

const KIND = {
  error:   { bg: '#2d1a1a', border: '#da1e28', accent: '#da1e28', icon: '⛔', label: 'Error'   },
  warning: { bg: '#2b2200', border: '#f1c21b', accent: '#f1c21b', icon: '⚠',  label: 'Warning' },
  success: { bg: '#0d2116', border: '#24a148', accent: '#24a148', icon: '✓',  label: 'Success' },
  info:    { bg: '#0d1e1e', border: '#8CE6E5', accent: '#8CE6E5', icon: 'ℹ',  label: 'Info'    },
};

function Toast({ id, kind = 'info', title, message, onDismiss }) {
  const k = KIND[kind] || KIND.info;
  const [visible, setVisible] = useState(false);

  // Fade in on mount
  useEffect(() => {
    const t = setTimeout(() => setVisible(true), 20);
    return () => clearTimeout(t);
  }, []);

  const handleDismiss = () => {
    setVisible(false);
    setTimeout(() => onDismiss(id), 220);
  };

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'flex-start',
        gap: '10px',
        background: k.bg,
        border: `1px solid ${k.border}`,
        borderLeft: `3px solid ${k.accent}`,
        borderRadius: '6px',
        padding: '10px 12px',
        boxShadow: '0 4px 16px rgba(0,0,0,0.5)',
        opacity: visible ? 1 : 0,
        transform: visible ? 'translateX(0)' : 'translateX(20px)',
        transition: 'opacity 0.2s ease, transform 0.2s ease',
        maxWidth: '320px',
        width: '320px',
        pointerEvents: 'all',
      }}
      role="alert"
      aria-live="assertive"
    >
      {/* Icon */}
      <span style={{ fontSize: '14px', color: k.accent, flexShrink: 0, marginTop: '1px', lineHeight: 1 }}>
        {k.icon}
      </span>

      {/* Content */}
      <div style={{ flex: 1, minWidth: 0 }}>
        <p style={{ margin: 0, fontSize: '0.75rem', fontWeight: 600, color: k.accent, letterSpacing: '0.02em' }}>
          {title}
        </p>
        {message && (
          <p style={{ margin: '3px 0 0', fontSize: '0.7rem', color: '#c6c6c6', lineHeight: 1.4, wordBreak: 'break-word' }}>
            {message}
          </p>
        )}
      </div>

      {/* Dismiss */}
      <button
        onClick={handleDismiss}
        aria-label="Dismiss notification"
        style={{
          flexShrink: 0,
          background: 'none',
          border: 'none',
          color: '#6f6f6f',
          cursor: 'pointer',
          fontSize: '14px',
          lineHeight: 1,
          padding: '0 2px',
          marginTop: '1px',
        }}
        onMouseEnter={e => { e.currentTarget.style.color = '#f4f4f4'; }}
        onMouseLeave={e => { e.currentTarget.style.color = '#6f6f6f'; }}
      >
        ✕
      </button>
    </div>
  );
}

export default function ToastStack({ toasts = [] }) {
  const [dismissed, setDismissed] = useState([]);

  const visible = toasts.filter((t) => !dismissed.includes(t.id));

  if (visible.length === 0) return null;

  return createPortal(
    <div
      style={{
        position: 'fixed',
        top: '56px',       /* below the sidebar header height */
        right: '16px',
        zIndex: 9000,
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
        pointerEvents: 'none',
        maxHeight: 'calc(100vh - 80px)',
        overflowY: 'auto',
        paddingBottom: '8px',
      }}
      aria-label="Notifications"
    >
      {visible.map((t) => (
        <Toast
          key={t.id}
          {...t}
          onDismiss={(id) => setDismissed((prev) => [...prev, id])}
        />
      ))}
    </div>,
    document.body
  );
}
