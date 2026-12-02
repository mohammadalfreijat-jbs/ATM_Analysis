import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import Papa from 'papaparse';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH   = path.join(__dirname, 'data', 'jbs_atm.db');
const DATA_DIR  = path.join(__dirname, 'data');

// ── Table definitions ─────────────────────────────────────────────────────────
// Normalized: location columns (Site_Location, City, Latitude, Longitude) live
// only in `endpoints`. All fact tables keep Terminal_ID (or Store_ID) as a FK.
// columns: array of [name, type, ?extra] — extra can be 'REFERENCES endpoints(Endpoint_ID)'
const DATASETS = [
  {
    table: 'endpoints',
    file:  '00_Endpoint_Locations_Master.csv',
    columns: [
      ['Endpoint_ID',   'TEXT', 'PRIMARY KEY'],
      ['Endpoint_Type', 'TEXT'],
      ['Site_Location', 'TEXT'],
      ['City',          'TEXT'],
      ['Country',       'TEXT'],
      ['Latitude',      'REAL'],
      ['Longitude',     'REAL'],
    ],
  },
  {
    table: 'transactions',
    file:  '01_Transactions_Payments.csv',
    // Removed: Site_Location, City, Latitude, Longitude (join endpoints via Terminal_ID)
    columns: [
      ['Transaction_ID',        'TEXT', 'UNIQUE NOT NULL'],
      ['Timestamp_UTC',         'TEXT'],
      ['Terminal_ID',           'TEXT', 'REFERENCES endpoints(Endpoint_ID)'],
      ['Channel',               'TEXT'],
      ['Module_Source',         'TEXT'],
      ['Transaction_Type',      'TEXT'],
      ['Masked_PAN',            'TEXT'],
      ['STAN',                  'TEXT'],
      ['RRN',                   'TEXT'],
      ['Amount',                'REAL'],
      ['Currency',              'TEXT'],
      ['Host_Response_Code',    'TEXT'],
      ['Status',                'TEXT'],
      ['Auth_Latency_ms',       'REAL'],
      ['Acquirer_Issuer_Route', 'TEXT'],
      ['Fee_Amount',            'REAL'],
    ],
  },
  {
    table: 'electronic_journals',
    file:  '02_Electronic_Journal_Logs.csv',
    // Removed: Site_Location, City, Latitude, Longitude
    columns: [
      ['EJ_Entry_ID',            'TEXT', 'UNIQUE NOT NULL'],
      ['Timestamp_UTC',          'TEXT'],
      ['Terminal_ID',            'TEXT', 'REFERENCES endpoints(Endpoint_ID)'],
      ['Linked_Transaction_ID',  'TEXT', 'REFERENCES transactions(Transaction_ID)'],
      ['Log_Source',             'TEXT'],
      ['Retrieval_Mode',         'TEXT'],
      ['Event_Code',             'TEXT'],
      ['Masked_Card_Ref',        'TEXT'],
      ['Journal_Detail_Raw',     'TEXT'],
      ['Dispense_Audit_Status',  'TEXT'],
      ['Dispute_Flag',           'TEXT'],
    ],
  },
  {
    table: 'telemetry',
    file:  '03_Device_Availability_Telemetry.csv',
    // Removed: Site_Location, City, Latitude, Longitude
    columns: [
      ['Event_ID',          'TEXT', 'UNIQUE NOT NULL'],
      ['Timestamp_UTC',     'TEXT'],
      ['Terminal_ID',       'TEXT', 'REFERENCES endpoints(Endpoint_ID)'],
      ['Device_Type',       'TEXT'],
      ['Hardware_Vendor',   'TEXT'],
      ['Component_Module',  'TEXT'],
      ['XFS_Status_Code',   'TEXT'],
      ['Severity',          'TEXT'],
      ['Operational_State', 'TEXT'],
      ['Uptime_Pct_24h',    'REAL'],
      ['Telemetry_Protocol','TEXT'],
    ],
  },
  {
    table: 'incidents',
    file:  '04_Incidents_SLA_Tickets.csv',
    // Removed: Site_Location, City, Latitude, Longitude
    columns: [
      ['Ticket_ID',               'TEXT', 'UNIQUE NOT NULL'],
      ['Created_UTC',             'TEXT'],
      ['Terminal_ID',             'TEXT', 'REFERENCES endpoints(Endpoint_ID)'],
      ['Source_Event_ID',         'TEXT', 'REFERENCES telemetry(Event_ID)'],
      ['Category',                'TEXT'],
      ['Priority',                'TEXT'],
      ['Assigned_Group',          'TEXT'],
      ['Ticket_Status',           'TEXT'],
      ['SLA_Target_Mins',         'REAL'],
      ['Actual_Resolution_Mins',  'REAL'],
      ['SLA_Breached',            'TEXT'],
      ['Resolution_Method',       'TEXT'],
      ['Root_Cause',              'TEXT'],
    ],
  },
  {
    table: 'cash_inventory',
    file:  '05_Cash_Management_Inventory.csv',
    // Removed: Site_Location, City, Latitude, Longitude
    columns: [
      ['Snapshot_ID',                 'TEXT', 'UNIQUE NOT NULL'],
      ['Timestamp_UTC',               'TEXT'],
      ['Terminal_ID',                 'TEXT', 'REFERENCES endpoints(Endpoint_ID)'],
      ['Cassette_ID',                 'TEXT'],
      ['Cassette_Type',               'TEXT'],
      ['Currency',                    'TEXT'],
      ['Denomination',                'REAL'],
      ['Note_Count',                  'REAL'],
      ['Cash_Value',                  'REAL'],
      ['Capacity_Pct',                'REAL'],
      ['Forecasted_Depletion_Date',   'TEXT'],
      ['Recommended_Replenish_Qty',   'REAL'],
      ['CIT_Order_ID',                'TEXT'],
      ['GS1_Container_SSCC',          'TEXT'],
      ['Reconciliation_Variance',     'REAL'],
    ],
  },
  {
    table: 'security_events',
    file:  '06_Security_Events.csv',
    // Removed: Site_Location, City, Latitude, Longitude
    columns: [
      ['Security_Event_ID',      'TEXT', 'UNIQUE NOT NULL'],
      ['Timestamp_UTC',          'TEXT'],
      ['Terminal_ID',            'TEXT', 'REFERENCES endpoints(Endpoint_ID)'],
      ['Security_Module',        'TEXT'],
      ['Threat_Category',        'TEXT'],
      ['Severity',               'TEXT'],
      ['Process_or_Object',      'TEXT'],
      ['Policy_Action',          'TEXT'],
      ['HDE_Encryption_State',   'TEXT'],
      ['Correlated_Fraud_Score', 'REAL'],
      ['SIEM_Forwarded',         'TEXT'],
    ],
  },
  {
    table: 'software_inventory',
    file:  '07_Software_Asset_Inventory.csv',
    // Removed: Branch_or_Site (≈ Site_Location), City, Latitude, Longitude
    columns: [
      ['Terminal_ID',           'TEXT', 'UNIQUE NOT NULL REFERENCES endpoints(Endpoint_ID)'],
      ['Serial_Number',         'TEXT'],
      ['Model',                 'TEXT'],
      ['OS_Version',            'TEXT'],
      ['VCP_Software_Version',  'TEXT'],
      ['BIOS_Version',          'TEXT'],
      ['BIOS_Password_Managed', 'TEXT'],
      ['Last_Patch_Package_ID', 'TEXT'],
      ['Deployment_Status',     'TEXT'],
      ['Last_Deployment_UTC',   'TEXT'],
      ['TPM_Status',            'TEXT'],
      ['IP_Address',            'TEXT'],
    ],
  },
  {
    table: 'marketing',
    file:  '08_Marketing_Engagement.csv',
    // Removed: Site_Location, City, Latitude, Longitude
    columns: [
      ['Interaction_ID',      'TEXT', 'UNIQUE NOT NULL'],
      ['Timestamp_UTC',       'TEXT'],
      ['Terminal_ID',         'TEXT', 'REFERENCES endpoints(Endpoint_ID)'],
      ['Channel',             'TEXT'],
      ['Customer_Segment',    'TEXT'],
      ['Campaign_ID',         'TEXT'],
      ['Campaign_Name',       'TEXT'],
      ['Offer_Type',          'TEXT'],
      ['Impression_Flag',     'TEXT'],
      ['Customer_Action',     'TEXT'],
      ['Dwell_Time_Sec',      'REAL'],
      ['Estimated_Lead_Value','REAL'],
    ],
  },
  {
    table: 'retail_baskets',
    file:  '09_Retail_POS_SelfService.csv',
    // Removed: Site_Location, City, Latitude, Longitude
    // Store_ID is a FK to endpoints.Endpoint_ID (retail store entries)
    columns: [
      ['Basket_ID',              'TEXT', 'UNIQUE NOT NULL'],
      ['Timestamp_UTC',          'TEXT'],
      ['Store_ID',               'TEXT', 'REFERENCES endpoints(Endpoint_ID)'],
      ['Touchpoint_ID',          'TEXT'],
      ['Touchpoint_Type',        'TEXT'],
      ['Vynamic_Module',         'TEXT'],
      ['Item_Count',             'REAL'],
      ['Gross_Amount',           'REAL'],
      ['Discount_Amount',        'REAL'],
      ['Net_Amount',             'REAL'],
      ['Payment_Method',         'TEXT'],
      ['Digital_Receipt_Issued', 'TEXT'],
      ['Smart_Vision_Event',     'TEXT'],
      ['Cash_Recycler_Status',   'TEXT'],
    ],
  },
];

