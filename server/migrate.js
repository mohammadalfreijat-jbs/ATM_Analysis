/**
 * migrate.js — one-shot normalization migration
 *
 * Drops all fact tables and re-creates them in the normalized schema,
 * then re-seeds from CSV.  Run once with:  node server/migrate.js
 *
 * Safe to re-run; uses DROP TABLE IF EXISTS so it is idempotent.
 */

import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import Papa from 'papaparse';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH   = path.join(__dirname, 'data', 'jbs_atm.db');
const DATA_DIR  = path.join(__dirname, 'data');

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

const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = OFF'); // OFF during migration so we can drop in any order

// ── Drop all tables (fact tables first, then endpoints) ───────────────────────
const FACT_TABLES = [
  'retail_baskets', 'marketing', 'software_inventory', 'security_events',
  'cash_inventory', 'incidents', 'telemetry', 'electronic_journals', 'transactions',
];
for (const t of FACT_TABLES) {
  db.prepare(`DROP TABLE IF EXISTS "${t}"`).run();
  console.log(`  ✘ Dropped "${t}"`);
}
db.prepare('DROP TABLE IF EXISTS "endpoints"').run();
console.log('  ✘ Dropped "endpoints"');

// ── Re-create normalized schema ───────────────────────────────────────────────
db.prepare(`
  CREATE TABLE "endpoints" (
    "Endpoint_ID"   TEXT PRIMARY KEY,
    "Endpoint_Type" TEXT,
    "Site_Location" TEXT,
    "City"          TEXT,
    "Country"       TEXT,
    "Latitude"      REAL,
    "Longitude"     REAL
  )
`).run();

db.prepare(`
  CREATE TABLE "transactions" (
    _id                    INTEGER PRIMARY KEY AUTOINCREMENT,
    "Transaction_ID"       TEXT UNIQUE,
    "Timestamp_UTC"        TEXT,
    "Terminal_ID"          TEXT REFERENCES endpoints(Endpoint_ID),
    "Channel"              TEXT,
    "Module_Source"        TEXT,
    "Transaction_Type"     TEXT,
    "Masked_PAN"           TEXT,
    "STAN"                 TEXT,
    "RRN"                  TEXT,
    "Amount"               REAL,
    "Currency"             TEXT,
    "Host_Response_Code"   TEXT,
    "Status"               TEXT,
    "Auth_Latency_ms"      REAL,
    "Acquirer_Issuer_Route" TEXT,
    "Fee_Amount"           REAL
  )
`).run();

db.prepare(`
  CREATE TABLE "electronic_journals" (
    _id                      INTEGER PRIMARY KEY AUTOINCREMENT,
    "EJ_Entry_ID"            TEXT UNIQUE,
    "Timestamp_UTC"          TEXT,
    "Terminal_ID"            TEXT REFERENCES endpoints(Endpoint_ID),
    "Linked_Transaction_ID"  TEXT,
    "Log_Source"             TEXT,
    "Retrieval_Mode"         TEXT,
    "Event_Code"             TEXT,
    "Masked_Card_Ref"        TEXT,
    "Journal_Detail_Raw"     TEXT,
    "Dispense_Audit_Status"  TEXT,
    "Dispute_Flag"           TEXT
  )
`).run();

db.prepare(`
  CREATE TABLE "telemetry" (
    _id                   INTEGER PRIMARY KEY AUTOINCREMENT,
    "Event_ID"            TEXT UNIQUE,
    "Timestamp_UTC"       TEXT,
    "Terminal_ID"         TEXT REFERENCES endpoints(Endpoint_ID),
    "Device_Type"         TEXT,
    "Hardware_Vendor"     TEXT,
    "Component_Module"    TEXT,
    "XFS_Status_Code"     TEXT,
    "Severity"            TEXT,
    "Operational_State"   TEXT,
    "Uptime_Pct_24h"      REAL,
    "Telemetry_Protocol"  TEXT
  )
`).run();

db.prepare(`
  CREATE TABLE "incidents" (
    _id                      INTEGER PRIMARY KEY AUTOINCREMENT,
    "Ticket_ID"              TEXT UNIQUE,
    "Created_UTC"            TEXT,
    "Terminal_ID"            TEXT REFERENCES endpoints(Endpoint_ID),
    "Source_Event_ID"        TEXT,
    "Category"               TEXT,
    "Priority"               TEXT,
    "Assigned_Group"         TEXT,
    "Ticket_Status"          TEXT,
    "SLA_Target_Mins"        REAL,
    "Actual_Resolution_Mins" REAL,
    "SLA_Breached"           TEXT,
    "Resolution_Method"      TEXT,
    "Root_Cause"             TEXT
  )
`).run();

