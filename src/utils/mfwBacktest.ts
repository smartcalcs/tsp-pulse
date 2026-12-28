import { MFW_RULES } from '../data/tspData';
import type { FundLookupResponse } from '../../functions/api/fund';

export type BacktestWindowYears = 3 | 5 | 10;

/**
 * Bundled historical TSP C Fund annual returns (2016–2026, net of C Fund expense ratio).
 * Source: FRTIB published annual returns (2016–2024) + 2025/2026 modeling benchmarks.
 */
export const TSP_C_FUND_ANNUAL_RETURNS: Record<number, number> = {
  2016: 12.01,
  2017: 21.82,
  2018: -4.41,
  2019: 31.45,
  2020: 18.31,
  2021: 28.68,
  2022: -18.13,
  2023: 26.25,
  2024: 24.96,
  2025: 17.88,
  2026: 18.64,
};

export const QUICK_MFW_TICKERS = [
  { symbol: 'FSELX', hint: 'Semiconductors' },
  { symbol: 'FSPTX', hint: 'Technology' },
  { symbol: 'VIGAX', hint: 'Growth Index' },
  { symbol: 'FSAGX', hint: 'Gold' },
  { symbol: 'FXAIX', hint: 'S&P 500' },
] as const;

export interface HistoricalBacktestPoint {
  date: string;
  label: string;
  mfwNetBalance: number;
  cFundBalance: number;
  difference: number;
}

export interface HistoricalBacktestResult {
  windowYears: BacktestWindowYears;
  actualYears: number;
  isTruncated: boolean;
  startDate: string;
  endDate: string;
  startingAmount: number;
  mfwFinalBalance: number;
  cFundFinalBalance: number;
  netDifference: number;
  mfwOutperformed: boolean;
  totalTspFeesDeducted: number;
  points: HistoricalBacktestPoint[];
}

const MONTH_ABBR = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const SECONDS_PER_YEAR = 365.2425 * 86400;

export function formatIsoMonthLabel(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length < 2) return isoDate;
  const year = parts[0];
  const monthIdx = Number(parts[1]) - 1;
  const monthName = MONTH_ABBR[monthIdx] ?? parts[1];
  return `${monthName} '${year.slice(-2)}`;
}

export function formatIsoFullMonth(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length < 2) return isoDate;
  const year = parts[0];
  const monthIdx = Number(parts[1]) - 1;
  const monthName = MONTH_ABBR[monthIdx] ?? parts[1];
  return `${monthName} ${year}`;
}

/**
 * Simulates historical MFW growth (deducting ONLY TSP's $132/yr account fee + $28.75/trade fees,
 * because historical adjusted-close returns already reflect the fund's internal expense ratio)
 * side-by-side against keeping the same starting transfer in the TSP C Fund.
 */
export function buildHistoricalMfwBacktest(params: {
  fund: FundLookupResponse;
  windowYears: BacktestWindowYears;
  startingAmount: number;
  tradesPerYear: number;
}): HistoricalBacktestResult {
  const { fund, windowYears, tradesPerYear } = params;
  const startingAmount = Math.max(0, params.startingAmount);
  const series = fund.series;

  if (series.length < 2) {
    return {
      windowYears,
      actualYears: 0,
      isTruncated: true,
      startDate: fund.startDate,
      endDate: fund.endDate,
      startingAmount,
      mfwFinalBalance: startingAmount,
      cFundFinalBalance: startingAmount,
      netDifference: 0,
      mfwOutperformed: true,
      totalTspFeesDeducted: 0,
      points: [],
    };
  }

  const latest = series[series.length - 1];
  const targetStartTs = latest.timestamp - windowYears * SECONDS_PER_YEAR;

  // Locate the series point closest to targetStartTs (never earlier than index 0)
  let startIdx = 0;
  let bestDelta = Infinity;
  for (let i = 0; i < series.length - 1; i++) {
    const delta = Math.abs(series[i].timestamp - targetStartTs);
    if (delta < bestDelta) {
      bestDelta = delta;
      startIdx = i;
    }
  }

  const windowSeries = series.slice(startIdx);
  const first = windowSeries[0];
  const actualYears = Math.max(
    0.08,
    Math.round(((latest.timestamp - first.timestamp) / SECONDS_PER_YEAR) * 10) / 10
  );
  const isTruncated = actualYears < windowYears - 0.25;

  const annualTspMfwFees =
    MFW_RULES.annualFixedFee + Math.max(0, Math.round(tradesPerYear)) * MFW_RULES.perTradeFee;
  const monthlyTspMfwFee = annualTspMfwFees / 12;

  let mfwBal = startingAmount;
  let cFundBal = startingAmount;
  let totalTspFeesDeducted = 0;

  const points: HistoricalBacktestPoint[] = [
    {
      date: first.date,
      label: formatIsoMonthLabel(first.date),
      mfwNetBalance: Math.round(mfwBal),
      cFundBalance: Math.round(cFundBal),
      difference: 0,
    },
  ];

  for (let i = 1; i < windowSeries.length; i++) {
    const prev = windowSeries[i - 1];
    const curr = windowSeries[i];

    const fundRatio = prev.price > 0 ? curr.price / prev.price : 1;
    const monthsElapsed = Math.max(
      0.5,
      Math.min(3, (curr.timestamp - prev.timestamp) / (30.436875 * 86400))
    );
    const feeThisStep = monthlyTspMfwFee * monthsElapsed;

    mfwBal = Math.max(0, mfwBal * fundRatio - feeThisStep);
    totalTspFeesDeducted += feeThisStep;

    const year = Number(curr.date.slice(0, 4));
    const cFundAnnualPct = TSP_C_FUND_ANNUAL_RETURNS[year] ?? MFW_RULES.defaultBenchmarkReturnPct;
    const cFundStepFactor = Math.pow(1 + cFundAnnualPct / 100, monthsElapsed / 12);
    cFundBal = Math.max(0, cFundBal * cFundStepFactor);

    points.push({
      date: curr.date,
      label: formatIsoMonthLabel(curr.date),
      mfwNetBalance: Math.round(mfwBal),
      cFundBalance: Math.round(cFundBal),
      difference: Math.round(mfwBal - cFundBal),
    });
  }

  const mfwFinalBalance = Math.round(mfwBal);
  const cFundFinalBalance = Math.round(cFundBal);
  const netDifference = mfwFinalBalance - cFundFinalBalance;

  return {
    windowYears,
    actualYears,
    isTruncated,
    startDate: first.date,
    endDate: latest.date,
    startingAmount,
    mfwFinalBalance,
    cFundFinalBalance,
    netDifference,
    mfwOutperformed: netDifference >= 0,
    totalTspFeesDeducted: Math.round(totalTspFeesDeducted),
    points,
  };
}
