/**
 * JBS ATM Platform — Visualization Color Palette
 *
 * 5-step teal brand ramp:
 *   #008080  #1B807F  #49B3B2  #8CE6E5  #AAFFFE
 *
 * Extended with status semantics so charts that encode health / severity
 * still read clearly alongside the teal base.
 */

// ── Core teal ramp ────────────────────────────────────────────────────────────
export const TEAL_900  = '#008080';   // darkest — primary brand
export const TEAL_800  = '#1B807F';   // secondary
export const TEAL_500  = '#49B3B2';   // mid — interactive default
export const TEAL_300  = '#8CE6E5';   // pale
export const TEAL_100  = '#AAFFFE';   // lightest highlight

// ── Status semantics (kept intentionally distinct from teal for clarity) ───────
export const STATUS_OK       = '#24a148';   // green  — healthy / success
export const STATUS_WARN     = '#f1c21b';   // yellow — warning
export const STATUS_CRITICAL = '#da1e28';   // red    — critical
export const STATUS_INFO     = '#8CE6E5';   // teal-300 — informational (on-brand)
export const STATUS_PURPLE   = '#8a3ffc';   // purple — administrative
export const STATUS_ORANGE   = '#ff832b';   // orange — low-cash / action

// ── Sequential categorical palette — 8 steps cycling teal ────────────────────
// Use for charts that need multiple distinct series with no semantic meaning.
// Steps alternate teal depths so adjacent series always contrast.
export const CATEGORICAL = [
  '#49B3B2',  // 1 teal-500
  '#AAFFFE',  // 2 teal-100
  '#008080',  // 3 teal-900
  '#8CE6E5',  // 4 teal-300
  '#1B807F',  // 5 teal-800
  '#6dd4d3',  // 6 teal-400 (interpolated)
  '#c8f8f7',  // 7 teal-200 (interpolated)
  '#004f4f',  // 8 teal-950 (deep)
];

// ── Named color scale helpers ─────────────────────────────────────────────────

/**
 * Build a Carbon Charts `color` option object for a known set of group names.
 * Falls back to CATEGORICAL cycling for any extra groups.
 *
 * @param  {Record<string,string>} [overrides]  — explicit { groupName: hex } mappings
 * @returns Carbon Charts color option { scale: { ... } }
 */
export function chartColors(overrides = {}) {
  return { scale: overrides };
}

/**
 * Pre-built color scales for the most common named group sets across the platform.
 */

// Transaction / approval status
export const TX_STATUS_COLORS = {
  Approved:  TEAL_500,
  Declined:  STATUS_CRITICAL,
  Pending:   STATUS_WARN,
  Reversed:  STATUS_ORANGE,
  Failed:    '#c0392b',
  Unknown:   '#6f6f6f',
};

// Operational state (ATM health)
export const OP_STATE_COLORS = {
  'In Service':                  STATUS_OK,
  'In Service (Degraded)':       STATUS_WARN,
  'In Service (Low Cash)':       STATUS_ORANGE,
  'Out of Service':              STATUS_CRITICAL,
  'Out of Service (Cash Empty)': STATUS_CRITICAL,
  'Offline / Comm Loss':         '#6f6f6f',
  'Supervisor / Shutdown':       STATUS_PURPLE,
};

// Incident priority
export const PRIORITY_COLORS = {
  'P1 - Critical': STATUS_CRITICAL,
  'P2 - High':     STATUS_ORANGE,
  'P3 - Medium':   STATUS_WARN,
  'P4 - Low':      TEAL_500,
};

// Cash fill bands
export const CASH_FILL_COLORS = {
  'Critical (<20%)': STATUS_CRITICAL,
  'Low (20–35%)':    STATUS_WARN,
  'Healthy (≥35%)':  STATUS_OK,
};

// Security severity
export const SEV_COLORS = {
  Critical: STATUS_CRITICAL,
  High:     STATUS_ORANGE,
  Medium:   STATUS_WARN,
  Info:     STATUS_INFO,
  Low:      TEAL_500,
};

// Currency teal ramp — JOD=deepest, rest step up
export const CURRENCY_COLORS = {
  JOD: TEAL_900,
  USD: TEAL_800,
  SAR: TEAL_500,
  ILS: TEAL_300,
  EUR: '#6dd4d3',
};

// SLA compliance
export const SLA_COLORS = {
  'SLA Met':     STATUS_OK,
  'SLA Breached': STATUS_CRITICAL,
};

// Customer action / marketing
export const CUSTOMER_ACTION_COLORS = {
  Accepted:           TEAL_500,
  Callback_Requested: TEAL_300,
  QR_Scanned:         TEAL_100,
  Dismissed:          '#6f6f6f',
  Ignored:            '#525252',
  Expired:            '#3d3d3d',
};
