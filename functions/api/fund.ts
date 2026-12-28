/**
 * Cloudflare Pages Function: GET /api/fund?ticker=SYMBOL
 * Fetches 10 years of monthly adjusted-close history from Yahoo Finance,
 * computes 1Y/3Y/5Y/10Y/Max CAGRs and a $10,000 normalized growth series,
 * and caches responses at Cloudflare's edge for 24 hours.
 */

export interface FundMonthlyPoint {
  date: string; // YYYY-MM-DD
  month: string; // YYYY-MM
  timestamp: number; // Unix seconds
  price: number; // Adjusted close (or close fallback)
  value10k: number; // Normalized to $10,000 at start of series
}

export interface FundLookupResponse {
  symbol: string;
  name: string;
  currency: string;
  latestPrice: number;
  startDate: string;
  endDate: string;
  monthsAvailable: number;
  cagr: {
    oneYear: number | null;
    threeYear: number | null;
    fiveYear: number | null;
    tenYear: number | null;
    max: number | null;
    maxYears: number | null;
  };
  series: FundMonthlyPoint[];
}

interface YahooChartPayload {
  chart?: {
    error?: { code?: string; description?: string } | null;
    result?: Array<{
      meta?: {
        symbol?: string;
        longName?: string;
        shortName?: string;
        currency?: string;
        regularMarketPrice?: number;
      };
      timestamp?: Array<number | null>;
      indicators?: {
        adjclose?: Array<{ adjclose?: Array<number | null> }>;
        quote?: Array<{ close?: Array<number | null> }>;
      };
    }> | null;
  };
}

interface PagesContext {
  request: Request;
}

const YAHOO_ORIGIN = 'https://query1.finance.yahoo.com';
const SECONDS_PER_YEAR = 365.2425 * 86400;
const CACHE_SUCCESS_HEADER = 'public, max-age=86400, s-maxage=86400';

function round(val: number, decimals = 2): number {
  const factor = 10 ** decimals;
  return Math.round(val * factor) / factor;
}

function isFinitePositive(val: unknown): val is number {
  return typeof val === 'number' && Number.isFinite(val) && val > 0;
}

function formatUtcIsoDate(timestampSec: number): { date: string; month: string } {
  const d = new Date(timestampSec * 1000);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return { date: `${y}-${m}-${day}`, month: `${y}-${m}` };
}

/**
 * Sanitizes and validates a ticker symbol to uppercase alphanumeric plus dots/hyphens (max 10 chars).
 * Rejects path-traversal segments or malformed symbols.
 */
export function sanitizeTicker(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const cleaned = raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9.-]/g, '')
    .slice(0, 10);

  if (!cleaned) return null;
  if (cleaned.includes('..')) return null;
  if (!/^[A-Z0-9][A-Z0-9.-]{0,9}$/.test(cleaned)) return null;
  if (cleaned.endsWith('.') || cleaned.endsWith('-')) return null;

  return cleaned;
}

function computeHorizonCagr(
  points: Array<{ timestamp: number; price: number }>,
  years: number
): number | null {
  if (points.length < 2) return null;
  const latest = points[points.length - 1];
  const targetTs = latest.timestamp - years * SECONDS_PER_YEAR;
  const maxDeltaSec = 50 * 86400; // Allow ~1.5 month tolerance for month-start alignment

  let closest: { timestamp: number; price: number } | null = null;
  let closestDelta = Infinity;

  for (const pt of points) {
    const delta = Math.abs(pt.timestamp - targetTs);
    if (delta < closestDelta && delta <= maxDeltaSec) {
      closestDelta = delta;
      closest = pt;
    }
  }

  if (!closest || closest.price <= 0) return null;
  const elapsedYears = (latest.timestamp - closest.timestamp) / SECONDS_PER_YEAR;
  if (elapsedYears < years * 0.9) return null;

  return round((Math.pow(latest.price / closest.price, 1 / elapsedYears) - 1) * 100, 2);
}

/**
 * Parses Yahoo Finance v8 chart JSON into TSP Pulse's normalized FundLookupResponse.
 */
