/**
 * loadStaticDataset.js
 *
 * Loads a dataset from the pre-exported static JSON files in /data/.
 * Used in the GitHub Pages (static) build instead of the Express API.
 *
 * The static files are built by scripts/export-static-data.js and placed
 * in client/public/data/ before the Vite build, so they end up at:
 *   https://<user>.github.io/ATM_Analysis/data/<name>.json
 *
 * @param {string} apiRoute - e.g. '/api/transactions'
 * @returns {Promise<Array<Object>>}
 */

// Map /api/<route-segment> → /data/<filename>.json
const ROUTE_TO_FILE = {
  '/api/endpoints':           'endpoints.json',
  '/api/transactions':        'transactions.json',
  '/api/electronic-journals': 'electronic-journals.json',
  '/api/telemetry':           'telemetry.json',
  '/api/incidents':           'incidents.json',
  '/api/cash-inventory':      'cash-inventory.json',
  '/api/security-events':     'security-events.json',
  '/api/software-inventory':  'software-inventory.json',
  '/api/retail-baskets':      'retail-baskets.json',
  '/api/branches':            'branches.json',
};

export async function loadStaticDataset(apiRoute) {
  const filename = ROUTE_TO_FILE[apiRoute];
  if (!filename) {
    throw new Error(`No static file mapping for route: ${apiRoute}`);
  }
  // import.meta.env.BASE_URL is set by Vite to the configured base (e.g. /ATM_Analysis/)
  const url = `${import.meta.env.BASE_URL}data/${filename}`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Static data fetch error for ${url}: ${response.status} ${response.statusText}`);
  }
  const json = await response.json();
  if (!json.ok) {
    throw new Error(`Static data error for ${url}: ${json.error}`);
  }
  return json.data;
}

/**
 * Returns true when the app is deployed as a static GitHub Pages site
 * (no Express API backend available).
 *
 * Detection strategy (in priority order):
 *  1. VITE_STATIC_MODE=true env var set at build time (CI flag)
 *  2. Hostname ends with .github.io  (production GH Pages)
 */
export function isStaticMode() {
  if (import.meta.env.VITE_STATIC_MODE === 'true') return true;
  if (typeof window !== 'undefined' && window.location.hostname.endsWith('.github.io')) return true;
  return false;
}