db.prepare(`
  CREATE TABLE "cash_inventory" (
    _id                           INTEGER PRIMARY KEY AUTOINCREMENT,
    "Snapshot_ID"                 TEXT UNIQUE,
    "Timestamp_UTC"               TEXT,
    "Terminal_ID"                 TEXT REFERENCES endpoints(Endpoint_ID),
    "Cassette_ID"                 TEXT,
    "Cassette_Type"               TEXT,
    "Currency"                    TEXT,
    "Denomination"                REAL,
    "Note_Count"                  REAL,
    "Cash_Value"                  REAL,
    "Capacity_Pct"                REAL,
    "Forecasted_Depletion_Date"   TEXT,
    "Recommended_Replenish_Qty"   REAL,
    "CIT_Order_ID"                TEXT,
    "GS1_Container_SSCC"          TEXT,
    "Reconciliation_Variance"     REAL
  )
`).run();

db.prepare(`
  CREATE TABLE "security_events" (
    _id                      INTEGER PRIMARY KEY AUTOINCREMENT,
    "Security_Event_ID"      TEXT UNIQUE,
    "Timestamp_UTC"          TEXT,
    "Terminal_ID"            TEXT REFERENCES endpoints(Endpoint_ID),
    "Security_Module"        TEXT,
    "Threat_Category"        TEXT,
    "Severity"               TEXT,
    "Process_or_Object"      TEXT,
    "Policy_Action"          TEXT,
    "HDE_Encryption_State"   TEXT,
    "Correlated_Fraud_Score" REAL,
    "SIEM_Forwarded"         TEXT
  )
`).run();

db.prepare(`
  CREATE TABLE "software_inventory" (
    _id                      INTEGER PRIMARY KEY AUTOINCREMENT,
    "Terminal_ID"            TEXT UNIQUE REFERENCES endpoints(Endpoint_ID),
    "Serial_Number"          TEXT,
    "Model"                  TEXT,
    "OS_Version"             TEXT,
    "VCP_Software_Version"   TEXT,
    "BIOS_Version"           TEXT,
    "BIOS_Password_Managed"  TEXT,
    "Last_Patch_Package_ID"  TEXT,
    "Deployment_Status"      TEXT,
    "Last_Deployment_UTC"    TEXT,
    "TPM_Status"             TEXT,
    "IP_Address"             TEXT
  )
`).run();

db.prepare(`
  CREATE TABLE "marketing" (
    _id                     INTEGER PRIMARY KEY AUTOINCREMENT,
    "Interaction_ID"        TEXT UNIQUE,
    "Timestamp_UTC"         TEXT,
    "Terminal_ID"           TEXT REFERENCES endpoints(Endpoint_ID),
    "Channel"               TEXT,
    "Customer_Segment"      TEXT,
    "Campaign_ID"           TEXT,
    "Campaign_Name"         TEXT,
    "Offer_Type"            TEXT,
    "Impression_Flag"       TEXT,
    "Customer_Action"       TEXT,
    "Dwell_Time_Sec"        REAL,
    "Estimated_Lead_Value"  REAL
  )
`).run();

db.prepare(`
  CREATE TABLE "retail_baskets" (
    _id                      INTEGER PRIMARY KEY AUTOINCREMENT,
    "Basket_ID"              TEXT UNIQUE,
    "Timestamp_UTC"          TEXT,
    "Store_ID"               TEXT REFERENCES endpoints(Endpoint_ID),
    "Touchpoint_ID"          TEXT,
    "Touchpoint_Type"        TEXT,
    "Vynamic_Module"         TEXT,
    "Item_Count"             REAL,
    "Gross_Amount"           REAL,
    "Discount_Amount"        REAL,
    "Net_Amount"             REAL,
    "Payment_Method"         TEXT,
    "Digital_Receipt_Issued" TEXT,
    "Smart_Vision_Event"     TEXT,
    "Cash_Recycler_Status"   TEXT
  )
`).run();

console.log('  ✔ All tables re-created with normalized schema');

// ── Create indexes ────────────────────────────────────────────────────────────
const indexes = [
  ['transactions',       'Terminal_ID',      'Timestamp_UTC'],
  ['electronic_journals','Terminal_ID',      'Timestamp_UTC'],
  ['telemetry',          'Terminal_ID',      'Timestamp_UTC'],
  ['incidents',          'Terminal_ID',      'Created_UTC'],
  ['cash_inventory',     'Terminal_ID',      'Timestamp_UTC'],
  ['security_events',    'Terminal_ID',      'Timestamp_UTC'],
  ['software_inventory', 'Terminal_ID',      'Last_Deployment_UTC'],
  ['marketing',          'Terminal_ID',      'Timestamp_UTC'],
  ['retail_baskets',     'Store_ID',         'Timestamp_UTC'],
];
for (const [table, fk, ts] of indexes) {
  db.prepare(`CREATE INDEX IF NOT EXISTS "idx_${table}_${fk}" ON "${table}" ("${fk}")`).run();
  db.prepare(`CREATE INDEX IF NOT EXISTS "idx_${table}_${ts}" ON "${table}" ("${ts}")`).run();
}
console.log('  ✔ Indexes created');