export function parseYahooChartResponse(
  payload: unknown,
  requestedTicker: string
): { ok: true; data: FundLookupResponse } | { ok: false; status: number; code: string; error: string } {
  const parsed = payload as YahooChartPayload | null;
  const chart = parsed?.chart;

  if (!chart || chart.error) {
    const description = chart?.error?.description || `Ticker "${requestedTicker}" was not found.`;
    return {
      ok: false,
      status: 404,
      code: 'NOT_FOUND',
      error: description,
    };
  }

  const result = chart.result?.[0];
  if (!result || !Array.isArray(result.timestamp) || result.timestamp.length === 0) {
    return {
      ok: false,
      status: 404,
      code: 'NOT_FOUND',
      error: `No historical price data found for "${requestedTicker}".`,
    };
  }

  const timestamps = result.timestamp;
  const adjcloseArr = result.indicators?.adjclose?.[0]?.adjclose ?? [];
  const closeArr = result.indicators?.quote?.[0]?.close ?? [];

  const rawPoints: Array<{ timestamp: number; date: string; month: string; price: number; rawClose: number }> = [];

  for (let i = 0; i < timestamps.length; i++) {
    const ts = timestamps[i];
    if (typeof ts !== 'number' || !Number.isFinite(ts) || ts <= 0) continue;

    const adj = adjcloseArr[i];
    const cls = closeArr[i];
    const price = isFinitePositive(adj) ? adj : isFinitePositive(cls) ? cls : null;
    if (price === null) continue;

    const { date, month } = formatUtcIsoDate(ts);
    rawPoints.push({
      timestamp: ts,
      date,
      month,
      price,
      rawClose: isFinitePositive(cls) ? cls : price,
    });
  }

  if (rawPoints.length < 2) {
    return {
      ok: false,
      status: 404,
      code: 'INSUFFICIENT_DATA',
      error: `Insufficient historical data available for "${requestedTicker}".`,
    };
  }

  // Sort chronologically and deduplicate duplicate YYYY-MM bars (keeping latest bar in each month)
  rawPoints.sort((a, b) => a.timestamp - b.timestamp);
  const byMonth = new Map<string, (typeof rawPoints)[number]>();
  for (const pt of rawPoints) {
    byMonth.set(pt.month, pt);
  }
  const deduped = Array.from(byMonth.values()).sort((a, b) => a.timestamp - b.timestamp);

  if (deduped.length < 2) {
    return {
      ok: false,
      status: 404,
      code: 'INSUFFICIENT_DATA',
      error: `Insufficient monthly history available for "${requestedTicker}".`,
    };
  }

  const first = deduped[0];
  const latest = deduped[deduped.length - 1];
  const basePrice = first.price;

  const series: FundMonthlyPoint[] = deduped.map((pt) => ({
    date: pt.date,
    month: pt.month,
    timestamp: pt.timestamp,
    price: round(pt.price, 4),
    value10k: round((pt.price / basePrice) * 10000, 2),
  }));

  const oneYear = computeHorizonCagr(deduped, 1);
  const threeYear = computeHorizonCagr(deduped, 3);
  const fiveYear = computeHorizonCagr(deduped, 5);
  const tenYear = computeHorizonCagr(deduped, 10);

  const totalElapsedYears = (latest.timestamp - first.timestamp) / SECONDS_PER_YEAR;
  const maxYears = totalElapsedYears >= 0.5 ? round(totalElapsedYears, 1) : null;
  const max =
    totalElapsedYears >= 0.5 && first.price > 0
      ? round((Math.pow(latest.price / first.price, 1 / totalElapsedYears) - 1) * 100, 2)
      : null;

  const meta = result.meta ?? {};
  const symbol = (meta.symbol || requestedTicker).toUpperCase();
  const name = meta.longName || meta.shortName || symbol;
  const latestPrice = isFinitePositive(meta.regularMarketPrice)
    ? round(meta.regularMarketPrice, 2)
    : round(latest.rawClose, 2);

  return {
    ok: true,
    data: {
      symbol,
      name,
      currency: meta.currency || 'USD',
      latestPrice,
      startDate: first.date,
      endDate: latest.date,
      monthsAvailable: series.length,
      cagr: {
        oneYear,
        threeYear,
        fiveYear,
        tenYear,
        max,
        maxYears,
      },
      series,
    },
  };
}

function jsonResponse(body: unknown, status: number, cacheControl = 'no-store'): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': cacheControl,
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

export const onRequestGet = async (context: PagesContext): Promise<Response> => {
  const url = new URL(context.request.url);
  const rawTicker = url.searchParams.get('ticker');
  const ticker = sanitizeTicker(rawTicker);

  if (!ticker) {
    return jsonResponse(
      {
        code: 'INVALID_TICKER',
        error: 'Please enter a valid ticker symbol (1–10 letters, numbers, dots, or hyphens).',
      },
      400
    );
  }

  const upstreamUrl = new URL(
    `/v8/finance/chart/${encodeURIComponent(ticker)}?range=10y&interval=1mo&includeAdjustedClose=true`,
    YAHOO_ORIGIN
  );

  // Enforce strict origin allowlist before outbound fetch
  if (upstreamUrl.origin !== YAHOO_ORIGIN) {
    return jsonResponse({ code: 'INVALID_TICKER', error: 'Invalid ticker request.' }, 400);
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 10000);

  try {
    const upstreamRes = await fetch(upstreamUrl.toString(), {
      method: 'GET',
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36 TSP-Pulse/1.0',
        Accept: 'application/json',
      },
      signal: controller.signal,
    });

    if (upstreamRes.status === 404) {
      return jsonResponse(
        {
          code: 'NOT_FOUND',
          error: `Ticker "${ticker}" was not found. Check the symbol and try again.`,
        },
        404
      );
    }

    if (!upstreamRes.ok) {
      return jsonResponse(
        {
          code: 'UPSTREAM_ERROR',
          error: `Market data service returned HTTP ${upstreamRes.status}. Please try again shortly.`,
        },
        502
      );
    }

    let rawJson: unknown;
    try {
      rawJson = await upstreamRes.json();
    } catch {
      return jsonResponse(
        {
          code: 'UPSTREAM_PARSE_ERROR',
          error: 'Received an unexpected response from the market data provider.',
        },
        502
      );
    }

    const parsed = parseYahooChartResponse(rawJson, ticker);
    if (!parsed.ok) {
      return jsonResponse({ code: parsed.code, error: parsed.error }, parsed.status);
    }

    return jsonResponse(parsed.data, 200, CACHE_SUCCESS_HEADER);
  } catch {
    return jsonResponse(
      {
        code: 'UPSTREAM_UNAVAILABLE',
        error: 'Unable to reach market data service right now. Please try again in a moment.',
      },
      502
    );
  } finally {
    clearTimeout(timeoutId);
  }
};
