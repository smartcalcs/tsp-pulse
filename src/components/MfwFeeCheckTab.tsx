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
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { MFW_RULES } from '../data/tspData';
import {
  calculateMfwComparison,
  formatCompactCurrency,
  formatCurrency,
} from '../utils/tspCalculations';
import { MfwTickerLookup } from './MfwTickerLookup';

export const MfwFeeCheckTab: React.FC = () => {
  const [totalTspBalance, setTotalTspBalance] = useState<number>(100000);
  const [mfwTransferAmount, setMfwTransferAmount] = useState<number>(25000);
  const [tradesPerYear, setTradesPerYear] = useState<number>(4);
  const [mfwExpenseRatioPct, setMfwExpenseRatioPct] = useState<number>(0.5);
  const [mfwExpectedReturnPct, setMfwExpectedReturnPct] = useState<number>(11.0);
  const [benchmarkReturnPct, setBenchmarkReturnPct] = useState<number>(10.0);
  const [horizonYears, setHorizonYears] = useState<number>(15);

  const isEligible = totalTspBalance >= MFW_RULES.minTotalBalance;
  const maxAllowedTransfer = Math.floor(totalTspBalance * MFW_RULES.maxAllocationRatio);
  const minSliderTransfer = isEligible ? MFW_RULES.minInitialTransfer : 0;

  // Keep transfer amount clamped smoothly when Total TSP Balance changes
  const effectiveTransferInput = isEligible
    ? Math.min(Math.max(mfwTransferAmount, MFW_RULES.minInitialTransfer), maxAllowedTransfer)
    : Math.min(mfwTransferAmount, maxAllowedTransfer);

  const result = useMemo(
    () =>
      calculateMfwComparison({
        totalTspBalance,
        mfwTransferAmount: effectiveTransferInput,
        tradesPerYear,
        mfwExpenseRatioPct,
        mfwExpectedReturnPct,
        benchmarkReturnPct,
        benchmarkExpenseRatioPct: MFW_RULES.defaultBenchmarkErPct,
        horizonYears,
      }),
    [
      totalTspBalance,
      effectiveTransferInput,
      tradesPerYear,
      mfwExpenseRatioPct,
      mfwExpectedReturnPct,
      benchmarkReturnPct,
      horizonYears,
    ]
  );

  const allocationSharePct =
    totalTspBalance > 0 ? (result.effectiveMfwAmount / totalTspBalance) * 100 : 0;

  return (
    <div className="space-y-6">
      {/* Live Any-Ticker Lookup & Historical MFW Backtest */}
      <MfwTickerLookup
        totalTspBalance={totalTspBalance}
        isEligible={isEligible}
        effectiveMfwAmount={result.effectiveMfwAmount}
        tradesPerYear={tradesPerYear}
        mfwExpenseRatioPct={mfwExpenseRatioPct}
        onChangeExpenseRatioPct={setMfwExpenseRatioPct}
        onApplyExpectedReturn={(nextReturnPct) => setMfwExpectedReturnPct(nextReturnPct)}
      />

      {/* Official TSP Mutual Fund Window Rules Summary */}
      <section
        aria-label="Official TSP Mutual Fund Window Rules"
        className="bg-white border border-slate-200/90 rounded-xl p-5"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
          <h2 className="text-sm font-semibold text-slate-900">
            Official TSP Mutual Fund Window (MFW) Rules &amp; Fee Schedule
          </h2>
          <span className="text-xs text-slate-500">
            Applies to all civilian &amp; uniformed TSP accounts
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 pt-2 border-t border-slate-100">
          <div>
            <p className="text-base font-bold font-mono tabular-nums text-slate-900">$40,000</p>
            <p className="text-xs text-slate-600 mt-0.5">Min. total TSP balance</p>
          </div>
          <div>
            <p className="text-base font-bold font-mono tabular-nums text-slate-900">$10,000</p>
            <p className="text-xs text-slate-600 mt-0.5">Min. initial transfer</p>
          </div>
          <div>
            <p className="text-base font-bold font-mono tabular-nums text-slate-900">25% Cap</p>
            <p className="text-xs text-slate-600 mt-0.5">Max TSP allocation</p>
          </div>
          <div>
            <p className="text-base font-bold font-mono tabular-nums text-amber-700">$132 / yr</p>
            <p className="text-xs text-slate-600 mt-0.5">$37 admin + $95 maint.</p>
          </div>
          <div>
            <p className="text-base font-bold font-mono tabular-nums text-amber-700">$28.75</p>
            <p className="text-xs text-slate-600 mt-0.5">Per buy / sell trade</p>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
        {/* LEFT COLUMN: MFW INPUTS */}
        <section
          aria-label="Mutual Fund Window Fee Inputs"
          className="lg:col-span-5 bg-white border border-slate-200/90 rounded-xl divide-y divide-slate-200/80"
        >
          {/* Account Size & MFW Transfer */}
          <div className="p-5 sm:p-6 space-y-4">
            <h3 className="text-base font-semibold text-slate-900">1. Account &amp; Allocation</h3>

            <div>
              <label htmlFor="mfw-total-balance" className="block text-xs font-medium text-slate-700 mb-1">
                Total TSP Balance ($)
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-slate-500">
                  $
                </span>
                <input
                  id="mfw-total-balance"
                  type="number"
                  min={0}
                  step={5000}
                  value={totalTspBalance}
                  onChange={(e) => {
                    const nextTotal = Math.max(0, Number(e.target.value) || 0);
                    setTotalTspBalance(nextTotal);
                    const nextMax = Math.floor(nextTotal * MFW_RULES.maxAllocationRatio);
                    if (mfwTransferAmount > nextMax) {
                      setMfwTransferAmount(nextMax);
                    } else if (
                      nextTotal >= MFW_RULES.minTotalBalance &&
                      mfwTransferAmount < MFW_RULES.minInitialTransfer
                    ) {
                      setMfwTransferAmount(MFW_RULES.minInitialTransfer);
                    }
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-white pl-7 pr-3 py-2 text-sm font-mono font-medium tabular-nums text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/20"
                />
              </div>
            </div>

            {!isEligible && (
              <div
                role="alert"
                className="rounded-lg border border-amber-300 bg-amber-50 p-3.5 flex items-start gap-2.5 text-amber-950"
              >
                <AlertTriangle
                  className="w-4 h-4 text-amber-600 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="text-xs leading-relaxed">
                  <p className="font-semibold">Not Yet Eligible for Mutual Fund Window</p>
                  <p className="mt-0.5 text-amber-900/90">
                    TSP requires at least <strong>$40,000</strong> in total balance so your{' '}
                    <strong>$10,000</strong> minimum initial transfer stays within the{' '}
                    <strong>25% cap</strong>. Increase your total balance by{' '}
                    <span className="font-mono font-semibold">
                      {formatCurrency(MFW_RULES.minTotalBalance - totalTspBalance)}
                    </span>{' '}
                    to qualify.
                  </p>
                </div>
              </div>
            )}

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="mfw-transfer-amount" className="text-xs font-medium text-slate-700">
                  Amount to Move into MFW ($)
                </label>
                <span className="text-xs font-mono tabular-nums text-slate-500">
                  {allocationSharePct.toFixed(1)}% of TSP (max {formatCurrency(maxAllowedTransfer)})
                </span>
              </div>
              <div className="relative">
                <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-slate-500">
                  $
                </span>
                <input
                  id="mfw-transfer-amount"
                  type="number"
                  min={minSliderTransfer}
                  max={maxAllowedTransfer}
                  step={1000}
                  value={effectiveTransferInput}
                  disabled={!isEligible}
                  onChange={(e) => {
                    const val = Number(e.target.value) || 0;
                    setMfwTransferAmount(
                      Math.min(Math.max(val, minSliderTransfer), maxAllowedTransfer)
                    );
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-white pl-7 pr-3 py-2 text-sm font-mono font-medium tabular-nums text-slate-900 disabled:bg-slate-100 disabled:text-slate-500 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/20"
                />
              </div>
              <input
                aria-label="Amount to Move into MFW Slider"
                type="range"
                min={minSliderTransfer}
                max={Math.max(minSliderTransfer, maxAllowedTransfer)}
                step={500}
                disabled={!isEligible || maxAllowedTransfer <= minSliderTransfer}
                value={effectiveTransferInput}
                onChange={(e) => setMfwTransferAmount(Number(e.target.value))}
                className="w-full tsp-slider disabled:opacity-50"
              />
              <div className="flex justify-between text-xs text-slate-500 font-mono tabular-nums">
                <span>{formatCurrency(minSliderTransfer)} min</span>
                <span>{formatCurrency(maxAllowedTransfer)} (25% cap)</span>
              </div>
            </div>
          </div>

          {/* Trading & Mutual Fund Assumptions */}
          <div className="p-5 sm:p-6 space-y-4">
            <h3 className="text-base font-semibold text-slate-900">
              2. Trading Activity &amp; Return Assumptions
            </h3>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label htmlFor="mfw-trades" className="text-xs font-medium text-slate-700">
                  Expected Trades per Year (Buy / Sell)
                </label>
                <span className="text-xs font-mono tabular-nums text-amber-700 font-medium">
                  {formatCurrency(result.annualTradeFees, true)}/yr in trade fees
                </span>
              </div>
              <div className="flex items-center gap-3">
                <input
                  aria-label="Expected Trades per Year Slider"
                  type="range"
                  min={0}
                  max={24}
                  step={1}
                  value={Math.min(24, tradesPerYear)}
                  onChange={(e) => setTradesPerYear(Number(e.target.value))}
                  className="flex-1 tsp-slider"
                />
                <input
                  id="mfw-trades"
                  type="number"
                  min={0}
                  max={100}
                  value={tradesPerYear}
                  onChange={(e) =>
                    setTradesPerYear(Math.max(0, Math.min(100, Number(e.target.value) || 0)))
                  }
                  className="w-16 rounded-md border border-slate-300 px-2 py-1.5 text-right text-sm font-mono font-semibold tabular-nums text-slate-900 focus:border-blue-900 focus:outline-none"
                />
              </div>
              <p className="mt-1 text-xs text-slate-500">
                4 trades/yr equals quarterly rebalancing at $28.75 per order.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="mfw-er" className="block text-xs font-medium text-slate-700 mb-1">
                  Target Fund ER (%)
                </label>
                <div className="relative">
                  <input
                    id="mfw-er"
                    type="number"
                    min={0}
                    max={3}
                    step={0.05}
                    value={mfwExpenseRatioPct}
                    onChange={(e) =>
                      setMfwExpenseRatioPct(Math.max(0, Math.min(3, Number(e.target.value) || 0)))
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 pr-7 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/20"
                  />
                  <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-slate-500">
                    %
                  </span>
                </div>
              </div>
              <div>
                <label htmlFor="mfw-return" className="block text-xs font-medium text-slate-700 mb-1">
                  Target Fund Return (%)
                </label>
                <div className="relative">
                  <input
                    id="mfw-return"
                    type="number"
                    min={0}
                    max={25}
                    step={0.25}
                    value={mfwExpectedReturnPct}
                    onChange={(e) =>
                      setMfwExpectedReturnPct(
                        Math.max(0, Math.min(25, Number(e.target.value) || 0))
                      )
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 pr-7 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/20"
                  />
                  <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-slate-500">
                    %
                  </span>
                </div>
              </div>
              <div>
                <label htmlFor="mfw-benchmark" className="block text-xs font-medium text-slate-700 mb-1">
                  Core TSP Return (%)
                </label>
                <div className="relative">
                  <input
                    id="mfw-benchmark"
                    type="number"
                    min={0}
                    max={20}
                    step={0.25}
                    value={benchmarkReturnPct}
                    onChange={(e) =>
                      setBenchmarkReturnPct(
                        Math.max(0, Math.min(20, Number(e.target.value) || 0))
                      )
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 pr-7 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/20"
                  />
                  <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-slate-500">
                    %
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-slate-500">Assumes 0.04% core TSP ER</p>
              </div>
              <div>
                <label htmlFor="mfw-horizon" className="block text-xs font-medium text-slate-700 mb-1">
                  Horizon (Years)
                </label>
                <input
                  id="mfw-horizon"
                  type="number"
                  min={1}
                  max={40}
                  step={1}
                  value={horizonYears}
                  onChange={(e) =>
                    setHorizonYears(Math.max(1, Math.min(40, Number(e.target.value) || 1)))
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/20"
                />
              </div>
            </div>
          </div>
        </section>

        {/* RIGHT COLUMN: LIVE MFW VERDICT & COMPARISON CHART */}
        <section
          id="mfw-results-section"
          aria-label="Mutual Fund Window Fee Analysis Results"
          className="lg:col-span-7 space-y-6 scroll-mt-4"
        >
          {/* Verdict Banner */}
          <div
            data-testid="mfw-verdict-banner"
            className={`rounded-xl border p-5 flex items-start gap-3.5 ${
              result.mfwWins
                ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                : 'bg-amber-50 border-amber-300 text-amber-950'
            }`}
          >
            {result.mfwWins ? (
              <CheckCircle2
                className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5"
                aria-hidden="true"
              />
            ) : (
              <AlertTriangle
                className="w-5 h-5 text-amber-600 shrink-0 mt-0.5"
                aria-hidden="true"
              />
            )}
            <div className="space-y-1 flex-1">
              <p className="text-base sm:text-lg font-bold tracking-tight">
                {result.mfwWins
                  ? `Beats Core TSP by +${formatCurrency(result.netAdvantageDollar)} over ${horizonYears} years`
                  : `Fee Drag Wins — Core TSP Ahead by +${formatCurrency(
                      Math.abs(result.netAdvantageDollar)
                    )} over ${horizonYears} years`}
              </p>
              <p className="text-xs sm:text-sm opacity-90 tabular-nums">
                Core TSP finishes at{' '}
                <strong className="font-mono">{formatCurrency(result.coreTspFinalBalance)}</strong>{' '}
                vs. MFW Net at{' '}
                <strong className="font-mono">{formatCurrency(result.mfwFinalBalance)}</strong>{' '}
                (total cumulative MFW fees: {formatCurrency(result.totalFeesPaidNominal)}).
              </p>
            </div>
          </div>

          {/* 2 Primary Fee & Break-Even Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-white border border-slate-200/90 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">Total Year-1 MFW Cost</p>
              <div className="mt-1.5 flex items-baseline gap-2.5">
                <p
                  data-testid="mfw-year1-cost"
                  className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-amber-700"
                >
                  {formatCurrency(result.year1TotalCost, true)}
                </p>
                <span className="text-sm font-mono font-semibold tabular-nums text-slate-600">
                  ({result.year1CostPct.toFixed(2)}% of MFW)
                </span>
              </div>
              <p className="mt-2 text-xs text-slate-500 tabular-nums">
                $132 fixed + {formatCurrency(result.annualTradeFees, true)} trades +{' '}
                {formatCurrency(result.year1ErCost, true)} ER
              </p>
            </div>

            <div className="bg-white border border-slate-200/90 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">
                Break-Even Alpha Required ({horizonYears}-Yr Horizon)
              </p>
              <div className="mt-1.5 flex items-baseline gap-2.5">
                <p
                  data-testid="mfw-breakeven-alpha"
                  className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-slate-900"
                >
                  +{result.breakEvenAlphaPct.toFixed(2)}%
                  <span className="text-sm font-normal text-slate-500">/yr</span>
                </p>
              </div>
              <p className="mt-2 text-xs text-slate-500 tabular-nums">
                Fund must earn{' '}
                <strong className="font-mono text-slate-800">
                  {(benchmarkReturnPct + result.breakEvenAlphaPct).toFixed(2)}%
                </strong>
                /yr gross just to tie Core TSP ({benchmarkReturnPct.toFixed(2)}%).
              </p>
            </div>
          </div>

          {/* Interactive Recharts LineChart */}
          <div className="bg-white border border-slate-200/90 rounded-xl p-5 sm:p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Core TSP Fund vs. Mutual Fund Window (Net of Fees)
                </h3>
                <p className="text-xs text-slate-500">
                  Starting transfer: {formatCurrency(result.effectiveMfwAmount)} compounded over{' '}
                  {horizonYears} years
                </p>
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                Spread: {(mfwExpectedReturnPct - benchmarkReturnPct >= 0 ? '+' : '')}
                {(mfwExpectedReturnPct - benchmarkReturnPct).toFixed(2)}% gross
              </span>
            </div>

            <div className="h-[320px] sm:h-[340px] w-full" data-testid="mfw-chart-container">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={result.yearlyData}
                  margin={{ top: 8, right: 12, left: 4, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis
                    dataKey="year"
                    tick={{ fontSize: 12, fill: '#64748b' }}
                    tickLine={false}
                    axisLine={{ stroke: '#cbd5e1' }}
                    tickFormatter={(yr) => `Yr ${yr}`}
                    minTickGap={24}
                  />
                  <YAxis
                    tick={{ fontSize: 12, fill: '#64748b' }}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(v) => formatCompactCurrency(Number(v))}
                    width={62}
                  />
                  <Tooltip
                    content={({ active, payload, label }) => {
                      if (!active || !payload || payload.length === 0) return null;
                      const row = payload[0]?.payload;
                      return (
                        <div className="rounded-lg border border-slate-200 bg-white/95 backdrop-blur-xs p-3 shadow-md text-xs space-y-1.5 min-w-[220px]">
                          <p className="font-semibold text-slate-900 border-b border-slate-100 pb-1">
                            Year {label}
                          </p>
                          <div className="space-y-1 font-mono tabular-nums">
                            <div className="flex justify-between gap-4">
                              <span className="font-sans text-blue-900">Core TSP (0.04% ER)</span>
                              <span className="text-slate-900 font-semibold">
                                {formatCurrency(row.coreTspBalance)}
                              </span>
                            </div>
                            <div className="flex justify-between gap-4">
                              <span className="font-sans text-slate-700">MFW (Net of Fees)</span>
                              <span className="text-slate-900 font-semibold">
                                {formatCurrency(row.mfwNetBalance)}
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
                    wrapperStyle={{ fontSize: '12px', paddingTop: '12px' }}
                    iconType="plainline"
                  />
                  <Line
                    type="monotone"
                    dataKey="coreTspBalance"
                    name="Core TSP Fund (0.04% ER)"
                    stroke="#1e3a8a"
                    strokeWidth={2.5}
                    dot={false}
                    activeDot={{ r: 5 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="mfwNetBalance"
                    name="Mutual Fund Window (Net of Fees)"
                    stroke={result.mfwWins ? '#059669' : '#d97706'}
                    strokeWidth={2.5}
                    dot={false}
                    activeDot={{ r: 5 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </section>
      </div>

      {/* Mobile-Only Sticky Live MFW Verdict Bar */}
      <div
        data-testid="mobile-sticky-mfw-bar"
        className="fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur border-t border-slate-200 px-4 py-2.5 shadow-lg lg:hidden"
      >
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] font-medium uppercase tracking-wide text-slate-500 truncate">
              Net MFW Verdict ({horizonYears}Y)
            </p>
            <p
              data-testid="mobile-sticky-mfw-verdict"
              className={`text-sm font-bold font-mono tabular-nums truncate ${
                result.mfwWins ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              {result.mfwWins
                ? `MFW +${formatCurrency(result.netAdvantageDollar)}`
                : `Core TSP +${formatCurrency(Math.abs(result.netAdvantageDollar))}`}
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              document
                .getElementById('mfw-results-section')
                ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
            }
            className="px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
          >
            See Chart ↓
          </button>
        </div>
      </div>
    </div>
  );
};
