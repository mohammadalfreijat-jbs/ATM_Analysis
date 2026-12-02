/**
 * export-static-data.js
 *
 * Converts all CSV datasets (via the SQLite DB join logic) into static JSON
 * files that the GitHub Pages build can serve from client/public/data/.
 *
 * Must be run from the server/ directory so Node.js resolves better-sqlite3
 * and papaparse from server/node_modules:
 *
 *   cd server && node ../scripts/export-static-data.js
 *
 * (This is exactly what the GitHub Actions workflow does.)
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import Database from 'better-sqlite3';
import Papa from 'papaparse';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// __dirname = scripts/  →  ROOT = project root
const ROOT      = path.join(__dirname, '..');
// server/ and client/ are always relative to ROOT regardless of cwd
const DB_PATH   = path.join(ROOT, 'server', 'data', 'jbs_atm.db');
const DATA_DIR  = path.join(ROOT, 'server', 'data');
const OUT_DIR   = path.join(ROOT, 'client', 'public', 'data');

fs.mkdirSync(OUT_DIR, { recursive: true });

const db = new Database(DB_PATH, { readonly: true });

function stripId({ _id, ...rest }) { return rest; }

function getRows(table, fkCol = 'Terminal_ID') {
  if (table === 'endpoints') {
    return db.prepare(`SELECT * FROM "endpoints"`).all();
  }
  return db
    .prepare(`
      SELECT
        t.*,
        e."Site_Location",
        e."City",
        e."Latitude",
        e."Longitude"
      FROM "${table}" t
      LEFT JOIN "endpoints" e ON t."${fkCol}" = e."Endpoint_ID"
    `)
    .all()
    .map(stripId);
}

const FK_COL = { retail_baskets: 'Store_ID' };
function fkColFor(table) { return FK_COL[table] || 'Terminal_ID'; }

// Matches the route→table mapping in server/index.js
const EXPORTS = [
  { file: 'endpoints.json',           table: 'endpoints' },
  { file: 'transactions.json',        table: 'transactions' },
  { file: 'electronic-journals.json', table: 'electronic_journals' },
  { file: 'telemetry.json',           table: 'telemetry' },
  { file: 'incidents.json',           table: 'incidents' },
  { file: 'cash-inventory.json',      table: 'cash_inventory' },
  { file: 'security-events.json',     table: 'security_events' },
  { file: 'software-inventory.json',  table: 'software_inventory' },
  { file: 'retail-baskets.json',      table: 'retail_baskets' },
];

for (const { file, table } of EXPORTS) {
  const data  = getRows(table, fkColFor(table));
  const outPath = path.join(OUT_DIR, file);
  fs.writeFileSync(outPath, JSON.stringify({ ok: true, count: data.length, data }));
  console.log(`✔  ${file}  (${data.length} rows)`);
}

// Also copy branches.json
const branchesSrc = path.join(DATA_DIR, 'branches.json');
const branches    = JSON.parse(fs.readFileSync(branchesSrc, 'utf8'));
fs.writeFileSync(
  path.join(OUT_DIR, 'branches.json'),
  JSON.stringify({ ok: true, count: branches.length, data: branches }),
);
console.log(`✔  branches.json  (${branches.length} entries)`);

console.log(`\nAll static data exported to ${OUT_DIR}`);
db.close();