// ── Helpers ───────────────────────────────────────────────────────────────────
function parseCSV(filepath) {
  let text = fs.readFileSync(filepath, 'utf8');
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  return Papa.parse(text, {
    header: true,
    skipEmptyLines: true,
    dynamicTyping: true,
    transformHeader: (h) => h.trim(),
  }).data;
}

// ── Initialise DB ─────────────────────────────────────────────────────────────
const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL'); // better concurrent read performance
// FK enforcement is turned on after seeding so CSV data with dangling references
// (e.g. incidents referencing telemetry Event_IDs from a different batch) can
// still be loaded. At runtime all API writes respect FK constraints.
db.pragma('foreign_keys = OFF');

for (const { table, file, columns } of DATASETS) {
  if (table === 'endpoints') {
    // endpoints uses Endpoint_ID as its own PK — no separate _id column
    const colDefs = columns
      .map(([name, type, extra]) => `"${name}" ${type}${extra ? ' ' + extra : ''}`)
      .join(', ');
    db.prepare(`CREATE TABLE IF NOT EXISTS "${table}" (${colDefs})`).run();
  } else {
    // All fact tables: auto-increment _id PK + columns with optional FK constraints
    const colDefs = columns
      .map(([name, type, extra]) => `"${name}" ${type}${extra ? ' ' + extra : ''}`)
      .join(', ');
    db.prepare(`CREATE TABLE IF NOT EXISTS "${table}" (_id INTEGER PRIMARY KEY AUTOINCREMENT, ${colDefs})`).run();
  }

  // ── Indexes ────────────────────────────────────────────────────────────────
  if (table !== 'endpoints') {
    // Index on the FK column (Terminal_ID or Store_ID)
    const fkCol = table === 'retail_baskets' ? 'Store_ID' : 'Terminal_ID';
    db.prepare(`CREATE INDEX IF NOT EXISTS "idx_${table}_${fkCol}" ON "${table}" ("${fkCol}")`).run();

    // Index on the timestamp column where it exists
    const tsCol = table === 'incidents' ? 'Created_UTC'
                : table === 'software_inventory' ? 'Last_Deployment_UTC'
                : 'Timestamp_UTC';
    db.prepare(`CREATE INDEX IF NOT EXISTS "idx_${table}_${tsCol}" ON "${table}" ("${tsCol}")`).run();
  }

  // ── Seed from CSV if the table is empty ───────────────────────────────────
  const count = db.prepare(`SELECT COUNT(*) AS n FROM "${table}"`).get().n;
  if (count === 0) {
    const csvPath = path.join(DATA_DIR, file);
    if (fs.existsSync(csvPath)) {
      const rows = parseCSV(csvPath);
      // Only insert columns that exist in this table's definition
      const colNames     = columns.map(([name]) => `"${name}"`).join(', ');
      const placeholders = columns.map(() => '?').join(', ');
      const insert = db.prepare(`INSERT OR IGNORE INTO "${table}" (${colNames}) VALUES (${placeholders})`);
      const insertMany = db.transaction((rows) => {
        for (const row of rows) {
          insert.run(columns.map(([name]) => row[name] ?? null));
        }
      });
      insertMany(rows);
      console.log(`  ✔ Seeded "${table}" with ${rows.length} rows from ${file}`);
    }
  }
}

// Re-enable FK enforcement for all runtime API operations
db.pragma('foreign_keys = ON');

export { db, DATASETS };
