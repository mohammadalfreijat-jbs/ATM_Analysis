/**
 * Given current and previous numeric values, returns trend direction and % delta.
 *
 * For metrics where higher = better (default): up is good (green), down is bad (red).
 * For metrics where lower = better (e.g. incidents, cash at risk): pass `lowerIsBetter: true`.
 *
 * Returns:
 *   { direction: 'up' | 'down' | 'neutral', delta: string, positive: boolean }
 */
export function useTrend(current, previous, { lowerIsBetter = false } = {}) {
  const cur = parseFloat(String(current).replace(/[^0-9.-]/g, '')) || 0;
  const prev = parseFloat(String(previous).replace(/[^0-9.-]/g, '')) || 0;

  if (prev === 0 || cur === prev) {
    return { direction: 'neutral', delta: '—', positive: true };
  }

  const pct = ((cur - prev) / Math.abs(prev)) * 100;
  const direction = pct > 0 ? 'up' : 'down';
  const absStr = `${Math.abs(pct).toFixed(1)}%`;
  const delta = pct > 0 ? `+${absStr}` : `-${absStr}`;

  // positive = visually good (green arrow)
  const positive = lowerIsBetter ? direction === 'down' : direction === 'up';

  return { direction, delta, positive };
}

/**
 * Splits rows into two equal time windows (last half vs prior half) using a date field,
 * then applies a value extractor to each window and returns { current, previous }.
 *
 * Falls back gracefully if rows have no parseable dates.
 *
 * @param {Array}    rows           - dataset rows
 * @param {Function} valueExtractor - fn(rows) → number
 * @param {string}   dateField      - e.g. 'Timestamp_UTC'
 */
export function computeTrendWindows(rows, valueExtractor, dateField) {
  if (!rows || rows.length < 2) {
    return { current: valueExtractor(rows || []), previous: null };
  }

  const dated = rows
    .map((r) => ({ r, t: new Date(r[dateField]).getTime() }))
    .filter(({ t }) => !isNaN(t))
    .sort((a, b) => a.t - b.t);

  if (dated.length < 2) {
    return { current: valueExtractor(rows), previous: null };
  }

  const mid = Math.floor(dated.length / 2);
  const priorRows = dated.slice(0, mid).map(({ r }) => r);
  const recentRows = dated.slice(mid).map(({ r }) => r);

  return {
    current:  valueExtractor(recentRows),
    previous: valueExtractor(priorRows),
  };
}
