import React, { useState, useRef, useMemo, useEffect } from 'react';
import {
  DataTable,
  TableContainer,
  Table,
  TableHead,
  TableRow,
  TableHeader,
  TableBody,
  TableCell,
  TableToolbar,
  TableToolbarContent,
  TableToolbarSearch,
  Pagination,
  TextInput,
  InlineNotification,
  Tag,
} from '@carbon/react';
import {
  Add,
  TrashCan,
  Edit,
  Upload,
  Download,
  Close,
  Table as TableIcon,
  CloudUpload,
  CheckmarkFilled,
  WarningFilled,
  DataBase,
} from '@carbon/icons-react';
import Papa from 'papaparse';
import { useDataContext } from '../data/DataContext';

// ── Helpers ─────────────────────────────────────────────────────────────────

function parseUploadedCSV(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      let text = e.target.result;
      if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
      Papa.parse(text, {
        header: true,
        skipEmptyLines: true,
        dynamicTyping: true,
        transformHeader: (h) => h.trim(),
        complete: (r) => resolve(r.data),
        error: reject,
      });
    };
    reader.onerror = reject;
    reader.readAsText(file);
  });
}

function exportToCSV(rows, filename) {
  if (!rows.length) return;
  const headers = Object.keys(rows[0]);
  const csv = [
    headers.join(','),
    ...rows.map((r) => headers.map((h) => JSON.stringify(r[h] ?? '')).join(',')),
  ].join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  a.download = filename;
  a.click();
}

const DATASET_LABELS = {
  endpoints:          'Endpoint Locations',
  transactions:       'Transactions & Payments',
  electronicJournals: 'Electronic Journal Logs',
  telemetry:          'Device Telemetry',
  incidents:          'Incidents & SLA Tickets',
  cashInventory:      'Cash Inventory',
  securityEvents:     'Security Events',
  softwareInventory:  'Software Inventory',
  retailBaskets:      'Retail POS Baskets',
};

// ── Shared style constants ───────────────────────────────────────────────────
// ── JBS 5-step teal palette ───────────────────────────────────────────────────
const TEAL       = '#49B3B2';              // --jbs-teal-500
const TEAL_900   = '#008080';              // --jbs-teal-900
const TEAL_DIM   = 'rgba(73,179,178,0.14)';
const TEAL_MID   = 'rgba(73,179,178,0.3)';

// ── Main Component ───────────────────────────────────────────────────────────

