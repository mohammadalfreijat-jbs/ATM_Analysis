/**
 * EmailComposerModal
 *
 * A lightweight modal that pre-fills a message body for two workflows:
 *   - type="sla"  → "Email Support Team" for P1/SLA-breached incidents
 *   - type="fill" → "Request ATM Fill" for low-cash cassettes
 *
 * Props:
 *   open         {boolean}
 *   onClose      {() => void}
 *   type         {"sla" | "fill"}
 *   terminalId   {string}   — ATM machine ID, e.g. "ATM-AMM-002"
 *   siteLocation {string}   — human-readable site name, e.g. "Shmeisani Main Branch"
 *   issue        {string}   — Root_Cause or low-cash description
 *   ticketId     {string}   — Ticket_ID (SLA only)
 *   priority     {string}   — e.g. "P1 - Critical" (SLA only)
 *   currency     {string}   — e.g. "JOD" (fill only)
 *   capacityPct  {number}   — fill % 0-100 (fill only)
 */

import React, { useEffect, useRef, useState } from 'react';
import { Close, Email, Send } from '@carbon/icons-react';

const TEAL  = '#49B3B2';
const RED   = '#da1e28';

function buildSubject(type, terminalId, siteLocation, issue) {
  const name = siteLocation ? `${terminalId} (${siteLocation})` : terminalId;
  if (type === 'sla') {
    return `${name} is currently out of service due to ${issue}`;
  }
  return `${name} requires cash replenishment — ${issue}`;
}

function buildBody(type, props) {
  const { terminalId, siteLocation, issue, ticketId, priority, currency, capacityPct } = props;
  const now = new Date().toLocaleString('en-GB', { timeZone: 'UTC', hour12: false }) + ' UTC';

  if (type === 'sla') {
    return [
      `Dear Support Team,`,
      ``,
      `This is an automated notification from the JBS ATM Management Platform.`,
      ``,
      `A P1 / SLA-critical incident has been raised for the following terminal:`,
      ``,
      `  Terminal ID   : ${terminalId}`,
      `  Site Location : ${siteLocation || '—'}`,
      `  Ticket ID     : ${ticketId || '—'}`,
      `  Priority      : ${priority || 'P1 - Critical'}`,
      `  Issue         : ${issue}`,
      `  Reported At   : ${now}`,
      ``,
      `Immediate action is required to restore service and prevent further SLA breach.`,
      `Please review the ticket in the Incidents dashboard and assign the appropriate field team.`,
      ``,
      `Regards,`,
      `JBS ATM Operations Platform`,
    ].join('\n');
  }

  // fill
  return [
    `Dear CIT Dispatch Team,`,
    ``,
    `This is a cash replenishment request from the JBS ATM Management Platform.`,
    ``,
    `The following ATM has reached a critically low cash level:`,
    ``,
    `  Terminal ID   : ${terminalId}`,
    `  Site Location : ${siteLocation || '—'}`,
    `  Currency      : ${currency || '—'}`,
    `  Current Fill  : ${capacityPct != null ? capacityPct.toFixed(1) + '%' : '—'}`,
    `  Issue         : ${issue}`,
    `  Reported At   : ${now}`,
    ``,
    `Please dispatch a CIT team to replenish this terminal at the earliest opportunity.`,
    ``,
    `Regards,`,
    `JBS ATM Operations Platform`,
  ].join('\n');
}

