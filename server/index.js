import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import crypto from 'crypto';
import { db, DATASETS } from './db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const app  = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

// ── Route segment → dataset config ───────────────────────────────────────────
// Built from DATASETS so there is a single source of truth.
const ROUTE_MAP = {
  'endpoints':           'endpoints',
  'transactions':        'transactions',
  'electronic-journals': 'electronic_journals',
  'telemetry':           'telemetry',
  'incidents':           'incidents',
  'cash-inventory':      'cash_inventory',
  'security-events':     'security_events',
  'software-inventory':  'software_inventory',
  'marketing':           'marketing',
  'retail-baskets':      'retail_baskets',
};

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Remove the internal _id field before sending to the client. */
function stripId({ _id, ...rest }) {
  return rest;
}

/**
 * Return all rows from a fact table, joining back location data from endpoints.
 * The API response shape is identical to the old denormalized schema so the
 * client requires zero changes.
 *
 * @param {string} table      - fact table name
 * @param {string} [fkCol]    - FK column name (default: Terminal_ID)
 */
function getRows(table, fkCol = 'Terminal_ID') {
  if (table === 'endpoints') {
    return db.prepare(`SELECT * FROM "endpoints"`).all();
  }
  // LEFT JOIN so rows with no matching endpoint (e.g. virtual gateways) still appear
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

// Which column is the FK to endpoints for each fact table
const FK_COL = {
  retail_baskets: 'Store_ID',
};
function fkColFor(table) { return FK_COL[table] || 'Terminal_ID'; }

/** Resolve dataset table name from URL param; 404 if unknown. */
function resolveDataset(req, res, next) {
  const table = ROUTE_MAP[req.params.dataset];
  if (!table) return res.status(404).json({ ok: false, error: 'Unknown dataset' });
  req.dbTable   = table;
  req.dbFkCol   = fkColFor(table);
  // Look up column definitions for this table
  req.dbDataset = DATASETS.find((d) => d.table === table);
  next();
}

/** Build a row array from a plain object using the dataset's column list. */
function rowValues(dataset, obj) {
  return dataset.columns.map(([name]) => obj[name] ?? null);
}

// ── Branches (static config — JSON file, not a DB table) ─────────────────────
const BRANCHES_PATH = path.join(__dirname, 'data', 'branches.json');
function getBranches() {
  try { return JSON.parse(fs.readFileSync(BRANCHES_PATH, 'utf8')); }
  catch { return []; }
}

// ── API Routes (read) ────────────────────────────────────────────────────────

app.get('/api/branches',            (req, res) => { const data = getBranches(); res.json({ ok: true, count: data.length, data }); });
app.get('/api/endpoints',           (req, res) => { const data = getRows('endpoints');                          res.json({ ok: true, count: data.length, data }); });
app.get('/api/transactions',        (req, res) => { const data = getRows('transactions');                       res.json({ ok: true, count: data.length, data }); });
app.get('/api/electronic-journals', (req, res) => { const data = getRows('electronic_journals');                res.json({ ok: true, count: data.length, data }); });
app.get('/api/telemetry',           (req, res) => { const data = getRows('telemetry');                          res.json({ ok: true, count: data.length, data }); });
app.get('/api/incidents',           (req, res) => { const data = getRows('incidents');                          res.json({ ok: true, count: data.length, data }); });
app.get('/api/cash-inventory',      (req, res) => { const data = getRows('cash_inventory');                     res.json({ ok: true, count: data.length, data }); });
app.get('/api/security-events',     (req, res) => { const data = getRows('security_events');                    res.json({ ok: true, count: data.length, data }); });
app.get('/api/software-inventory',  (req, res) => { const data = getRows('software_inventory');                 res.json({ ok: true, count: data.length, data }); });
app.get('/api/marketing',           (req, res) => { const data = getRows('marketing');                          res.json({ ok: true, count: data.length, data }); });
app.get('/api/retail-baskets',      (req, res) => { const data = getRows('retail_baskets', 'Store_ID');         res.json({ ok: true, count: data.length, data }); });

// ── API Routes (write) ───────────────────────────────────────────────────────

// POST /api/:dataset/rows — append a single row
app.post('/api/:dataset/rows', resolveDataset, (req, res) => {
  try {
    const { dbTable, dbDataset, dbFkCol } = req;
    const colNames     = dbDataset.columns.map(([n]) => `"${n}"`).join(', ');
    const placeholders = dbDataset.columns.map(() => '?').join(', ');
    db.prepare(`INSERT INTO "${dbTable}" (${colNames}) VALUES (${placeholders})`)
      .run(rowValues(dbDataset, req.body));
    const data = getRows(dbTable, dbFkCol);
    res.json({ ok: true, count: data.length, data });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// PUT /api/:dataset/rows/:index — update a row by 0-based index
app.put('/api/:dataset/rows/:index', resolveDataset, (req, res) => {
  try {
    const { dbTable, dbDataset, dbFkCol } = req;
    const idx = parseInt(req.params.index, 10);

    // Fetch the _id of the nth row (ordered by _id = insertion order)
    const target = db.prepare(`SELECT _id FROM "${dbTable}" ORDER BY _id LIMIT 1 OFFSET ?`).get(idx);
    if (!target) return res.status(400).json({ ok: false, error: 'Row index out of range' });

    const setClauses = dbDataset.columns.map(([n]) => `"${n}" = ?`).join(', ');
    db.prepare(`UPDATE "${dbTable}" SET ${setClauses} WHERE _id = ?`)
      .run([...rowValues(dbDataset, req.body), target._id]);

    const data = getRows(dbTable, dbFkCol);
    res.json({ ok: true, count: data.length, data });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// DELETE /api/:dataset/rows/:index — delete a row by 0-based index
app.delete('/api/:dataset/rows/:index', resolveDataset, (req, res) => {
  try {
    const { dbTable, dbFkCol } = req;
    const idx = parseInt(req.params.index, 10);

    const target = db.prepare(`SELECT _id FROM "${dbTable}" ORDER BY _id LIMIT 1 OFFSET ?`).get(idx);
    if (!target) return res.status(400).json({ ok: false, error: 'Row index out of range' });

    db.prepare(`DELETE FROM "${dbTable}" WHERE _id = ?`).run(target._id);

    const data = getRows(dbTable, dbFkCol);
    res.json({ ok: true, count: data.length, data });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// PUT /api/:dataset — replace entire dataset
app.put('/api/:dataset', resolveDataset, (req, res) => {
  try {
    const { dbTable, dbDataset, dbFkCol } = req;
    const rows = req.body;
    if (!Array.isArray(rows)) {
      return res.status(400).json({ ok: false, error: 'Body must be an array of rows' });
    }
    const colNames     = dbDataset.columns.map(([n]) => `"${n}"`).join(', ');
    const placeholders = dbDataset.columns.map(() => '?').join(', ');
    const replaceAll = db.transaction((rows) => {
      db.prepare(`DELETE FROM "${dbTable}"`).run();
      const insert = db.prepare(`INSERT INTO "${dbTable}" (${colNames}) VALUES (${placeholders})`);
      for (const row of rows) insert.run(rowValues(dbDataset, row));
    });
    replaceAll(rows);
    const data = getRows(dbTable, dbFkCol);
    res.json({ ok: true, count: data.length, data });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// ── Emulator API Routes ───────────────────────────────────────────────────────

/** Returns the most recent telemetry row for a given Terminal_ID. */
function getLatestTelemetry(terminalId) {
  return db
    .prepare(`SELECT * FROM "telemetry" WHERE "Terminal_ID" = ? ORDER BY _id DESC LIMIT 1`)
    .get(terminalId);
}

/** Returns all cash_inventory rows for a given Terminal_ID (with location join). */
function getCashInventoryForATM(terminalId) {
  return db
    .prepare(`
      SELECT ci.*, e."Site_Location", e."City", e."Latitude", e."Longitude"
      FROM "cash_inventory" ci
      LEFT JOIN "endpoints" e ON ci."Terminal_ID" = e."Endpoint_ID"
      WHERE ci."Terminal_ID" = ?
    `)
    .all(terminalId)
    .map(stripId);
}

// POST /api/emulator/withdraw
app.post('/api/emulator/withdraw', (req, res) => {
  try {
    const { terminalId, amount, currency } = req.body;
    if (!terminalId || amount == null || !currency) {
      return res.status(400).json({ ok: false, error: 'terminalId, amount and currency are required' });
    }

    const telemetry = getLatestTelemetry(terminalId);
    if (!telemetry || !telemetry.Operational_State?.includes('In Service')) {
      return res.status(400).json({ ok: false, error: 'ATM is not in service' });
    }

    const cassette = db
      .prepare(`SELECT * FROM "cash_inventory" WHERE "Terminal_ID" = ? AND "Currency" = ? ORDER BY _id DESC LIMIT 1`)
      .get(terminalId, currency);
    if (!cassette || cassette.Cash_Value < amount) {
      return res.status(400).json({ ok: false, error: 'Insufficient cash in ATM' });
    }

    const maskedPan = '****' + String(Math.floor(1000 + Math.random() * 9000));
    const txnId     = 'TXN-EMU-' + crypto.randomUUID().slice(0, 8);
    const now       = new Date().toISOString();

    const doWithdraw = db.transaction(() => {
      const newCashValue = cassette.Cash_Value - amount;
      const denom        = cassette.Denomination || 1;
      const newNoteCount = Math.floor(newCashValue / denom);
      // Capacity_Pct: use original max capacity derived from original Note_Count * Denomination
      const maxCapacity  = (cassette.Note_Count || 0) * denom + cassette.Cash_Value;
      const newCapPct    = maxCapacity > 0 ? Math.min(100, (newCashValue / maxCapacity) * 100) : 0;

      db.prepare(`
        UPDATE "cash_inventory"
        SET "Cash_Value" = ?, "Note_Count" = ?, "Capacity_Pct" = ?
        WHERE _id = ?
      `).run(newCashValue, newNoteCount, newCapPct, cassette._id);

      db.prepare(`
        INSERT INTO "transactions"
          ("Transaction_ID","Timestamp_UTC","Terminal_ID","Channel","Module_Source",
           "Transaction_Type","Masked_PAN","STAN","RRN","Amount","Currency",
           "Host_Response_Code","Status","Auth_Latency_ms","Acquirer_Issuer_Route","Fee_Amount")
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
      `).run(
        txnId, now, terminalId, 'ATM', 'Dispenser',
        'Withdrawal', maskedPan, null, null, amount, currency,
        '00', 'Approved', null, null, 0,
      );

      const updatedTxn = db.prepare(`SELECT * FROM "transactions" WHERE "Transaction_ID" = ?`).get(txnId);
      return { updatedTxn };
    });

    const { updatedTxn } = doWithdraw();
    const cashInventory  = getCashInventoryForATM(terminalId);

    res.json({ ok: true, cashInventory, transaction: stripId(updatedTxn) });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// POST /api/emulator/crash
app.post('/api/emulator/crash', (req, res) => {
  try {
    const { terminalId, reason } = req.body;
    if (!terminalId) {
      return res.status(400).json({ ok: false, error: 'terminalId is required' });
    }

    const telemetry = getLatestTelemetry(terminalId);
    if (!telemetry || telemetry.Operational_State?.includes('Out of Service')) {
      return res.status(400).json({ ok: false, error: 'ATM is already out of service' });
    }

    const ticketId = 'TKT-EMU-' + crypto.randomUUID().slice(0, 8);
    const now      = new Date().toISOString();

    const doCrash = db.transaction(() => {
      db.prepare(`UPDATE "telemetry" SET "Operational_State" = ? WHERE _id = ?`)
        .run('Out of Service', telemetry._id);

      db.prepare(`
        INSERT INTO "incidents"
          ("Ticket_ID","Created_UTC","Terminal_ID","Source_Event_ID","Category",
           "Priority","Assigned_Group","Ticket_Status","SLA_Target_Mins",
           "Actual_Resolution_Mins","SLA_Breached","Resolution_Method","Root_Cause")
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)
      `).run(
        ticketId, now, terminalId, telemetry.Event_ID, 'Hardware',
        'P1 - Critical', null, 'Open', null,
        null, null, null, reason || 'Emulator crash',
      );

      const updatedTel = db.prepare(`SELECT * FROM "telemetry" WHERE _id = ?`).get(telemetry._id);
      const newIncident = db.prepare(`SELECT * FROM "incidents" WHERE "Ticket_ID" = ?`).get(ticketId);
      return { updatedTel, newIncident };
    });

    const { updatedTel, newIncident } = doCrash();
    res.json({ ok: true, telemetry: stripId(updatedTel), incident: stripId(newIncident) });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// POST /api/emulator/fix
app.post('/api/emulator/fix', (req, res) => {
  try {
    const { terminalId } = req.body;
    if (!terminalId) {
      return res.status(400).json({ ok: false, error: 'terminalId is required' });
    }

    const telemetry = getLatestTelemetry(terminalId);
    if (!telemetry || telemetry.Operational_State?.includes('In Service')) {
      return res.status(400).json({ ok: false, error: 'ATM is already in service' });
    }

    const now = new Date();

    const doFix = db.transaction(() => {
      db.prepare(`UPDATE "telemetry" SET "Operational_State" = ? WHERE _id = ?`)
        .run('In Service', telemetry._id);

      const openIncident = db
        .prepare(`
          SELECT * FROM "incidents"
          WHERE "Terminal_ID" = ? AND "Ticket_Status" = 'Open' AND "Priority" = 'P1 - Critical'
          ORDER BY _id DESC LIMIT 1
        `)
        .get(terminalId);

      let resolvedIncident = null;
      if (openIncident) {
        const createdAt      = new Date(openIncident.Created_UTC);
        const resolutionMins = Math.round((now - createdAt) / 60000);
        db.prepare(`
          UPDATE "incidents"
          SET "Ticket_Status" = 'Resolved', "Actual_Resolution_Mins" = ?
          WHERE _id = ?
        `).run(resolutionMins, openIncident._id);
        resolvedIncident = db.prepare(`SELECT * FROM "incidents" WHERE _id = ?`).get(openIncident._id);
      }

      const updatedTel = db.prepare(`SELECT * FROM "telemetry" WHERE _id = ?`).get(telemetry._id);
      return { updatedTel, resolvedIncident };
    });

    const { updatedTel, resolvedIncident } = doFix();
    res.json({
      ok: true,
      telemetry: stripId(updatedTel),
      incident:  resolvedIncident ? stripId(resolvedIncident) : null,
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// POST /api/emulator/fill
app.post('/api/emulator/fill', (req, res) => {
  try {
    const { terminalId, currency, addAmount, denomination } = req.body;
    if (!terminalId || !currency || addAmount == null || !denomination) {
      return res.status(400).json({ ok: false, error: 'terminalId, currency, addAmount and denomination are required' });
    }

    const existing = db
      .prepare(`SELECT * FROM "cash_inventory" WHERE "Terminal_ID" = ? AND "Currency" = ? ORDER BY _id DESC LIMIT 1`)
      .get(terminalId, currency);

    const now = new Date().toISOString();

    if (existing) {
      const newCashValue = existing.Cash_Value + addAmount;
      const denom        = denomination || existing.Denomination || 1;
      const newNoteCount = Math.floor(newCashValue / denom);
      // Max capacity: use existing Note_Count * Denomination + existing Cash_Value as the high-water mark
      const maxCapacity  = (existing.Note_Count || 0) * (existing.Denomination || denom) + existing.Cash_Value;
      const baseMax      = Math.max(maxCapacity, newCashValue);
      const newCapPct    = Math.min(100, (newCashValue / baseMax) * 100);

      db.prepare(`
        UPDATE "cash_inventory"
        SET "Cash_Value" = ?, "Note_Count" = ?, "Capacity_Pct" = ?, "Denomination" = ?, "Timestamp_UTC" = ?
        WHERE _id = ?
      `).run(newCashValue, newNoteCount, newCapPct, denom, now, existing._id);
    } else {
      const snapshotId   = 'CASH-EMU-' + crypto.randomUUID().slice(0, 8);
      const newNoteCount = Math.floor(addAmount / denomination);
      db.prepare(`
        INSERT INTO "cash_inventory"
          ("Snapshot_ID","Timestamp_UTC","Terminal_ID","Cassette_ID","Cassette_Type",
           "Currency","Denomination","Note_Count","Cash_Value","Capacity_Pct",
           "Forecasted_Depletion_Date","Recommended_Replenish_Qty","CIT_Order_ID",
           "GS1_Container_SSCC","Reconciliation_Variance")
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
      `).run(
        snapshotId, now, terminalId, null, 'Dispensing',
        currency, denomination, newNoteCount, addAmount, 100,
        null, null, null, null, 0,
      );
    }

    const cashInventory = getCashInventoryForATM(terminalId);
    res.json({ ok: true, cashInventory });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// ── Health check ─────────────────────────────────────────────────────────────
app.get('/api/health', (req, res) => {
  res.json({ ok: true, message: 'JBS ATM API is running (SQLite)', timestamp: new Date().toISOString() });
});

// ── List available datasets ───────────────────────────────────────────────────
app.get('/api/datasets', (req, res) => {
  res.json({
    ok: true,
    datasets: [
      { key: 'endpoints',          route: '/api/endpoints',           label: 'Endpoint Locations' },
      { key: 'transactions',       route: '/api/transactions',        label: 'Transactions & Payments' },
      { key: 'electronicJournals', route: '/api/electronic-journals', label: 'Electronic Journal Logs' },
      { key: 'telemetry',          route: '/api/telemetry',           label: 'Device Telemetry' },
      { key: 'incidents',          route: '/api/incidents',           label: 'Incidents & SLA Tickets' },
      { key: 'cashInventory',      route: '/api/cash-inventory',      label: 'Cash Inventory' },
      { key: 'securityEvents',     route: '/api/security-events',     label: 'Security Events' },
      { key: 'softwareInventory',  route: '/api/software-inventory',  label: 'Software Inventory' },
      { key: 'marketing',          route: '/api/marketing',           label: 'Marketing Engagement' },
      { key: 'retailBaskets',      route: '/api/retail-baskets',      label: 'Retail POS Baskets' },
    ],
  });
});

// ── Serve built React client (production) ────────────────────────────────────
const CLIENT_DIST = path.join(__dirname, '..', 'client', 'dist');
if (fs.existsSync(CLIENT_DIST)) {
  app.use(express.static(CLIENT_DIST));
  app.get('*', (req, res) => {
    res.sendFile(path.join(CLIENT_DIST, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`✅  JBS ATM API server running at http://localhost:${PORT}`);
  console.log(`🗄️  Storage: SQLite (${path.join('server', 'data', 'jbs_atm.db')})`);
  console.log(`📊  API health: http://localhost:${PORT}/api/health`);
  if (fs.existsSync(CLIENT_DIST)) {
    console.log(`🌐  React app served at http://localhost:${PORT}`);
  }
});