export default function DataManager({ open, onClose }) {
  const ctx = useDataContext();
  const [selectedDataset, setSelectedDataset] = useState('transactions');
  const [activeTab, setActiveTab]             = useState(0); // 0 = view/edit, 1 = upload
  const [uploadMode, setUploadMode]           = useState('append');
  const [uploadStatus, setUploadStatus]       = useState(null);
  const [page, setPage]                       = useState(1);
  const [pageSize, setPageSize]               = useState(10);
  const [search, setSearch]                   = useState('');
  const [editingRow, setEditingRow]           = useState(null);
  const [confirmDelete, setConfirmDelete]     = useState(null);
  const [addingRow, setAddingRow]             = useState(false);
  const [newRowData, setNewRowData]           = useState({});
  const fileRef = useRef(null);
  const panelRef = useRef(null);

  const datasetLabel = DATASET_LABELS[selectedDataset] || selectedDataset;
  const rows         = ctx[selectedDataset] || [];

  // Escape key to close
  useEffect(() => {
    if (!open) return;
    const h = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [open, onClose]);

  useEffect(() => {
    if (open && panelRef.current) panelRef.current.focus();
  }, [open]);

  const handleDatasetChange = (key) => {
    setSelectedDataset(key);
    setPage(1);
    setSearch('');
    setEditingRow(null);
    setAddingRow(false);
    setUploadStatus(null);
  };

  const columns = useMemo(() => {
    if (!rows.length) return [];
    return Object.keys(rows[0]).map((k) => ({ key: k, header: k }));
  }, [rows]);

  const filteredRows = useMemo(() => {
    if (!search) return rows;
    const q = search.toLowerCase();
    return rows.filter((r) =>
      Object.values(r).some((v) => String(v ?? '').toLowerCase().includes(q))
    );
  }, [rows, search]);

  const pagedRows = filteredRows.slice((page - 1) * pageSize, page * pageSize);

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = await parseUploadedCSV(file);
      if (!parsed.length) {
        setUploadStatus({ kind: 'warning', title: 'Empty file', msg: 'The uploaded CSV had no data rows.' });
        return;
      }
      if (uploadMode === 'append') {
        await ctx.appendRows(selectedDataset, parsed);
        setUploadStatus({ kind: 'success', title: 'Rows appended', msg: `${parsed.length} rows added to ${datasetLabel}.` });
      } else {
        await ctx.replaceDataset(selectedDataset, parsed);
        setUploadStatus({ kind: 'success', title: 'Dataset replaced', msg: `${datasetLabel} replaced with ${parsed.length} rows.` });
      }
      setPage(1);
    } catch (err) {
      setUploadStatus({ kind: 'error', title: 'Parse error', msg: err.message });
    }
    if (fileRef.current) fileRef.current.value = '';
  };

  const startEdit = (rowIdx) => {
    const globalIndex = rows.indexOf(filteredRows[(page - 1) * pageSize + rowIdx]);
    setEditingRow({ index: globalIndex, data: { ...rows[globalIndex] } });
    setAddingRow(false);
  };

  const saveEdit = async () => {
    if (editingRow === null) return;
    try {
      await ctx.updateRow(selectedDataset, editingRow.index, editingRow.data);
      setEditingRow(null);
      setUploadStatus({ kind: 'success', title: 'Row updated', msg: `Row #${editingRow.index + 1} saved.` });
    } catch (err) {
      setUploadStatus({ kind: 'error', title: 'Save failed', msg: err.message });
    }
  };

  const confirmDeleteRow = (rowIdx) => {
    const globalIndex = rows.indexOf(filteredRows[(page - 1) * pageSize + rowIdx]);
    setConfirmDelete(globalIndex);
  };

  const executeDelete = async () => {
    if (confirmDelete === null) return;
    try {
      await ctx.deleteRow(selectedDataset, confirmDelete);
      setConfirmDelete(null);
      setUploadStatus({ kind: 'info', title: 'Row deleted', msg: `Row #${confirmDelete + 1} removed.` });
      if (pagedRows.length === 1 && page > 1) setPage((p) => p - 1);
    } catch (err) {
      setUploadStatus({ kind: 'error', title: 'Delete failed', msg: err.message });
    }
  };

  const startAddRow = () => {
    const blank = columns.reduce((obj, col) => ({ ...obj, [col.key]: '' }), {});
    setNewRowData(blank);
    setAddingRow(true);
    setEditingRow(null);
  };

  const saveNewRow = async () => {
    try {
      await ctx.addRow(selectedDataset, newRowData);
      setAddingRow(false);
      setNewRowData({});
      setUploadStatus({ kind: 'success', title: 'Row added', msg: 'New row appended to dataset.' });
      setPage(Math.ceil((rows.length + 1) / pageSize));
    } catch (err) {
      setUploadStatus({ kind: 'error', title: 'Add failed', msg: err.message });
    }
  };

  if (!open) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-40"
        style={{ background: 'rgba(0,0,0,0.6)' }}
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Panel */}
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Data Manager"
        tabIndex={-1}
        className="fixed z-50 flex flex-col"
        style={{
          top: '5vh',
          left: '50%',
          transform: 'translateX(-50%)',
          width: 'min(1100px, 94vw)',
          maxHeight: '90vh',
          background: '#161616',
          border: '1px solid #393939',
          borderTop: `3px solid ${TEAL}`,
          borderRadius: '2px',
          boxShadow: '0 24px 64px rgba(0,0,0,0.7)',
          outline: 'none',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {/* ── Title bar ── */}
        <div
          className="flex items-center justify-between shrink-0 px-6 py-4"
          style={{ borderBottom: '1px solid rgba(73,179,178,0.14)' }}
        >
          <div className="flex items-center gap-3">
            <div
              className="flex items-center justify-center rounded"
              style={{ width: 34, height: 34, background: TEAL_DIM, border: `1px solid ${TEAL_MID}` }}
            >
              <DataBase size={18} style={{ color: TEAL }} />
            </div>
            <div>
              <p className="text-xs uppercase tracking-widest" style={{ color: '#6f6f6f', letterSpacing: '0.1em' }}>
                Administration
              </p>
              <h2 className="text-base font-semibold" style={{ color: '#f4f4f4', lineHeight: 1.2 }}>
                Data Manager
              </h2>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            style={{
              background: 'none', border: 'none', cursor: 'pointer',
              color: '#6f6f6f', width: 32, height: 32,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              borderRadius: 2, transition: 'color 0.15s, background 0.15s',
            }}
            onMouseEnter={e => { e.currentTarget.style.color = '#f4f4f4'; e.currentTarget.style.background = '#262626'; }}
            onMouseLeave={e => { e.currentTarget.style.color = '#6f6f6f'; e.currentTarget.style.background = 'none'; }}
          >
            <Close size={20} />
          </button>
        </div>

        {/* ── Dataset selector ── */}
        <div
          className="shrink-0 px-6 py-4 flex items-end gap-4 flex-wrap"
          style={{ borderBottom: '1px solid rgba(73,179,178,0.14)', background: '#121e1e' }}
        >
          <div style={{ flex: '1 1 320px', minWidth: 240 }}>
            <label className="block text-xs font-medium mb-1.5" style={{ color: '#8d8d8d', letterSpacing: '0.04em' }}>
              DATASET
            </label>
            <div style={{ position: 'relative' }}>
              <select
                value={selectedDataset}
                onChange={(e) => handleDatasetChange(e.target.value)}
                style={{
                  width: '100%',
                  appearance: 'none',
                  background: '#262626',
                  border: `1px solid #393939`,
                  borderBottom: `2px solid ${TEAL}`,
                  color: '#f4f4f4',
                  fontSize: '0.875rem',
                  padding: '0.5rem 2.5rem 0.5rem 0.75rem',
                  borderRadius: 2,
                  outline: 'none',
                  cursor: 'pointer',
                }}
              >
                {Object.keys(DATASET_LABELS).map((key) => (
                  <option key={key} value={key} style={{ background: '#262626' }}>
                    {DATASET_LABELS[key]} ({(ctx[key] || []).length} rows)
                  </option>
                ))}
              </select>
              <span style={{ position: 'absolute', right: '0.75rem', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none', color: '#8d8d8d' }}>▾</span>
            </div>
          </div>

          {/* Quick stats */}
          <div className="flex items-center gap-4 pb-0.5">
            <div className="text-center">
              <p className="text-lg font-bold" style={{ color: TEAL, lineHeight: 1 }}>{rows.length}</p>
              <p className="text-xs" style={{ color: '#525252' }}>Total rows</p>
            </div>
            <div style={{ width: 1, height: 32, background: '#393939' }} />
            <div className="text-center">
              <p className="text-lg font-bold" style={{ color: '#f4f4f4', lineHeight: 1 }}>{columns.length}</p>
              <p className="text-xs" style={{ color: '#525252' }}>Columns</p>
            </div>
          </div>
        </div>

        {/* ── Custom tab bar ── */}
        <div className="flex shrink-0" style={{ borderBottom: '1px solid rgba(73,179,178,0.14)' }}>
          {[
            { label: 'View & Edit', icon: <TableIcon size={16} /> },
            { label: 'Upload CSV',  icon: <CloudUpload size={16} /> },
          ].map((tab, i) => (
            <button
              key={i}
              onClick={() => setActiveTab(i)}
              style={{
                padding: '0.75rem 1.5rem',
                background: 'none',
                border: 'none',
                borderBottom: activeTab === i ? `2px solid ${TEAL}` : '2px solid transparent',
                color: activeTab === i ? TEAL : '#8d8d8d',
                fontSize: '0.875rem',
                fontWeight: activeTab === i ? 600 : 400,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                transition: 'color 0.15s, border-color 0.15s',
                marginBottom: -1,
              }}
              onMouseEnter={e => { if (activeTab !== i) e.currentTarget.style.color = '#c6c6c6'; }}
              onMouseLeave={e => { if (activeTab !== i) e.currentTarget.style.color = '#8d8d8d'; }}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </div>

        {/* ── Scrollable body ── */}
        <div className="flex-1 overflow-y-auto px-6 py-5" style={{ scrollbarWidth: 'none' }}>

          {/* ════ TAB 0: View & Edit ════ */}
          {activeTab === 0 && (
            <>
              {uploadStatus && (
                <div
                  className="flex items-start gap-3 p-3 rounded mb-4"
                  style={{
                    background: uploadStatus.kind === 'success' ? 'rgba(36,161,72,0.1)'
                              : uploadStatus.kind === 'error'   ? 'rgba(218,30,40,0.1)'
                              : uploadStatus.kind === 'warning' ? 'rgba(241,194,27,0.1)'
                              : 'rgba(73,179,178,0.1)',
                    border: `1px solid ${
                      uploadStatus.kind === 'success' ? 'rgba(36,161,72,0.3)'
                    : uploadStatus.kind === 'error'   ? 'rgba(218,30,40,0.3)'
                    : uploadStatus.kind === 'warning' ? 'rgba(241,194,27,0.3)'
                    : TEAL_MID}`,
                  }}
                >
                  {uploadStatus.kind === 'success' && <CheckmarkFilled size={16} style={{ color: '#24a148', flexShrink: 0, marginTop: 2 }} />}
                  {uploadStatus.kind === 'error'   && <WarningFilled   size={16} style={{ color: '#da1e28', flexShrink: 0, marginTop: 2 }} />}
                  {uploadStatus.kind === 'warning' && <WarningFilled   size={16} style={{ color: '#f1c21b', flexShrink: 0, marginTop: 2 }} />}
                  {uploadStatus.kind === 'info'    && <CheckmarkFilled size={16} style={{ color: TEAL,      flexShrink: 0, marginTop: 2 }} />}
                  <div>
                    <p className="text-xs font-semibold" style={{ color: '#f4f4f4' }}>{uploadStatus.title}</p>
                    <p className="text-xs mt-0.5" style={{ color: '#8d8d8d' }}>{uploadStatus.msg}</p>
                  </div>
                  <button
                    onClick={() => setUploadStatus(null)}
                    style={{ marginLeft: 'auto', background: 'none', border: 'none', cursor: 'pointer', color: '#6f6f6f', padding: 0 }}
                  >
                    <Close size={14} />
                  </button>
                </div>
              )}

              {/* Action bar */}
              <div className="flex items-center gap-3 mb-4 flex-wrap">
                <button
                  onClick={startAddRow}
                  disabled={addingRow || editingRow !== null}
                  style={{
                    display: 'flex', alignItems: 'center', gap: '0.4rem',
                    padding: '0.45rem 1rem',
                    background: addingRow || editingRow !== null ? '#393939' : TEAL,
                    color: addingRow || editingRow !== null ? '#525252' : '#fff',
                    border: 'none', borderRadius: 2, fontSize: '0.8125rem',
                    fontWeight: 600, cursor: addingRow || editingRow !== null ? 'not-allowed' : 'pointer',
                    transition: 'opacity 0.15s',
                  }}
                >
                  <Add size={16} /> Add Row
                </button>
                <button
                  onClick={() => exportToCSV(rows, `${selectedDataset}_export.csv`)}
                  style={{
                    display: 'flex', alignItems: 'center', gap: '0.4rem',
                    padding: '0.45rem 1rem',
                    background: 'none',
                    color: TEAL,
                    border: `1px solid ${TEAL_MID}`,
                    borderRadius: 2, fontSize: '0.8125rem',
                    fontWeight: 500, cursor: 'pointer',
                    transition: 'background 0.15s',
                  }}
                  onMouseEnter={e => e.currentTarget.style.background = TEAL_DIM}
                  onMouseLeave={e => e.currentTarget.style.background = 'none'}
                >
                  <Download size={16} /> Export CSV
                </button>
                <span
                  className="text-xs px-3 py-1 rounded-full ml-auto"
                  style={{ background: '#262626', color: '#8d8d8d', border: '1px solid #393939' }}
                >
                  {filteredRows.length} of {rows.length} rows{search && ` · "${search}"`}
                </span>
              </div>

              {/* Add-row form */}
              {addingRow && (
                <div
                  className="rounded mb-4 p-4"
                  style={{ background: '#121e1e', border: `1px solid ${TEAL_MID}`, borderLeft: `3px solid ${TEAL}` }}
                >
                  <p className="text-xs font-semibold mb-3" style={{ color: TEAL }}>
                    NEW ROW — fill fields then click Save
                  </p>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))', gap: '0.75rem' }}>
                    {columns.map((col) => (
                      <div key={col.key}>
                        <label className="block text-xs mb-1" style={{ color: '#8d8d8d' }}>{col.key}</label>
                        <input
                          value={newRowData[col.key] ?? ''}
                          onChange={(e) => setNewRowData((p) => ({ ...p, [col.key]: e.target.value }))}
                          style={{
                            width: '100%', boxSizing: 'border-box',
                            background: '#262626', border: '1px solid #393939',
                            color: '#f4f4f4', fontSize: '0.8125rem',
                            padding: '0.4rem 0.6rem', borderRadius: 2, outline: 'none',
                          }}
                          onFocus={e => e.target.style.borderColor = TEAL}
                          onBlur={e => e.target.style.borderColor = '#393939'}
                        />
                      </div>
                    ))}
                  </div>
                  <div className="flex gap-2 mt-4">
                    <button
                      onClick={saveNewRow}
                      style={{ padding: '0.4rem 1rem', background: TEAL, color: '#fff', border: 'none', borderRadius: 2, fontSize: '0.8125rem', fontWeight: 600, cursor: 'pointer' }}
                    >
                      Save New Row
                    </button>
                    <button
                      onClick={() => setAddingRow(false)}
                      style={{ padding: '0.4rem 1rem', background: 'none', color: '#8d8d8d', border: '1px solid #393939', borderRadius: 2, fontSize: '0.8125rem', cursor: 'pointer' }}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {/* Edit-row form */}
              {editingRow !== null && (
                <div
                  className="rounded mb-4 p-4"
                  style={{ background: '#121e1e', border: '1px solid rgba(241,194,27,0.3)', borderLeft: '3px solid #f1c21b' }}
                >
                  <p className="text-xs font-semibold mb-3" style={{ color: '#f1c21b' }}>
                    EDITING ROW #{editingRow.index + 1}
                  </p>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))', gap: '0.75rem' }}>
                    {columns.map((col) => (
                      <div key={col.key}>
                        <label className="block text-xs mb-1" style={{ color: '#8d8d8d' }}>{col.key}</label>
                        <input
                          value={editingRow.data[col.key] ?? ''}
                          onChange={(e) => setEditingRow((p) => ({ ...p, data: { ...p.data, [col.key]: e.target.value } }))}
                          style={{
                            width: '100%', boxSizing: 'border-box',
                            background: '#262626', border: '1px solid #393939',
                            color: '#f4f4f4', fontSize: '0.8125rem',
                            padding: '0.4rem 0.6rem', borderRadius: 2, outline: 'none',
                          }}
                          onFocus={e => e.target.style.borderColor = '#f1c21b'}
                          onBlur={e => e.target.style.borderColor = '#393939'}
                        />
                      </div>
                    ))}
                  </div>
                  <div className="flex gap-2 mt-4">
                    <button
                      onClick={saveEdit}
                      style={{ padding: '0.4rem 1rem', background: '#f1c21b', color: '#000', border: 'none', borderRadius: 2, fontSize: '0.8125rem', fontWeight: 600, cursor: 'pointer' }}
                    >
                      Save Changes
                    </button>
                    <button
                      onClick={() => setEditingRow(null)}
                      style={{ padding: '0.4rem 1rem', background: 'none', color: '#8d8d8d', border: '1px solid #393939', borderRadius: 2, fontSize: '0.8125rem', cursor: 'pointer' }}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {/* Data table */}
              {columns.length > 0 ? (
                <div style={{ border: '1px solid rgba(73,179,178,0.14)', borderRadius: 2, overflow: 'hidden' }}>
                  <DataTable
                    rows={pagedRows.map((r, i) => ({ ...r, id: String((page - 1) * pageSize + i) }))}
                    headers={[...columns.slice(0, 6), { key: '_actions', header: 'Actions' }]}
                    size="sm"
                  >
                    {({ rows: tableRows, headers, getTableProps, getHeaderProps, getRowProps, getToolbarProps, getTableContainerProps }) => (
                      <TableContainer {...getTableContainerProps()}>
                        <TableToolbar {...getToolbarProps()}>
                          <TableToolbarContent>
                            <TableToolbarSearch
                              value={search}
                              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                              placeholder="Search all fields…"
                            />
                          </TableToolbarContent>
                        </TableToolbar>
                        <Table {...getTableProps()} style={{ fontSize: '0.75rem' }}>
                          <TableHead>
                            <TableRow>
                              {headers.map((h) => (
                                <TableHeader {...getHeaderProps({ header: h })} key={h.key}>
                                  {h.header}
                                </TableHeader>
                              ))}
                            </TableRow>
                          </TableHead>
                          <TableBody>
                            {tableRows.map((row, rowIdx) => (
                              <TableRow {...getRowProps({ row })} key={row.id}>
                                {row.cells.map((cell) =>
                                  cell.info.header === 'Actions' ? (
                                    <TableCell key={cell.id}>
                                      <div style={{ display: 'flex', gap: '0.25rem' }}>
                                        <button
                                          onClick={() => startEdit(rowIdx)}
                                          title="Edit row"
                                          style={{ background: 'none', border: 'none', cursor: 'pointer', color: TEAL, padding: '0.25rem', borderRadius: 2 }}
                                          onMouseEnter={e => e.currentTarget.style.background = TEAL_DIM}
                                          onMouseLeave={e => e.currentTarget.style.background = 'none'}
                                        >
                                          <Edit size={14} />
                                        </button>
                                        <button
                                          onClick={() => confirmDeleteRow(rowIdx)}
                                          title="Delete row"
                                          style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#da1e28', padding: '0.25rem', borderRadius: 2 }}
                                          onMouseEnter={e => e.currentTarget.style.background = 'rgba(218,30,40,0.1)'}
                                          onMouseLeave={e => e.currentTarget.style.background = 'none'}
                                        >
                                          <TrashCan size={14} />
                                        </button>
                                      </div>
                                    </TableCell>
                                  ) : (
                                    <TableCell key={cell.id}>
                                      <span
                                        title={String(cell.value ?? '')}
                                        style={{ display: 'inline-block', maxWidth: '160px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', verticalAlign: 'middle' }}
                                      >
                                        {cell.value ?? '—'}
                                      </span>
                                    </TableCell>
                                  )
                                )}
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </TableContainer>
                    )}
                  </DataTable>
                  <Pagination
                    totalItems={filteredRows.length}
                    pageSize={pageSize}
                    page={page}
                    pageSizes={[10, 25, 50]}
                    onChange={({ page: p, pageSize: ps }) => { setPage(p); setPageSize(ps); }}
                  />
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-16 gap-3">
                  <DataBase size={32} style={{ color: '#525252' }} />
                  <p style={{ color: '#525252', fontSize: '0.875rem' }}>No data loaded for this dataset.</p>
                </div>
              )}
            </>
          )}

          {/* ════ TAB 1: Upload CSV ════ */}
          {activeTab === 1 && (
            <div style={{ maxWidth: 600 }}>
              <p style={{ fontSize: '0.875rem', color: '#a8a8a8', marginBottom: '1.5rem', lineHeight: 1.6 }}>
                Upload a <strong style={{ color: '#f4f4f4' }}>.csv</strong> file to add or replace data in{' '}
                <strong style={{ color: TEAL }}>{datasetLabel}</strong>.
              </p>

              {/* Mode toggle */}
              <div className="mb-5">
                <p className="text-xs font-medium mb-2" style={{ color: '#8d8d8d', letterSpacing: '0.04em' }}>UPLOAD MODE</p>
                <div className="flex gap-2">
                  {[
                    { id: 'append',  label: 'Append rows',           desc: 'Add new rows to existing data' },
                    { id: 'replace', label: 'Replace entire dataset', desc: 'Remove all current rows first' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      onClick={() => setUploadMode(opt.id)}
                      style={{
                        flex: 1,
                        padding: '0.75rem 1rem',
                        textAlign: 'left',
                        background: uploadMode === opt.id ? TEAL_DIM : '#121e1e',
                        border: `1px solid ${uploadMode === opt.id ? TEAL : '#393939'}`,
                        borderRadius: 2, cursor: 'pointer',
                        transition: 'background 0.15s, border-color 0.15s',
                      }}
                    >
                      <p style={{ fontSize: '0.8125rem', fontWeight: 600, color: uploadMode === opt.id ? TEAL : '#c6c6c6', marginBottom: 2 }}>
                        {opt.label}
                      </p>
                      <p style={{ fontSize: '0.75rem', color: '#6f6f6f' }}>{opt.desc}</p>
                    </button>
                  ))}
                </div>
                {uploadMode === 'replace' && (
                  <div
                    className="flex items-start gap-2 mt-3 p-3 rounded"
                    style={{ background: 'rgba(241,194,27,0.08)', border: '1px solid rgba(241,194,27,0.25)' }}
                  >
                    <WarningFilled size={14} style={{ color: '#f1c21b', flexShrink: 0, marginTop: 1 }} />
                    <p style={{ fontSize: '0.75rem', color: '#f1c21b', lineHeight: 1.5 }}>
                      Replace mode will remove all current rows and substitute them with the uploaded file.
                    </p>
                  </div>
                )}
              </div>

              {/* Drop zone */}
              <div
                onClick={() => fileRef.current?.click()}
                style={{
                  border: `2px dashed ${TEAL_MID}`,
                  borderRadius: 2,
                  padding: '2.5rem 2rem',
                  textAlign: 'center',
                  cursor: 'pointer',
                  background: '#121e1e',
                  transition: 'border-color 0.15s, background 0.15s',
                }}
                onMouseEnter={e => { e.currentTarget.style.borderColor = TEAL; e.currentTarget.style.background = TEAL_DIM; }}
                onMouseLeave={e => { e.currentTarget.style.borderColor = TEAL_MID; e.currentTarget.style.background = '#121e1e'; }}
              >
                <CloudUpload size={36} style={{ color: TEAL, marginBottom: '0.75rem' }} />
                <p style={{ fontSize: '0.875rem', color: '#c6c6c6', marginBottom: '0.4rem', fontWeight: 500 }}>
                  Click to select a CSV file
                </p>
                <p style={{ fontSize: '0.75rem', color: '#525252' }}>Supported: .csv — UTF-8 or UTF-8 BOM</p>
                <input ref={fileRef} type="file" accept=".csv,text/csv" style={{ display: 'none' }} onChange={handleFileUpload} />
              </div>

              {uploadStatus && (
                <div
                  className="flex items-start gap-3 p-3 rounded mt-4"
                  style={{
                    background: uploadStatus.kind === 'success' ? 'rgba(36,161,72,0.1)' : uploadStatus.kind === 'error' ? 'rgba(218,30,40,0.1)' : 'rgba(73,179,178,0.1)',
                    border: `1px solid ${uploadStatus.kind === 'success' ? 'rgba(36,161,72,0.3)' : uploadStatus.kind === 'error' ? 'rgba(218,30,40,0.3)' : TEAL_MID}`,
                  }}
                >
                  {uploadStatus.kind === 'success' && <CheckmarkFilled size={16} style={{ color: '#24a148', flexShrink: 0, marginTop: 2 }} />}
                  {uploadStatus.kind === 'error'   && <WarningFilled   size={16} style={{ color: '#da1e28', flexShrink: 0, marginTop: 2 }} />}
                  <div>
                    <p className="text-xs font-semibold" style={{ color: '#f4f4f4' }}>{uploadStatus.title}</p>
                    <p className="text-xs mt-0.5" style={{ color: '#8d8d8d' }}>{uploadStatus.msg}</p>
                  </div>
                  <button onClick={() => setUploadStatus(null)} style={{ marginLeft: 'auto', background: 'none', border: 'none', cursor: 'pointer', color: '#6f6f6f', padding: 0 }}>
                    <Close size={14} />
                  </button>
                </div>
              )}

              {/* Expected columns */}
              {columns.length > 0 && (
                <div className="mt-5">
                  <p className="text-xs font-medium mb-2" style={{ color: '#6f6f6f' }}>
                    EXPECTED COLUMNS ({columns.length})
                  </p>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem' }}>
                    {columns.map((c) => (
                      <span
                        key={c.key}
                        style={{
                          fontSize: '0.6875rem', padding: '0.2rem 0.6rem',
                          background: TEAL_DIM, color: TEAL,
                          border: `1px solid ${TEAL_MID}`, borderRadius: 20,
                          fontFamily: 'monospace',
                        }}
                      >
                        {c.key}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

        </div>

        {/* ── Footer ── */}
        <div
          className="shrink-0 flex items-center justify-between px-6 py-3"
          style={{ borderTop: '1px solid rgba(73,179,178,0.14)', background: '#121e1e' }}
        >
          <span className="text-xs" style={{ color: '#525252' }}>
            {datasetLabel} · {rows.length} rows · {columns.length} columns
          </span>
          <button
            onClick={onClose}
            style={{
              padding: '0.4rem 1.25rem',
              background: 'none',
              color: '#8d8d8d',
              border: '1px solid #393939',
              borderRadius: 2,
              fontSize: '0.8125rem',
              cursor: 'pointer',
              transition: 'color 0.15s, border-color 0.15s',
            }}
            onMouseEnter={e => { e.currentTarget.style.color = '#f4f4f4'; e.currentTarget.style.borderColor = '#525252'; }}
            onMouseLeave={e => { e.currentTarget.style.color = '#8d8d8d'; e.currentTarget.style.borderColor = '#393939'; }}
          >
            Close
          </button>
        </div>
      </div>

      {/* ── Delete confirm dialog ── */}
      {confirmDelete !== null && (
        <>
          <div className="fixed inset-0 z-[60]" style={{ background: 'rgba(0,0,0,0.6)' }} onClick={() => setConfirmDelete(null)} />
          <div
            className="fixed z-[70] rounded"
            style={{
              top: '50%', left: '50%', transform: 'translate(-50%,-50%)',
              width: 360, background: '#1c1c1c',
              border: '1px solid #393939', borderTop: '3px solid #da1e28',
              padding: '1.5rem',
            }}
          >
            <h3 className="text-sm font-semibold mb-2" style={{ color: '#f4f4f4' }}>Delete row?</h3>
            <p className="text-xs mb-5" style={{ color: '#8d8d8d', lineHeight: 1.6 }}>
              Permanently remove row <strong style={{ color: '#f4f4f4' }}>#{confirmDelete + 1}</strong> from{' '}
              <strong style={{ color: '#f4f4f4' }}>{datasetLabel}</strong>? This cannot be undone.
            </p>
            <div className="flex gap-2 justify-end">
              <button
                onClick={() => setConfirmDelete(null)}
                style={{ padding: '0.4rem 1rem', background: 'none', color: '#8d8d8d', border: '1px solid #393939', borderRadius: 2, fontSize: '0.8125rem', cursor: 'pointer' }}
              >
                Cancel
              </button>
              <button
                onClick={executeDelete}
                style={{ padding: '0.4rem 1rem', background: '#da1e28', color: '#fff', border: 'none', borderRadius: 2, fontSize: '0.8125rem', fontWeight: 600, cursor: 'pointer' }}
              >
                Delete Row
              </button>
            </div>
          </div>
        </>
      )}
    </>
  );
}
