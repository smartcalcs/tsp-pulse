#!/usr/bin/env node
/**
 * Zero-dependency daily TSP fund price fetcher & parser (Node 20+).
 * Downloads https://www.tsp.gov/data/fund-price-history.csv, computes
 * 1-Day Change %, YTD %, ~1-Year %, and ~10-Year CAGR % for C, S, I, F, G,
 * and L Funds, and writes public/tsp-daily.json.
 */

import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const TSP_CSV_URL = 'https://www.tsp.gov/data/fund-price-history.csv';

const CORE_FUND_META = {
  C: { header: 'C Fund', name: 'C Fund', subtitle: 'S&P 500' },
  S: { header: 'S Fund', name: 'S Fund', subtitle: 'Small/Mid Cap' },
  I: { header: 'I Fund', name: 'I Fund', subtitle: 'International' },
  F: { header: 'F Fund', name: 'F Fund', subtitle: 'Fixed Income' },
  G: { header: 'G Fund', name: 'G Fund', subtitle: 'Gov Securities' },
};

function round(val, decimals = 2) {
  if (val === null || val === undefined || !Number.isFinite(val)) return null;
  const factor = 10 ** decimals;
  return Math.round(val * factor) / factor;
}

function splitCsvLine(line) {
  const fields = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      fields.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  fields.push(current.trim());
  return fields;
}

/**
 * Parses YYYY-MM-DD, MM/DD/YYYY, or natural date strings into UTC Date & ISO YYYY-MM-DD.
 */