export default function EmailComposerModal({ open, onClose, type = 'sla', ...props }) {
  const { terminalId = '', siteLocation = '', issue = '', ticketId = '', priority = '', currency = '', capacityPct } = props;

  const subject = buildSubject(type, terminalId, siteLocation, issue || 'unknown issue');
  const defaultBody = buildBody(type, { terminalId, siteLocation, issue, ticketId, priority, currency, capacityPct });

  const [to, setTo]         = useState(type === 'sla' ? 'atm-support@jbs.bank' : 'cit-dispatch@jbs.bank');
  const [subj, setSubj]     = useState(subject);
  const [body, setBody]     = useState(defaultBody);
  const [sent, setSent]     = useState(false);

  // Reset fields when modal opens with new data
  const prevOpen = useRef(false);
  useEffect(() => {
    if (open && !prevOpen.current) {
      setTo(type === 'sla' ? 'atm-support@jbs.bank' : 'cit-dispatch@jbs.bank');
      setSubj(buildSubject(type, terminalId, siteLocation, issue || 'unknown issue'));
      setBody(buildBody(type, { terminalId, siteLocation, issue, ticketId, priority, currency, capacityPct }));
      setSent(false);
    }
    prevOpen.current = open;
  }, [open, type, terminalId, siteLocation, issue, ticketId, priority, currency, capacityPct]);

  const modalRef = useRef(null);
  useEffect(() => {
    if (!open) return;
    const handler = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handler);
    if (modalRef.current) modalRef.current.focus();
    return () => window.removeEventListener('keydown', handler);
  }, [open, onClose]);

  if (!open) return null;

  const accentColor = type === 'sla' ? RED : TEAL;
  const title       = type === 'sla' ? 'Email Support Team' : 'Request ATM Fill';
  const sendLabel   = type === 'sla' ? 'Send to Support Team' : 'Send Fill Request';
  const toLabel     = type === 'sla' ? 'Support Team' : 'CIT Dispatch';

  function handleSend() {
    // Open native mailto — the browser will hand it to the email client.
    // In a production system this would call an SMTP API instead.
    const mailto =
      `mailto:${encodeURIComponent(to)}` +
      `?subject=${encodeURIComponent(subj)}` +
      `&body=${encodeURIComponent(body)}`;
    window.open(mailto, '_blank');
    setSent(true);
  }

  return (
    <>
      {/* Backdrop */}
      <div
        style={{ position: 'fixed', inset: 0, zIndex: 200, background: 'rgba(0,0,0,0.65)' }}
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Modal */}
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="email-modal-title"
        tabIndex={-1}
        style={{
          position: 'fixed',
          top: '50%', left: '50%',
          transform: 'translate(-50%, -50%)',
          zIndex: 201,
          width: 'min(680px, 96vw)',
          maxHeight: '90vh',
          display: 'flex', flexDirection: 'column',
          background: '#0d1818',
          border: `1px solid ${accentColor}44`,
          borderTop: `3px solid ${accentColor}`,
          borderRadius: '6px',
          boxShadow: '0 24px 80px rgba(0,0,0,0.85)',
          outline: 'none',
          overflow: 'hidden',
        }}
      >
        {/* Header */}
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '14px 18px 12px',
          borderBottom: '1px solid rgba(73,179,178,0.14)',
          flexShrink: 0,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Email size={18} style={{ color: accentColor }} />
            <h2 id="email-modal-title" style={{ margin: 0, fontSize: '0.95rem', fontWeight: 600, color: '#f4f4f4' }}>
              {title}
            </h2>
            <span style={{
              padding: '1px 8px', borderRadius: '20px',
              fontSize: '0.65rem', fontWeight: 700,
              background: `${accentColor}22`, color: accentColor,
              border: `1px solid ${accentColor}44`,
            }}>
              {terminalId}
            </span>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            style={{
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              width: 28, height: 28, borderRadius: '4px',
              background: 'none', border: 'none', cursor: 'pointer',
              color: '#6f6f6f', transition: 'color 0.15s, background 0.15s',
            }}
            onMouseEnter={e => { e.currentTarget.style.color = '#f4f4f4'; e.currentTarget.style.background = '#262626'; }}
            onMouseLeave={e => { e.currentTarget.style.color = '#6f6f6f'; e.currentTarget.style.background = 'none'; }}
          >
            <Close size={18} />
          </button>
        </div>

        {/* Body — scrollable */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {/* To */}
          <label style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <span style={{ fontSize: '0.7rem', fontWeight: 600, color: '#8d8d8d', letterSpacing: '0.08em', textTransform: 'uppercase' }}>To ({toLabel})</span>
            <input
              value={to}
              onChange={e => setTo(e.target.value)}
              style={inputStyle}
              onFocus={e => { e.target.style.borderColor = accentColor; }}
              onBlur={e =>  { e.target.style.borderColor = 'rgba(73,179,178,0.2)'; }}
            />
          </label>

          {/* Subject */}
          <label style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <span style={{ fontSize: '0.7rem', fontWeight: 600, color: '#8d8d8d', letterSpacing: '0.08em', textTransform: 'uppercase' }}>Subject</span>
            <input
              value={subj}
              onChange={e => setSubj(e.target.value)}
              style={inputStyle}
              onFocus={e => { e.target.style.borderColor = accentColor; }}
              onBlur={e =>  { e.target.style.borderColor = 'rgba(73,179,178,0.2)'; }}
            />
          </label>

          {/* Body */}
          <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', flex: 1 }}>
            <span style={{ fontSize: '0.7rem', fontWeight: 600, color: '#8d8d8d', letterSpacing: '0.08em', textTransform: 'uppercase' }}>Message</span>
            <textarea
              value={body}
              onChange={e => setBody(e.target.value)}
              rows={14}
              style={{ ...inputStyle, resize: 'vertical', fontFamily: 'monospace', fontSize: '0.78rem', lineHeight: 1.6, minHeight: '220px' }}
              onFocus={e => { e.target.style.borderColor = accentColor; }}
              onBlur={e =>  { e.target.style.borderColor = 'rgba(73,179,178,0.2)'; }}
            />
          </label>
        </div>

        {/* Footer */}
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '12px 18px',
          borderTop: '1px solid rgba(73,179,178,0.14)',
          flexShrink: 0,
        }}>
          <span style={{ fontSize: '0.7rem', color: '#525252' }}>
            {sent ? '✓ Email client opened — message ready to send.' : 'Review and edit before sending.'}
          </span>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button onClick={onClose} style={ghostBtnStyle}>Cancel</button>
            <button
              onClick={handleSend}
              style={{ ...solidBtnStyle, background: accentColor, borderColor: accentColor }}
              onMouseEnter={e => { e.currentTarget.style.opacity = '0.85'; }}
              onMouseLeave={e => { e.currentTarget.style.opacity = '1'; }}
            >
              <Send size={14} />
              {sendLabel}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}

const inputStyle = {
  width: '100%',
  background: '#162020',
  border: '1px solid rgba(73,179,178,0.2)',
  borderRadius: '4px',
  color: '#e8f4f4',
  fontSize: '0.82rem',
  fontFamily: 'inherit',
  padding: '7px 10px',
  outline: 'none',
  boxSizing: 'border-box',
  transition: 'border-color 0.15s',
};

const ghostBtnStyle = {
  display: 'inline-flex', alignItems: 'center', gap: '5px',
  padding: '6px 14px', borderRadius: '4px',
  background: 'transparent', border: '1px solid rgba(73,179,178,0.3)',
  color: '#8d8d8d', fontSize: '0.78rem', fontWeight: 500,
  cursor: 'pointer', fontFamily: 'inherit', transition: 'all 0.15s',
};

const solidBtnStyle = {
  display: 'inline-flex', alignItems: 'center', gap: '5px',
  padding: '6px 16px', borderRadius: '4px',
  color: '#fff', fontSize: '0.78rem', fontWeight: 600,
  cursor: 'pointer', fontFamily: 'inherit', border: '1px solid',
  transition: 'opacity 0.15s',
};
