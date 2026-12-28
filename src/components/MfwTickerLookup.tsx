import React, { useMemo, useState } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  Info,
  Loader2,
  Search,
  TrendingUp,
} from 'lucide-react';
import type { FundLookupResponse } from '../../functions/api/fund';
import { MFW_RULES } from '../data/tspData';
import {
  BacktestWindowYears,
  buildHistoricalMfwBacktest,
  formatIsoFullMonth,
  QUICK_MFW_TICKERS,
} from '../utils/mfwBacktest';
import { formatCompactCurrency, formatCurrency } from '../utils/tspCalculations';

interface MfwTickerLookupProps {
  totalTspBalance: number;
  isEligible: boolean;
  effectiveMfwAmount: number;
  tradesPerYear: number;
  mfwExpenseRatioPct: number;
  onChangeExpenseRatioPct: (nextEr: number) => void;
  onApplyExpectedReturn: (nextReturnPct: number, label: string) => void;
}

type LookupStatus = 'idle' | 'loading' | 'loaded' | 'preview-fallback' | 'error';

export const MfwTickerLookup: React.FC<MfwTickerLookupProps> = ({
  totalTspBalance,
  isEligible,
  effectiveMfwAmount,
  tradesPerYear,
  mfwExpenseRatioPct,
  onChangeExpenseRatioPct,
  onApplyExpectedReturn,
}) => {
  const [tickerInput, setTickerInput] = useState<string>('');
  const [status, setStatus] = useState<LookupStatus>('idle');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [fundData, setFundData] = useState<FundLookupResponse | null>(null);
  const [windowYears, setWindowYears] = useState<BacktestWindowYears>(5);
  const [appliedHorizon, setAppliedHorizon] = useState<string | null>(null);

  const performLookup = async (rawSymbol: string) => {
    const cleaned = rawSymbol
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9.-]/g, '')
      .slice(0, 10);

    if (!cleaned) {
      setStatus('error');
      setErrorMessage('Enter a mutual fund ticker symbol (for example, FSELX or VIGAX).');
      return;
    }

    setTickerInput(cleaned);
    setStatus('loading');
    setErrorMessage('');
    setAppliedHorizon(null);

    try {
      const response = await fetch(`/api/fund?ticker=${encodeURIComponent(cleaned)}`, {
        headers: { Accept: 'application/json' },
      });

      const contentType = response.headers.get('content-type') || '';
      const isJson = contentType.toLowerCase().includes('application/json');

      // In AI Studio local preview (before Cloudflare Pages Functions deploy),
      // /api/fund returns 404 or Vite's HTML fallback instead of JSON.
      if (!isJson) {
        setFundData(null);
        setStatus('preview-fallback');
        return;
      }

      let payload: unknown;
      try {
        payload = await response.json();
      } catch {
        setFundData(null);
        setStatus('preview-fallback');
        return;
      }

      if (!response.ok) {
        const errObj = payload as { code?: string; error?: string } | null;
        if (response.status === 404 && !errObj?.code) {
          setFundData(null);
          setStatus('preview-fallback');
          return;
        }
        setFundData(null);
        setStatus('error');
        setErrorMessage(
          errObj?.error || `Could not find ticker "${cleaned}". Please verify the symbol.`
        );
        return;
      }

      const data = payload as FundLookupResponse;
      if (!data?.symbol || !Array.isArray(data.series)) {
        setFundData(null);
        setStatus('preview-fallback');
        return;
      }

      setFundData(data);
      setStatus('loaded');
      // Default fund ER to 0.65% on lookup as a realistic active mutual fund baseline (editable)
      onChangeExpenseRatioPct(0.65);

      // Default backtest window to the longest sensible available period (prefer 5Y)
      if (data.cagr.fiveYear !== null) {
        setWindowYears(5);
      } else if (data.cagr.threeYear !== null) {
        setWindowYears(3);
      } else {
        setWindowYears(10);
      }
    } catch {
      setFundData(null);
      setStatus('preview-fallback');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void performLookup(tickerInput);
  };

  const handleApplyReturn = (value: number, label: string) => {
    const clamped = Math.max(0, Math.min(25, Math.round(value * 100) / 100));
    onApplyExpectedReturn(clamped, label);
    setAppliedHorizon(label);
  };

  const backtest = useMemo(() => {
    if (!fundData) return null;
    const backtestStartAmount = isEligible
      ? effectiveMfwAmount
      : Math.min(Math.max(effectiveMfwAmount, 0), Math.floor(totalTspBalance * MFW_RULES.maxAllocationRatio));
    return buildHistoricalMfwBacktest({
      fund: fundData,
      windowYears,
      startingAmount: backtestStartAmount,
      tradesPerYear,
    });
  }, [fundData, windowYears, isEligible, effectiveMfwAmount, totalTspBalance, tradesPerYear]);

  const cagrBadges = useMemo(() => {
    if (!fundData) return [];
    const tenYearLabel =
      fundData.cagr.tenYear !== null
        ? '10Y CAGR'
        : fundData.cagr.maxYears !== null
          ? `Max (${fundData.cagr.maxYears}Y)`
          : '10Y CAGR';
    const tenYearVal =
      fundData.cagr.tenYear !== null ? fundData.cagr.tenYear : fundData.cagr.max;

    return [
      { label: '1Y CAGR', value: fundData.cagr.oneYear },
      { label: '3Y CAGR', value: fundData.cagr.threeYear },
      { label: '5Y CAGR', value: fundData.cagr.fiveYear },
      { label: tenYearLabel, value: tenYearVal },
    ];
  }, [fundData]);

  const tenYearOrMaxValue =
    fundData?.cagr.tenYear !== null && fundData?.cagr.tenYear !== undefined
      ? fundData.cagr.tenYear
      : fundData?.cagr.max ?? null;

  const tenYearOrMaxButtonLabel =
    fundData?.cagr.tenYear !== null && fundData?.cagr.tenYear !== undefined
      ? 'Use 10Y Avg'
      : fundData?.cagr.maxYears !== null && fundData?.cagr.maxYears !== undefined
        ? `Use ${fundData.cagr.maxYears}Y Avg`
        : 'Use 10Y Avg';

  return (
    <section
      aria-label="Live Ticker Lookup and Historical MFW Backtest"
      className="bg-white border border-slate-200/90 rounded-xl p-5 sm:p-6 space-y-4"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Live Ticker Lookup &amp; Historical Backtest
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Look up any mutual fund ticker to inspect 1Y–10Y returns and backtest real TSP MFW fee
            drag against the C Fund.
          </p>
        </div>
        {fundData && (
          <span className="text-xs font-mono tabular-nums text-slate-500">
            Latest: {formatCurrency(fundData.latestPrice, true)}
          </span>
        )}
      </div>

      {/* Search Bar */}
      <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1 min-w-0">
          <Search
            className="pointer-events-none w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            id="mfw-ticker-search"
            type="text"
            aria-label="Mutual fund ticker symbol"
            placeholder="Enter any ticker (e.g., FSELX, FSPTX, VIGAX, FSAGX)"
            maxLength={10}
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
            value={tickerInput}
            onChange={(e) => setTickerInput(e.target.value.toUpperCase())}
            className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm font-mono uppercase tracking-wide text-slate-900 placeholder:font-sans placeholder:normal-case placeholder:tracking-normal placeholder:text-slate-400 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/20"
          />
        </div>
        <button
          type="submit"
          disabled={status === 'loading'}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
        >
          {status === 'loading' ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              <span>Looking Up…</span>
            </>
          ) : (
            <span>Look Up Fund</span>
          )}
        </button>
      </form>

      {/* Quick-Fill Ticker Chips */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-xs text-slate-500 mr-1">Popular MFW tickers:</span>
        {QUICK_MFW_TICKERS.map((item) => {
          const isSelected = fundData?.symbol === item.symbol && status === 'loaded';
          return (
            <button
              key={item.symbol}
              type="button"
              onClick={() => void performLookup(item.symbol)}
              disabled={status === 'loading'}
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-1 ${
                isSelected
                  ? 'bg-blue-900 text-white border-blue-900'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100 hover:border-slate-300'
              }`}
            >
              <span className="font-mono font-semibold">{item.symbol}</span>
              <span className={isSelected ? 'text-blue-200' : 'text-slate-400'}>·</span>
              <span className={isSelected ? 'text-blue-100' : 'text-slate-500'}>{item.hint}</span>
            </button>
          );
        })}
      </div>

      {/* AI Studio Preview Fallback Banner */}
      {status === 'preview-fallback' && (
        <div
          data-testid="mfw-preview-fallback-banner"
          role="status"
          className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 flex items-start gap-2.5 text-slate-700"
        >
          <Info className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" aria-hidden="true" />
          <p className="text-xs leading-relaxed">
            Live any-ticker lookup activates automatically once deployed to Cloudflare Pages. Enter
            return &amp; expense ratio manually below to test in preview.
          </p>
        </div>
      )}

      {/* Lookup Error Banner */}
      {status === 'error' && errorMessage && (
        <div
          role="alert"
          className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 flex items-start gap-2.5 text-amber-950"
        >
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
          <p className="text-xs leading-relaxed">{errorMessage}</p>
        </div>
      )}

      {/* Loaded Fund Snapshot Card + Historical MFW Reality Check Chart */}
      {status === 'loaded' && fundData && backtest && (
        <div className="space-y-4 pt-2 border-t border-slate-100">
          {/* Compact Fund Snapshot Card */}
          <div
            data-testid="mfw-fund-snapshot"
            className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5 space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-mono font-bold bg-slate-900 text-white">
                    {fundData.symbol}
                  </span>
                  <h3 className="text-sm sm:text-base font-semibold text-slate-900 break-words">
                    {fundData.name}
                  </h3>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Monthly adjusted-close data: {formatIsoFullMonth(fundData.startDate)} –{' '}
                  {formatIsoFullMonth(fundData.endDate)} ({fundData.monthsAvailable} mos)
                </p>
              </div>

              {/* One-Click Apply 5Y / 10Y Average Return Buttons */}
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={fundData.cagr.fiveYear === null}
                  onClick={() =>
                    fundData.cagr.fiveYear !== null &&
                    handleApplyReturn(fundData.cagr.fiveYear, '5Y')
                  }
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap disabled:opacity-40 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-1 ${
                    appliedHorizon === '5Y'
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                      : 'bg-white border-slate-300 text-slate-800 hover:bg-slate-100'
                  }`}
                >
                  {appliedHorizon === '5Y' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                  ) : (
                    <ArrowUpRight className="w-3.5 h-3.5 text-blue-900" aria-hidden="true" />
                  )}
                  <span>Use 5Y Avg</span>
                </button>
                <button
                  type="button"
                  disabled={tenYearOrMaxValue === null}
                  onClick={() =>
                    tenYearOrMaxValue !== null && handleApplyReturn(tenYearOrMaxValue, '10Y')
                  }
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap disabled:opacity-40 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-1 ${
                    appliedHorizon === '10Y'
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                      : 'bg-white border-slate-300 text-slate-800 hover:bg-slate-100'
                  }`}
                >
                  {appliedHorizon === '10Y' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                  ) : (
                    <ArrowUpRight className="w-3.5 h-3.5 text-blue-900" aria-hidden="true" />
                  )}
                  <span>{tenYearOrMaxButtonLabel}</span>
                </button>
              </div>
            </div>

            {/* 1Y, 3Y, 5Y, 10Y CAGR Badges */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {cagrBadges.map((badge) => {
                const isPositive = badge.value !== null && badge.value >= 0;
                return (
                  <div
                    key={badge.label}
                    className="rounded-lg border border-slate-200/90 bg-white px-3 py-2.5"
                  >
                    <p className="text-[11px] font-medium text-slate-500">{badge.label}</p>
                    <p
                      className={`mt-0.5 text-base sm:text-lg font-bold font-mono tabular-nums ${
                        badge.value === null
                          ? 'text-slate-400'
                          : isPositive
                            ? 'text-emerald-700'
                            : 'text-rose-700'
                      }`}
                    >
                      {badge.value === null
                        ? 'N/A'
                        : `${badge.value >= 0 ? '+' : ''}${badge.value.toFixed(2)}%`}
                    </p>
                  </div>
                );
              })}
            </div>

            {/* Editable Fund Expense Ratio Input */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-2 border-t border-slate-200/80">
              <div className="min-w-0">
                <label
                  htmlFor="snapshot-fund-er"
                  className="block text-xs font-medium text-slate-700"
                >
                  Fund Expense Ratio (%) — Forward Calculator Input
                </label>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Defaults to 0.65% for active funds; check {fundData.symbol}&apos;s prospectus for
                  its exact expense ratio.
                </p>
              </div>
              <div className="relative w-28 shrink-0">
                <input
                  id="snapshot-fund-er"
                  type="number"
                  min={0}
                  max={3}
                  step={0.05}
                  value={mfwExpenseRatioPct}
                  onChange={(e) =>
                    onChangeExpenseRatioPct(
                      Math.max(0, Math.min(3, Number(e.target.value) || 0))
                    )
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 pr-7 py-1.5 text-sm font-mono font-semibold tabular-nums text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/20"
                />
                <span className="pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-xs text-slate-500">
                  %
                </span>
              </div>
            </div>
          </div>

          {/* Historical MFW Reality Check Chart (Net of TSP MFW Fees) */}
          <div
            data-testid="mfw-historical-chart-card"
            className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-blue-900 shrink-0" aria-hidden="true" />
                  <h3 className="text-sm sm:text-base font-semibold text-slate-900">
                    Historical MFW Reality Check ({fundData.symbol} Net of TSP Fees vs. C Fund)
                  </h3>
                </div>
                <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                  {isEligible ? (
                    <>
                      Simulated with {formatCurrency(backtest.startingAmount)} eligible transfer ·{' '}
                      {formatIsoFullMonth(backtest.startDate)} –{' '}
                      {formatIsoFullMonth(backtest.endDate)}
                      {backtest.isTruncated ? ` (${backtest.actualYears} yrs available)` : ''}
                    </>
                  ) : (
                    <>
                      Increase Total TSP Balance to at least $40,000 below to unlock MFW
                      eligibility (25% cap).
                    </>
                  )}
                </p>
              </div>

              {/* 3Y / 5Y / 10Y Window Switcher */}
              <div
                role="group"
                aria-label="Historical backtest window"
                className="inline-flex p-0.5 bg-slate-100 rounded-lg self-start sm:self-auto shrink-0"
              >
                {([3, 5, 10] as const).map((yr) => (
                  <button
                    key={yr}
                    type="button"
                    onClick={() => setWindowYears(yr)}
                    className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                      windowYears === yr
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {yr}Y
                  </button>
                ))}
              </div>
            </div>

            {!isEligible ? (
              <div className="rounded-lg border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950">
                Your current Total TSP Balance ({formatCurrency(totalTspBalance)}) is below the
                official <strong>$40,000</strong> minimum required for the Mutual Fund Window.
                Adjust Total TSP Balance in Section 1 below to run the dollar backtest.
              </div>
            ) : (
              <>
                {/* Backtest Summary Metrics Row */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="rounded-lg border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5">
                    <p className="text-[11px] font-medium text-slate-500">
                      {fundData.symbol} in MFW (Net of TSP Fees)
                    </p>
                    <p className="mt-0.5 text-base font-bold font-mono tabular-nums text-slate-900">
                      {formatCurrency(backtest.mfwFinalBalance)}
                    </p>
                    <p className="text-[11px] text-amber-700 font-mono tabular-nums mt-0.5">
                      −{formatCurrency(backtest.totalTspFeesDeducted)} TSP MFW fees deducted
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5">
                    <p className="text-[11px] font-medium text-slate-500">
                      TSP C Fund (Historical Benchmark)
                    </p>
                    <p className="mt-0.5 text-base font-bold font-mono tabular-nums text-blue-900">
                      {formatCurrency(backtest.cFundFinalBalance)}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      2016–2026 C Fund annual returns
                    </p>
                  </div>
                  <div
                    className={`rounded-lg border px-3.5 py-2.5 ${
                      backtest.mfwOutperformed
                        ? 'border-emerald-200 bg-emerald-50/70'
                        : 'border-amber-200 bg-amber-50/70'
                    }`}
                  >
                    <p className="text-[11px] font-medium text-slate-600">
                      Historical Net Difference
                    </p>
                    <p
                      className={`mt-0.5 text-base font-bold font-mono tabular-nums ${
                        backtest.mfwOutperformed ? 'text-emerald-700' : 'text-amber-800'
                      }`}
                    >
                      {backtest.netDifference >= 0 ? '+' : ''}
                      {formatCurrency(backtest.netDifference)}
                    </p>
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      {backtest.mfwOutperformed
                        ? `${fundData.symbol} beat C Fund after MFW fees`
                        : `TSP C Fund beat ${fundData.symbol} after MFW fees`}
                    </p>
                  </div>
                </div>

                {/* Historical Line Chart */}
                <div className="h-[260px] sm:h-[290px] w-full" data-testid="mfw-backtest-chart">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={backtest.points}
                      margin={{ top: 8, right: 12, left: 4, bottom: 4 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis
                        dataKey="label"
                        tick={{ fontSize: 11, fill: '#64748b' }}
                        tickLine={false}
                        axisLine={{ stroke: '#cbd5e1' }}
                        minTickGap={34}
                      />
                      <YAxis
                        tick={{ fontSize: 11, fill: '#64748b' }}
                        tickLine={false}
                        axisLine={false}
                        tickFormatter={(v) => formatCompactCurrency(Number(v))}
                        width={60}
                      />
                      <Tooltip
                        content={({ active, payload }) => {
                          if (!active || !payload || payload.length === 0) return null;
                          const row = payload[0]?.payload;
                          return (
                            <div className="rounded-lg border border-slate-200 bg-white/95 backdrop-blur-xs p-3 shadow-md text-xs space-y-1.5 min-w-[220px]">
                              <p className="font-semibold text-slate-900 border-b border-slate-100 pb-1">
                                {formatIsoFullMonth(row.date)}
                              </p>
                              <div className="space-y-1 font-mono tabular-nums">
                                <div className="flex justify-between gap-4">
                                  <span className="font-sans text-slate-700">
                                    {fundData.symbol} (Net of TSP Fees)
                                  </span>
                                  <span className="font-semibold text-slate-900">
                                    {formatCurrency(row.mfwNetBalance)}
                                  </span>
                                </div>
                                <div className="flex justify-between gap-4">
                                  <span className="font-sans text-blue-900">TSP C Fund</span>
                                  <span className="font-semibold text-slate-900">
                                    {formatCurrency(row.cFundBalance)}
                                  </span>
                                </div>
                                <div className="flex justify-between gap-4 pt-1 border-t border-slate-100">
                                  <span className="font-sans text-slate-600">Net Difference</span>
                                  <span
                                    className={
                                      row.difference >= 0
                                        ? 'text-emerald-700 font-semibold'
                                        : 'text-amber-700 font-semibold'
                                    }
                                  >
                                    {row.difference >= 0 ? '+' : ''}
                                    {formatCurrency(row.difference)}
                                  </span>
                                </div>
                              </div>
                            </div>
                          );
                        }}
                      />
                      <Legend
                        wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }}
                        iconType="plainline"
                      />
                      <Line
                        type="monotone"
                        dataKey="cFundBalance"
                        name="TSP C Fund (Historical)"
                        stroke="#1e3a8a"
                        strokeWidth={2.25}
                        dot={false}
                        activeDot={{ r: 4 }}
                      />
                      <Line
                        type="monotone"
                        dataKey="mfwNetBalance"
                        name={`${fundData.symbol} in MFW (Net of TSP Fees)`}
                        stroke={backtest.mfwOutperformed ? '#059669' : '#d97706'}
                        strokeWidth={2.25}
                        dot={false}
                        activeDot={{ r: 4 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>

                {/* Internal ER vs TSP MFW Fee Methodology Note */}
                <p className="text-[11px] leading-relaxed text-slate-500">
                  <strong>Fee Accounting Note:</strong> Historical adjusted-close returns already
                  include {fundData.symbol}&apos;s internal expense ratio, so only TSP&apos;s
                  $132/yr account fee and $28.75/trade fees ({tradesPerYear} trades/yr) are
                  deducted from the historical MFW curve. The forward projection below applies both
                  the fund&apos;s expense ratio and TSP&apos;s MFW fees.
                </p>
              </>
            )}
          </div>
        </div>
      )}

      {/* Required One-Line Muted Disclaimer */}
      <p className="text-[11px] leading-relaxed text-slate-500 pt-1">
        Verify current ticker availability inside TSP.gov&apos;s Mutual Fund Window. Historical
        performance is for educational modeling only and does not guarantee future results.
      </p>
    </section>
  );
};