// ── Seed from CSV ─────────────────────────────────────────────────────────────
const SEED = [
  { table: 'endpoints',           file: '00_Endpoint_Locations_Master.csv',    cols: ['Endpoint_ID','Endpoint_Type','Site_Location','City','Country','Latitude','Longitude'] },
  { table: 'transactions',        file: '01_Transactions_Payments.csv',         cols: ['Transaction_ID','Timestamp_UTC','Terminal_ID','Channel','Module_Source','Transaction_Type','Masked_PAN','STAN','RRN','Amount','Currency','Host_Response_Code','Status','Auth_Latency_ms','Acquirer_Issuer_Route','Fee_Amount'] },
  { table: 'electronic_journals', file: '02_Electronic_Journal_Logs.csv',       cols: ['EJ_Entry_ID','Timestamp_UTC','Terminal_ID','Linked_Transaction_ID','Log_Source','Retrieval_Mode','Event_Code','Masked_Card_Ref','Journal_Detail_Raw','Dispense_Audit_Status','Dispute_Flag'] },
  { table: 'telemetry',           file: '03_Device_Availability_Telemetry.csv', cols: ['Event_ID','Timestamp_UTC','Terminal_ID','Device_Type','Hardware_Vendor','Component_Module','XFS_Status_Code','Severity','Operational_State','Uptime_Pct_24h','Telemetry_Protocol'] },
  { table: 'incidents',           file: '04_Incidents_SLA_Tickets.csv',         cols: ['Ticket_ID','Created_UTC','Terminal_ID','Source_Event_ID','Category','Priority','Assigned_Group','Ticket_Status','SLA_Target_Mins','Actual_Resolution_Mins','SLA_Breached','Resolution_Method','Root_Cause'] },
  { table: 'cash_inventory',      file: '05_Cash_Management_Inventory.csv',     cols: ['Snapshot_ID','Timestamp_UTC','Terminal_ID','Cassette_ID','Cassette_Type','Currency','Denomination','Note_Count','Cash_Value','Capacity_Pct','Forecasted_Depletion_Date','Recommended_Replenish_Qty','CIT_Order_ID','GS1_Container_SSCC','Reconciliation_Variance'] },
  { table: 'security_events',     file: '06_Security_Events.csv',               cols: ['Security_Event_ID','Timestamp_UTC','Terminal_ID','Security_Module','Threat_Category','Severity','Process_or_Object','Policy_Action','HDE_Encryption_State','Correlated_Fraud_Score','SIEM_Forwarded'] },
  { table: 'software_inventory',  file: '07_Software_Asset_Inventory.csv',      cols: ['Terminal_ID','Serial_Number','Model','OS_Version','VCP_Software_Version','BIOS_Version','BIOS_Password_Managed','Last_Patch_Package_ID','Deployment_Status','Last_Deployment_UTC','TPM_Status','IP_Address'] },
  { table: 'marketing',           file: '08_Marketing_Engagement.csv',          cols: ['Interaction_ID','Timestamp_UTC','Terminal_ID','Channel','Customer_Segment','Campaign_ID','Campaign_Name','Offer_Type','Impression_Flag','Customer_Action','Dwell_Time_Sec','Estimated_Lead_Value'] },
  { table: 'retail_baskets',      file: '09_Retail_POS_SelfService.csv',        cols: ['Basket_ID','Timestamp_UTC','Store_ID','Touchpoint_ID','Touchpoint_Type','Vynamic_Module','Item_Count','Gross_Amount','Discount_Amount','Net_Amount','Payment_Method','Digital_Receipt_Issued','Smart_Vision_Event','Cash_Recycler_Status'] },
];

db.pragma('foreign_keys = OFF'); // keep OFF during bulk seed for speed; re-enabled on next normal start
for (const { table, file, cols } of SEED) {
  const csvPath = path.join(DATA_DIR, file);
  if (!fs.existsSync(csvPath)) { console.warn(`  ⚠ Missing CSV: ${file}`); continue; }
  const rows        = parseCSV(csvPath);
  const colNames    = cols.map((c) => `"${c}"`).join(', ');
  const placeholders = cols.map(() => '?').join(', ');
  const insert = db.prepare(`INSERT OR IGNORE INTO "${table}" (${colNames}) VALUES (${placeholders})`);
  const insertMany = db.transaction((rows) => {
    for (const row of rows) insert.run(cols.map((c) => row[c] ?? null));
  });
  insertMany(rows);
  console.log(`  ✔ Seeded "${table}" with ${rows.length} rows`);
}

db.close();
console.log('\n✅  Migration complete — normalized schema active.');