function parseDateCell(raw) {
  if (!raw) return null;
  const trimmed = raw.trim();

  // YYYY-MM-DD
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(trimmed);
  if (m) {
    const y = Number(m[1]);
    const mo = Number(m[2]);
    const d = Number(m[3]);
    const ms = Date.UTC(y, mo - 1, d);
    return {
      iso: `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
      year: y,
      ms,
    };
  }

  // MM/DD/YYYY
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(trimmed);
  if (m) {
    const mo = Number(m[1]);
    const d = Number(m[2]);
    const y = Number(m[3]);
    const ms = Date.UTC(y, mo - 1, d);
    return {
      iso: `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
      year: y,
      ms,
    };
  }

  // Fallback (e.g., "Dec 23, 2026")
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  const y = parsed.getUTCFullYear();
  const mo = parsed.getUTCMonth() + 1;
  const d = parsed.getUTCDate();
  return {
    iso: `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
    year: y,
    ms: Date.UTC(y, mo - 1, d),
  };
}

function parsePrice(raw) {
  if (!raw) return null;
  const cleaned = raw.replace(/[$,\s]/g, '');
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/**
 * Finds the row with a valid price for `columnName` closest to `targetMs`
 * within `maxDeltaDays` days.
 */
function findClosestRowWithPrice(rows, columnName, targetMs, maxDeltaDays = 20) {
  const maxDeltaMs = maxDeltaDays * 86_400_000;
  let bestRow = null;
  let bestDelta = Infinity;

  for (const row of rows) {
    const val = row.prices[columnName];
    if (val === null || val === undefined) continue;
    const delta = Math.abs(row.date.ms - targetMs);
    if (delta < bestDelta && delta <= maxDeltaMs) {
      bestDelta = delta;
      bestRow = row;
    }
  }
  return bestRow;
}

/**
 * Finds the last trading day of the prior calendar year with a valid price.
 */
function findPriorYearEndRow(rows, columnName, latestYear) {
  const priorYear = latestYear - 1;
  for (let i = rows.length - 1; i >= 0; i--) {
    const row = rows[i];
    if (row.date.year === priorYear && row.prices[columnName] != null) {
      return row;
    }
    if (row.date.year < priorYear) break;
  }
  return null;
}

/**
 * Finds the most recent row strictly before `latestIndex` with a valid price.
 */
function findPreviousTradingRow(rows, columnName, latestIndex) {
  for (let i = latestIndex - 1; i >= 0; i--) {
    if (rows[i].prices[columnName] != null) {
      return rows[i];
    }
  }
  return null;
}

function computeFundMetrics(rows, columnName, latestIndex) {
  const latestRow = rows[latestIndex];
  const latestPrice = latestRow.prices[columnName];
  if (latestPrice == null) return null;

  const prevRow = findPreviousTradingRow(rows, columnName, latestIndex);
  const ytdBaseRow = findPriorYearEndRow(rows, columnName, latestRow.date.year);

  const latestDateObj = new Date(latestRow.date.ms);
  const oneYearTargetMs = Date.UTC(
    latestDateObj.getUTCFullYear() - 1,
    latestDateObj.getUTCMonth(),
    latestDateObj.getUTCDate()
  );
  const tenYearTargetMs = Date.UTC(
    latestDateObj.getUTCFullYear() - 10,
    latestDateObj.getUTCMonth(),
    latestDateObj.getUTCDate()
  );

  const oneYearRow = findClosestRowWithPrice(rows, columnName, oneYearTargetMs, 15);
  const tenYearRow = findClosestRowWithPrice(rows, columnName, tenYearTargetMs, 20);

  const dayChangePct =
    prevRow && prevRow.prices[columnName]
      ? ((latestPrice - prevRow.prices[columnName]) / prevRow.prices[columnName]) * 100
      : null;

  const ytdPct =
    ytdBaseRow && ytdBaseRow.prices[columnName]
      ? ((latestPrice - ytdBaseRow.prices[columnName]) / ytdBaseRow.prices[columnName]) * 100
      : null;

  const oneYearPct =
    oneYearRow && oneYearRow.prices[columnName]
      ? ((latestPrice - oneYearRow.prices[columnName]) / oneYearRow.prices[columnName]) * 100
      : null;

  let tenYearCagrPct = null;
  if (tenYearRow && tenYearRow.prices[columnName]) {
    const exactYears = (latestRow.date.ms - tenYearRow.date.ms) / (365.2425 * 86_400_000);
    if (exactYears > 0) {
      tenYearCagrPct = (Math.pow(latestPrice / tenYearRow.prices[columnName], 1 / exactYears) - 1) * 100;
    }
  }

  return {
    price: round(latestPrice, 4),
    dayChangePct: round(dayChangePct, 2),
    ytdPct: round(ytdPct, 2),
    oneYearPct: round(oneYearPct, 2),
    tenYearCagrPct: round(tenYearCagrPct, 2),
  };
}

/**
 * Parses TSP fund-price-history.csv into the public/tsp-daily.json payload.
 */
export function parseTspCsv(csvText, generatedAt = new Date().toISOString()) {
  const lines = csvText
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    throw new Error('TSP CSV contains insufficient rows');
  }

  const headers = splitCsvLine(lines[0]);
  const dateColIdx = headers.findIndex((h) => /^date$/i.test(h));
  if (dateColIdx === -1) {
    throw new Error('TSP CSV is missing a Date column');
  }

  const fundColumns = headers
    .map((header, index) => ({ header, index }))
    .filter(({ index }) => index !== dateColIdx);

  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    const cells = splitCsvLine(lines[i]);
    const parsedDate = parseDateCell(cells[dateColIdx]);
    if (!parsedDate) continue;

    const prices = {};
    for (const col of fundColumns) {
      prices[col.header] = parsePrice(cells[col.index]);
    }
    rows.push({ date: parsedDate, prices });
  }

  if (rows.length === 0) {
    throw new Error('No valid data rows parsed from TSP CSV');
  }

  // Sort chronologically ascending so index length - 1 is always the latest trading day
  rows.sort((a, b) => a.date.ms - b.date.ms);
  const latestIndex = rows.length - 1;
  const asOf = rows[latestIndex].date.iso;

  const funds = {};
  for (const [code, meta] of Object.entries(CORE_FUND_META)) {
    const matchedCol = fundColumns.find(
      (c) => c.header.toLowerCase() === meta.header.toLowerCase()
    );
    if (!matchedCol) continue;
    const metrics = computeFundMetrics(rows, matchedCol.header, latestIndex);
    if (metrics) {
      funds[code] = {
        code,
        name: meta.name,
        subtitle: meta.subtitle,
        ...metrics,
      };
    }
  }

  const lFunds = {};
  for (const col of fundColumns) {
    if (!/^L\s+/i.test(col.header)) continue;
    const metrics = computeFundMetrics(rows, col.header, latestIndex);
    if (metrics) {
      lFunds[col.header] = {
        name: col.header,
        ...metrics,
      };
    }
  }

  return {
    asOf,
    generatedAt,
    source: TSP_CSV_URL,
    funds,
    lFunds,
  };
}

async function main() {
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const outPath = path.resolve(__dirname, '..', 'public', 'tsp-daily.json');

 const response = await fetch(TSP_CSV_URL, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      Accept: 'text/csv,text/plain,*/*',
      'Accept-Language': 'en-US,en;q=0.9',
      Referer: 'https://www.tsp.gov/',
    },
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch TSP CSV: HTTP ${response.status} ${response.statusText}`);
  }

  const csvText = await response.text();
  const payload = parseTspCsv(csvText);

  await mkdir(path.dirname(outPath), { recursive: true });
  await writeFile(outPath, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
  console.log(`Updated ${outPath} (asOf: ${payload.asOf}, core funds: ${Object.keys(payload.funds).length}, L funds: ${Object.keys(payload.lFunds).length})`);
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
