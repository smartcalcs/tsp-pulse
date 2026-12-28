import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, Check, ChevronDown, Info, Link2, RotateCcw } from 'lucide-react';
import {
  ALLOCATION_PRESETS,
  DEFAULT_INFLATION_RATE_PCT,
  FundAllocation,
  GS_GRADES,
  GS_STEPS,
  GsGrade,
  GsStep,
  isGsPayCapped,
  lookupGsAnnualPay,
  lookupMilitaryAnnualBasicPay,
  MILITARY_GRADES,
  MILITARY_YOS_BRACKETS,
  MilitaryGrade,
  MilitaryYosBracket,
  OPM_LOCALITIES,
  TaxYear,
  TSP_FUND_CODES,
  TSP_FUNDS,
  TspFundCode,
} from '../data/tspData';
import {
  calculatePayPeriodPacing,
  calculateTspProjection,
  computeWeightedPortfolioMetrics,
  ContributionMode,
  EmploymentType,
  formatCompactCurrency,
  formatCurrency,
} from '../utils/tspCalculations';
import { encodePlanToQueryString, ShareableTspPlan } from '../utils/planUrlState';

interface GrowthMatchTabProps {
  taxYear: TaxYear;
  initialPlan?: Partial<ShareableTspPlan> | null;
}

export const GrowthMatchTab: React.FC<GrowthMatchTabProps> = ({ taxYear, initialPlan }) => {
  // 1. Employment & Pay state (restored from URL query params when present)
  const [employmentType, setEmploymentType] = useState<EmploymentType>(
    initialPlan?.employmentType ?? 'federal'
  );

  // Federal Civilian state
  const [gsGrade, setGsGrade] = useState<GsGrade>(initialPlan?.gsGrade ?? 'GS-12');
  const [gsStep, setGsStep] = useState<GsStep>(initialPlan?.gsStep ?? 4);
  const [localityId, setLocalityId] = useState<string>(initialPlan?.localityId ?? 'rus');
  const [federalSystem, setFederalSystem] = useState<'fers' | 'csrs'>(
    initialPlan?.federalSystem ?? 'fers'
  );

  // Military state
  const [milGrade, setMilGrade] = useState<MilitaryGrade>(initialPlan?.milGrade ?? 'E-6');
  const [milYos, setMilYos] = useState<MilitaryYosBracket>(initialPlan?.milYos ?? '10');
  const [milSystem, setMilSystem] = useState<'brs' | 'legacy'>(initialPlan?.milSystem ?? 'brs');
  const [monthlySpecialPay, setMonthlySpecialPay] = useState<number>(
    initialPlan?.monthlySpecialPay ?? 0
  );

  // Editable Annual Base Pay override
  const tableAnnualPay = useMemo(() => {
    return employmentType === 'federal'
      ? lookupGsAnnualPay(gsGrade, gsStep, localityId)
      : lookupMilitaryAnnualBasicPay(milGrade, milYos);
  }, [employmentType, gsGrade, gsStep, localityId, milGrade, milYos]);

  const [payOverride, setPayOverride] = useState<number | null>(() => {
    if (initialPlan?.annualBasePay === undefined || initialPlan.annualBasePay === null) return null;
    const initEmp = initialPlan.employmentType ?? 'federal';
    const initTable =
      initEmp === 'federal'
        ? lookupGsAnnualPay(
            initialPlan.gsGrade ?? 'GS-12',
            initialPlan.gsStep ?? 4,
            initialPlan.localityId ?? 'rus'
          )
        : lookupMilitaryAnnualBasicPay(initialPlan.milGrade ?? 'E-6', initialPlan.milYos ?? '10');
    return initialPlan.annualBasePay === initTable ? null : initialPlan.annualBasePay;
  });
  const effectiveAnnualBasePay = payOverride ?? tableAnnualPay;
  const gsPayCapped =
    employmentType === 'federal' &&
    payOverride === null &&
    isGsPayCapped(gsGrade, gsStep, localityId);

  // Raw draft strings for smooth multi-digit typing (never clamp mid-keystroke; clamp onBlur)
  const [basePayDraft, setBasePayDraft] = useState<string | null>(null);
  const [currentAgeDraft, setCurrentAgeDraft] = useState<string | null>(null);
  const [targetAgeDraft, setTargetAgeDraft] = useState<string | null>(null);
  const [currentBalanceDraft, setCurrentBalanceDraft] = useState<string | null>(null);

  // 2. Age & Timeline
  const [currentAge, setCurrentAge] = useState<number>(initialPlan?.currentAge ?? 32);
  const [targetRetirementAge, setTargetRetirementAge] = useState<number>(
    initialPlan?.targetRetirementAge ?? 60
  );
  const [currentBalance, setCurrentBalance] = useState<number>(
    initialPlan?.currentBalance ?? 50000
  );
  const [annualPayRaisePct, setAnnualPayRaisePct] = useState<number>(
    initialPlan?.annualPayRaisePct ?? 2.0
  );
  const [earlySeparation, setEarlySeparation] = useState<boolean>(
    initialPlan?.earlySeparation ?? false
  );
  const [separationAge, setSeparationAge] = useState<number>(() => {
    const initAge = initialPlan?.currentAge ?? 32;
    const initRet = initialPlan?.targetRetirementAge ?? 60;
    const defaultSep = Math.max(initAge, Math.min(initAge + 10, initRet - 1));
    if (initialPlan?.separationAge !== undefined) {
      return Math.max(initAge, Math.min(initRet, initialPlan.separationAge));
    }
    return defaultSep;
  });
  const [separationAgeDraft, setSeparationAgeDraft] = useState<string | null>(null);

  const effectiveSeparationAge = Math.max(currentAge, Math.min(targetRetirementAge, separationAge));

  // 3. Contributions & Roth/Traditional Split
  const [contributionMode, setContributionMode] = useState<ContributionMode>(
    initialPlan?.contributionMode ?? 'percent'
  );
  const [contributionPct, setContributionPct] = useState<number>(
    initialPlan?.contributionPct ?? 10
  );
  const [dollarPerPayPeriod, setDollarPerPayPeriod] = useState<number>(
    initialPlan?.dollarPerPayPeriod ?? 400
  );
  const [rothSplitPct, setRothSplitPct] = useState<number>(initialPlan?.rothSplitPct ?? 50);

  // 4. Fund Allocation & Expected Return
  const [allocation, setAllocation] = useState<FundAllocation>(
    initialPlan?.allocation ?? {
      C: 80,
      S: 20,
      I: 0,
      F: 0,
      G: 0,
    }
  );
  const [returnOverridePct, setReturnOverridePct] = useState<number | null>(
    initialPlan?.returnOverridePct ?? null
  );

  // Display option
  const [showTodaysDollars, setShowTodaysDollars] = useState<boolean>(
    initialPlan?.showTodaysDollars ?? false
  );

  // V2: Max-Out Without Losing Match Pay-Period Pacing Helper state
  const [pacingOpen, setPacingOpen] = useState<boolean>(true);
  const [remainingPayPeriods, setRemainingPayPeriods] = useState<number>(
    (initialPlan?.employmentType ?? 'federal') === 'federal' ? 26 : 12
  );
  const [ytdContributed, setYtdContributed] = useState<number>(0);

  // V2: Share / Bookmark Plan button confirmation state
  const [linkCopied, setLinkCopied] = useState<boolean>(false);

  const portfolioMetrics = useMemo(
    () => computeWeightedPortfolioMetrics(allocation),
    [allocation]
  );

  const effectiveReturnPct =
    returnOverridePct !== null ? returnOverridePct : Number(portfolioMetrics.weightedReturnPct.toFixed(2));

  const hasMatch =
    employmentType === 'federal' ? federalSystem === 'fers' : milSystem === 'brs';

  const projection = useMemo(() => {
    return calculateTspProjection({
      taxYear,
      employmentType,
      hasMatch,
      annualBasePay: effectiveAnnualBasePay,
      monthlySpecialPay,
      currentAge,
      targetRetirementAge,
      currentBalance,
      annualPayRaisePct,
      contributionMode,
      contributionPct,
      dollarPerPayPeriod,
      rothSplitPct,
      expectedReturnPct: effectiveReturnPct,
      weightedExpenseRatioPct: portfolioMetrics.weightedExpenseRatioPct,
      showTodaysDollars,
      inflationRatePct: DEFAULT_INFLATION_RATE_PCT,
      earlySeparation,
      separationAge: effectiveSeparationAge,
    });
  }, [
    taxYear,
    employmentType,
    hasMatch,
    effectiveAnnualBasePay,
    monthlySpecialPay,
    currentAge,
    targetRetirementAge,
    currentBalance,
    annualPayRaisePct,
    contributionMode,
    contributionPct,
    dollarPerPayPeriod,
    rothSplitPct,
    effectiveReturnPct,
    portfolioMetrics.weightedExpenseRatioPct,
    showTodaysDollars,
    earlySeparation,
    effectiveSeparationAge,
  ]);

  const pacing = useMemo(() => {
    return calculatePayPeriodPacing({
      irsLimit: projection.irsLimitInfo.totalLimit,
      ytdContributed,
      remainingPayPeriods,
      annualBasePay: effectiveAnnualBasePay,
      totalPayPeriodsInYear: projection.payPeriodsPerYear,
    });
  }, [
    projection.irsLimitInfo.totalLimit,
    ytdContributed,
    remainingPayPeriods,
    effectiveAnnualBasePay,
    projection.payPeriodsPerYear,
  ]);

  const handleCopyPlanLink = async () => {
    const query = encodePlanToQueryString({
      taxYear,
      employmentType,
      gsGrade,
      gsStep,
      localityId,
      federalSystem,
      milGrade,
      milYos,
      milSystem,
      monthlySpecialPay,
      annualBasePay: effectiveAnnualBasePay,
      currentAge,
      targetRetirementAge,
      currentBalance,
      annualPayRaisePct,
      contributionMode,
      contributionPct,
      dollarPerPayPeriod,
      rothSplitPct,
      allocation,
      returnOverridePct,
      showTodaysDollars,
      earlySeparation,
      separationAge: effectiveSeparationAge,
    });

    const fullUrl = `${window.location.origin}${window.location.pathname}?${query}`;
    try {
      window.history.replaceState(null, '', `?${query}`);
    } catch {
      // Ignore history errors in restricted sandboxes
    }

    try {
      await navigator.clipboard.writeText(fullUrl);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = fullUrl;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
      } finally {
        document.body.removeChild(textarea);
      }
    }

    setLinkCopied(true);
    window.setTimeout(() => setLinkCopied(false), 2500);
  };

  const handleEmploymentSwitch = (nextType: EmploymentType) => {
    setEmploymentType(nextType);
    setPayOverride(null);
    setBasePayDraft(null);
    // Keep dollar/pay-period and pacing periods sensible when switching between 26 and 12 pay periods
    const nextPay =
      nextType === 'federal'
        ? lookupGsAnnualPay(gsGrade, gsStep, localityId)
        : lookupMilitaryAnnualBasicPay(milGrade, milYos);
    const nextPeriods = nextType === 'federal' ? 26 : 12;
    setRemainingPayPeriods(nextPeriods);
    setDollarPerPayPeriod(Math.round((nextPay * (contributionPct / 100)) / nextPeriods));
  };

  const handleFundChange = (code: TspFundCode, value: number) => {
    const clamped = Math.max(0, Math.min(100, Math.round(value)));
    setAllocation((prev) => ({ ...prev, [code]: clamped }));
  };

  const handleApplyPreset = (presetAlloc: FundAllocation) => {
    setAllocation({ ...presetAlloc });
    setReturnOverridePct(null);
  };

  const handleNormalizeAllocation = () => {
    const sum = portfolioMetrics.totalPct;
    if (sum <= 0) {
      setAllocation({ C: 100, S: 0, I: 0, F: 0, G: 0 });
      return;
    }
    const next: FundAllocation = { C: 0, S: 0, I: 0, F: 0, G: 0 };
    let running = 0;
    const nonZeroCodes = TSP_FUND_CODES.filter((c) => allocation[c] > 0);
    nonZeroCodes.forEach((code, idx) => {
      if (idx === nonZeroCodes.length - 1) {
        next[code] = Math.max(0, 100 - running);
      } else {
        const scaled = Math.round((allocation[code] / sum) * 100);
        next[code] = scaled;
        running += scaled;
      }
    });
    setAllocation(next);
  };

  const irsUtilizationPct =
    projection.irsLimitInfo.totalLimit > 0
      ? Math.min(100, (projection.effectiveAnnualEmployee / projection.irsLimitInfo.totalLimit) * 100)
      : 0;

  const year1Total = projection.year1TotalInflow;
  const empBarPct = year1Total > 0 ? (projection.effectiveAnnualEmployee / year1Total) * 100 : 0;
  const auto1BarPct = year1Total > 0 ? (projection.year1Match.auto1Pct / year1Total) * 100 : 0;
  const match4BarPct = year1Total > 0 ? (projection.year1Match.match4Pct / year1Total) * 100 : 0;

  const yearsRemaining = Math.max(0, targetRetirementAge - currentAge);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
      {/* LEFT COLUMN: INPUT CONTROLS */}
      <section
        aria-label="TSP Growth and Match Inputs"
        className="lg:col-span-5 bg-white border border-slate-200/90 rounded-xl divide-y divide-slate-200/80"
      >
        {/* 1. Service / Employment Type & Pay */}
        <div className="p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900">1. Pay &amp; Retirement System</h2>
            <span className="text-xs text-slate-500">
              {employmentType === 'federal' ? '26 pay periods/yr' : '12 monthly periods/yr'}
            </span>
          </div>

          {/* Employment Segmented Control */}
          <div
            role="group"
            aria-label="Service or Employment Type"
            className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg"
          >
            <button
              type="button"
              onClick={() => handleEmploymentSwitch('federal')}
              className={`px-2 sm:px-3 py-2 text-[11px] sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap truncate ${
                employmentType === 'federal'
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Federal Civilian (FERS)
            </button>
            <button
              type="button"
              onClick={() => handleEmploymentSwitch('military')}
              className={`px-2 sm:px-3 py-2 text-[11px] sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap truncate ${
                employmentType === 'military'
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Military (Active/Reserve)
            </button>
          </div>

          {employmentType === 'federal' ? (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="gs-grade" className="block text-xs font-medium text-slate-700 mb-1">
                  GS Grade
                </label>
                <select
                  id="gs-grade"
                  value={gsGrade}
                  onChange={(e) => {
                    setGsGrade(e.target.value as GsGrade);
                    setPayOverride(null);
                    setBasePayDraft(null);
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/20"
                >
                  {GS_GRADES.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="gs-step" className="block text-xs font-medium text-slate-700 mb-1">
                  Step
                </label>
                <select
                  id="gs-step"
                  value={gsStep}
                  onChange={(e) => {
                    setGsStep(Number(e.target.value) as GsStep);
                    setPayOverride(null);
                    setBasePayDraft(null);
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/20"
                >
                  {GS_STEPS.map((s) => (
                    <option key={s} value={s}>
                      Step {s}
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-span-2">
                <label htmlFor="opm-locality" className="block text-xs font-medium text-slate-700 mb-1">
                  OPM Locality Area
                </label>
                <select
                  id="opm-locality"
                  value={localityId}
                  onChange={(e) => {
                    setLocalityId(e.target.value);
                    setPayOverride(null);
                    setBasePayDraft(null);
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/20"
                >
                  {OPM_LOCALITIES.map((loc) => (
                    <option key={loc.id} value={loc.id}>
                      {loc.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-span-2">
                <label htmlFor="fed-system" className="block text-xs font-medium text-slate-700 mb-1">
                  Retirement System
                </label>
                <select
                  id="fed-system"
                  value={federalSystem}
                  onChange={(e) => setFederalSystem(e.target.value as 'fers' | 'csrs')}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/20"
                >
                  <option value="fers">FERS — Up to 5% Agency Match</option>
                  <option value="csrs">CSRS — No Agency Match</option>
                </select>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="mil-grade" className="block text-xs font-medium text-slate-700 mb-1">
                  Pay Grade
                </label>
                <select
                  id="mil-grade"
                  value={milGrade}
                  onChange={(e) => {
                    setMilGrade(e.target.value as MilitaryGrade);
                    setPayOverride(null);
                    setBasePayDraft(null);
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/20"
                >
                  {MILITARY_GRADES.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="mil-yos" className="block text-xs font-medium text-slate-700 mb-1">
                  Years of Service
                </label>
                <select
                  id="mil-yos"
                  value={milYos}
                  onChange={(e) => {
                    setMilYos(e.target.value as MilitaryYosBracket);
                    setPayOverride(null);
                    setBasePayDraft(null);
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/20"
                >
                  {MILITARY_YOS_BRACKETS.map((y) => (
                    <option key={y} value={y}>
                      {y === '<2' ? 'Under 2 yrs' : `${y} yrs`}
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-span-2">
                <label htmlFor="mil-system" className="block text-xs font-medium text-slate-700 mb-1">
                  Retirement System
                </label>
                <select
                  id="mil-system"
                  value={milSystem}
                  onChange={(e) => setMilSystem(e.target.value as 'brs' | 'legacy')}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/20"
                >
                  <option value="brs">BRS — Up to 5% Service Match</option>
                  <option value="legacy">Legacy / High-3 — No Service Match</option>
                </select>
              </div>
              <div className="col-span-2">
                <label htmlFor="mil-special-pay" className="block text-xs font-medium text-slate-700 mb-1">
                  Monthly Special / Bonus Pay (Optional)
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-slate-500">
                    $
                  </span>
                  <input
                    id="mil-special-pay"
                    type="number"
                    min={0}
                    step={50}
                    value={monthlySpecialPay}
                    onChange={(e) => setMonthlySpecialPay(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full rounded-lg border border-slate-300 bg-white pl-7 pr-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/20"
                  />
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Note: BRS automatic 1% and 4% matching contributions apply to Basic Pay only.
                </p>
              </div>
            </div>
          )}

          {/* Annual Base Pay Override Box */}
          <div className="pt-1">
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="annual-base-pay" className="block text-xs font-medium text-slate-700">
                Annual Base Pay ($)
              </label>
              {payOverride !== null && (
                <button
                  type="button"
                  onClick={() => {
                    setPayOverride(null);
                    setBasePayDraft(null);
                  }}
                  className="inline-flex items-center gap-1 text-xs font-medium text-blue-900 hover:underline"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  Reset to table ({formatCurrency(tableAnnualPay)})
                </button>
              )}
            </div>
            <div className="relative">
              <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-slate-500">
                $
              </span>
              <input
                id="annual-base-pay"
                type="number"
                min={0}
                step={500}
                value={basePayDraft ?? String(effectiveAnnualBasePay)}
                onChange={(e) => {
                  const nextText = e.target.value;
                  setBasePayDraft(nextText);
                  if (nextText.trim() === '') return;
                  const raw = Number(nextText);
                  if (Number.isFinite(raw) && raw >= 0) {
                    setPayOverride(Math.round(raw));
                  }
                }}
                onBlur={() => {
                  if (basePayDraft !== null) {
                    const trimmed = basePayDraft.trim();
                    if (trimmed === '') {
                      setPayOverride(0);
                    } else {
                      const raw = Number(trimmed);
                      if (Number.isFinite(raw)) {
                        setPayOverride(Math.max(0, Math.round(raw)));
                      }
                    }
                  }
                  setBasePayDraft(null);
                }}
                className="w-full rounded-lg border border-slate-300 bg-slate-50/60 pl-7 pr-3 py-2 text-sm font-mono font-medium tabular-nums text-slate-900 focus:bg-white focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/20"
              />
            </div>
            <p className="mt-1 text-xs text-slate-500">
              {gsPayCapped
                ? 'Auto-filled from 2026 pay tables (capped at the $195,200 EX-IV statutory limit; editable to match your LES/SF-50).'
                : 'Auto-filled from 2026 pay tables (editable to match your LES/SF-50).'}
            </p>
          </div>
        </div>

        {/* 2. Age & Timeline */}
        <div className="p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900">2. Age &amp; Timeline</h2>
            <span className="text-xs text-slate-500 tabular-nums">
              {yearsRemaining} {yearsRemaining === 1 ? 'year' : 'years'} to grow
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="current-age" className="block text-xs font-medium text-slate-700 mb-1">
                Current Age
              </label>
              <input
                id="current-age"
                type="number"
                min={18}
                max={75}
                value={currentAgeDraft ?? String(currentAge)}
                onChange={(e) => {
                  const nextText = e.target.value;
                  setCurrentAgeDraft(nextText);
                  if (nextText.trim() === '') return;
                  const raw = Number(nextText);
                  if (!Number.isFinite(raw)) return;
                  if (raw >= 18 && raw <= 75) {
                    const val = Math.floor(raw);
                    const nextTarget = Math.max(val, targetRetirementAge);
                    setCurrentAge(val);
                    if (val > targetRetirementAge) setTargetRetirementAge(nextTarget);
                    setSeparationAge((prev) => Math.max(val, Math.min(nextTarget, prev)));
                  }
                }}
                onBlur={() => {
                  if (currentAgeDraft !== null && currentAgeDraft.trim() !== '') {
                    const raw = Number(currentAgeDraft);
                    if (Number.isFinite(raw)) {
                      const val = Math.max(18, Math.min(75, Math.floor(raw)));
                      const nextTarget = Math.max(val, targetRetirementAge);
                      setCurrentAge(val);
                      if (val > targetRetirementAge) setTargetRetirementAge(nextTarget);
                      setSeparationAge((prev) => Math.max(val, Math.min(nextTarget, prev)));
                    }
                  }
                  setCurrentAgeDraft(null);
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/20"
              />
            </div>
            <div>
              <label htmlFor="retirement-age" className="block text-xs font-medium text-slate-700 mb-1">
                Target Retirement Age
              </label>
              <input
                id="retirement-age"
                type="number"
                min={Math.max(25, currentAge)}
                max={85}
                value={targetAgeDraft ?? String(targetRetirementAge)}
                onChange={(e) => {
                  const nextText = e.target.value;
                  setTargetAgeDraft(nextText);
                  if (nextText.trim() === '') return;
                  const raw = Number(nextText);
                  if (!Number.isFinite(raw)) return;
                  const minTarget = Math.max(25, currentAge);
                  if (raw >= minTarget && raw <= 85) {
                    const nextTarget = Math.floor(raw);
                    setTargetRetirementAge(nextTarget);
                    setSeparationAge((prev) => Math.max(currentAge, Math.min(nextTarget, prev)));
                  }
                }}
                onBlur={() => {
                  if (targetAgeDraft !== null && targetAgeDraft.trim() !== '') {
                    const raw = Number(targetAgeDraft);
                    if (Number.isFinite(raw)) {
                      const minTarget = Math.max(25, currentAge);
                      const nextTarget = Math.max(minTarget, Math.min(85, Math.floor(raw)));
                      setTargetRetirementAge(nextTarget);
                      setSeparationAge((prev) => Math.max(currentAge, Math.min(nextTarget, prev)));
                    }
                  }
                  setTargetAgeDraft(null);
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/20"
              />
            </div>
            <div>
              <label htmlFor="current-balance" className="block text-xs font-medium text-slate-700 mb-1">
                Current TSP Balance ($)
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-slate-500">
                  $
                </span>
                <input
                  id="current-balance"
                  type="number"
                  min={0}
                  step={1000}
                  value={currentBalanceDraft ?? String(currentBalance)}
                  onChange={(e) => {
                    const nextText = e.target.value;
                    setCurrentBalanceDraft(nextText);
                    if (nextText.trim() === '') return;
                    const raw = Number(nextText);
                    if (Number.isFinite(raw) && raw >= 0) {
                      setCurrentBalance(Math.round(raw));
                    }
                  }}
                  onBlur={() => {
                    if (currentBalanceDraft !== null) {
                      const trimmed = currentBalanceDraft.trim();
                      if (trimmed === '') {
                        setCurrentBalance(0);
                      } else {
                        const raw = Number(trimmed);
                        if (Number.isFinite(raw)) {
                          setCurrentBalance(Math.max(0, Math.round(raw)));
                        }
                      }
                    }
                    setCurrentBalanceDraft(null);
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-white pl-7 pr-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/20"
                />
              </div>
            </div>
            <div>
              <label htmlFor="pay-raise" className="block text-xs font-medium text-slate-700 mb-1">
                Expected Annual Raise (%)
              </label>
              <div className="relative">
                <input
                  id="pay-raise"
                  type="number"
                  min={0}
                  max={10}
                  step={0.5}
                  value={annualPayRaisePct}
                  onChange={(e) =>
                    setAnnualPayRaisePct(Math.max(0, Math.min(10, Number(e.target.value) || 0)))
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 pr-7 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/20"
                />
                <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-slate-500">
                  %
                </span>
              </div>
            </div>
          </div>

          {/* Optional Early Separation / Stop Contributing Early Toggle */}
          <div className="pt-3 border-t border-slate-100 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <label
                htmlFor="early-separation-switch"
                className="text-xs font-medium text-slate-700 cursor-pointer select-none"
              >
                Leaving Federal / Military Service Early?
              </label>
              <button
                id="early-separation-switch"
                type="button"
                role="switch"
                aria-checked={earlySeparation}
                onClick={() => {
                  setEarlySeparation((prev) => {
                    const next = !prev;
                    if (next) {
                      const defaultSep = Math.max(
                        currentAge,
                        Math.min(currentAge + 10, targetRetirementAge - 1)
                      );
                      setSeparationAge(defaultSep);
                      setSeparationAgeDraft(null);
                    }
                    return next;
                  });
                }}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 ${
                  earlySeparation ? 'bg-blue-900' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 rounded-full bg-white shadow-xs transition-transform ${
                    earlySeparation ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            {earlySeparation && (
              <div className="rounded-lg bg-slate-50 border border-slate-200/80 p-3.5 space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <label
                    htmlFor="separation-age"
                    className="text-xs font-medium text-slate-700"
                  >
                    Age When Contributions Stop (Separation Age)
                  </label>
                  <input
                    id="separation-age"
                    type="number"
                    min={currentAge}
                    max={targetRetirementAge}
                    value={separationAgeDraft ?? String(effectiveSeparationAge)}
                    onChange={(e) => {
                      const nextText = e.target.value;
                      setSeparationAgeDraft(nextText);
                      if (nextText.trim() === '') return;
                      const raw = Number(nextText);
                      if (!Number.isFinite(raw)) return;
                      if (raw >= currentAge && raw <= targetRetirementAge) {
                        setSeparationAge(Math.floor(raw));
                      }
                    }}
                    onBlur={() => {
                      if (separationAgeDraft !== null && separationAgeDraft.trim() !== '') {
                        const raw = Number(separationAgeDraft);
                        if (Number.isFinite(raw)) {
                          setSeparationAge(
                            Math.max(currentAge, Math.min(targetRetirementAge, Math.floor(raw)))
                          );
                        }
                      }
                      setSeparationAgeDraft(null);
                    }}
                    className="w-24 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-mono font-semibold tabular-nums text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/20"
                  />
                </div>
                <p className="text-xs leading-relaxed text-slate-500">
                  Employee contributions and agency/BRS matching stop at this age; your balance
                  continues compounding until your Target Retirement Age.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* 3. Contributions & Roth/Traditional Split */}
        <div className="p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900">3. Contributions &amp; Tax Mix</h2>
            <div
              role="group"
              aria-label="Contribution Input Mode"
              className="inline-flex p-0.5 bg-slate-100 rounded-md self-start sm:self-auto"
            >
              <button
                type="button"
                onClick={() => setContributionMode('percent')}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  contributionMode === 'percent'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                % of Pay
              </button>
              <button
                type="button"
                onClick={() => {
                  setContributionMode('dollar');
                  setDollarPerPayPeriod(
                    Math.round(
                      (effectiveAnnualBasePay * (contributionPct / 100)) /
                        projection.payPeriodsPerYear
                    )
                  );
                }}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  contributionMode === 'dollar'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                $ / Period
              </button>
            </div>
          </div>

          {contributionMode === 'percent' ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="contrib-pct" className="text-xs font-medium text-slate-700">
                  Employee Contribution Rate
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    id="contrib-pct"
                    type="number"
                    min={0}
                    max={60}
                    step={1}
                    value={contributionPct}
                    onChange={(e) =>
                      setContributionPct(Math.max(0, Math.min(60, Number(e.target.value) || 0)))
                    }
                    className="w-16 rounded-md border border-slate-300 px-2 py-1 text-right text-sm font-mono font-semibold tabular-nums text-slate-900 focus:border-blue-900 focus:outline-none"
                  />
                  <span className="text-sm font-medium text-slate-600">%</span>
                </div>
              </div>
              <input
                aria-label="Employee Contribution Rate Slider"
                type="range"
                min={0}
                max={45}
                step={1}
                value={Math.min(45, contributionPct)}
                onChange={(e) => setContributionPct(Number(e.target.value))}
                className="w-full tsp-slider"
              />
              <div className="flex justify-between text-xs text-slate-500 tabular-nums">
                <span>0%</span>
                <span className="text-emerald-700 font-medium">5% (Full Match)</span>
                <span>25%</span>
                <span>45%</span>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="contrib-dollar" className="text-xs font-medium text-slate-700">
                  Contribution per {employmentType === 'federal' ? 'Biweekly Pay Period' : 'Month'}
                </label>
                <span className="text-xs text-slate-500 tabular-nums">
                  × {projection.payPeriodsPerYear} / yr
                </span>
              </div>
              <div className="relative">
                <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-slate-500">
                  $
                </span>
                <input
                  id="contrib-dollar"
                  type="number"
                  min={0}
                  step={25}
                  value={dollarPerPayPeriod}
                  onChange={(e) =>
                    setDollarPerPayPeriod(Math.max(0, Number(e.target.value) || 0))
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white pl-7 pr-3 py-2 text-sm font-mono font-medium tabular-nums text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/20"
                />
              </div>
            </div>
          )}

          {/* Automatic IRS Limit Guardrail */}
          <div className="rounded-lg bg-slate-50 border border-slate-200/80 p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-medium text-slate-700">
                {taxYear} IRS Elective Limit
                {projection.irsLimitInfo.isSuperCatchUpEligible
                  ? ' (Ages 60–63 Super Catch-Up)'
                  : projection.irsLimitInfo.isCatchUpEligible
                    ? ' (Age 50+ Catch-Up)'
                    : ' (Under Age 50)'}
              </span>
              <span className="font-mono font-semibold tabular-nums text-slate-900">
                {formatCurrency(projection.effectiveAnnualEmployee)} /{' '}
                {formatCurrency(projection.irsLimitInfo.totalLimit)}
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-200 ${
                  projection.exceedsIrsCap ? 'bg-amber-500' : 'bg-blue-900'
                }`}
                style={{ width: `${irsUtilizationPct}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-xs text-slate-500 tabular-nums">
              <span>
                To max evenly:{' '}
                <strong className="font-mono text-slate-800">
                  {formatCurrency(projection.exactPerPayPeriodToMax, true)}
                </strong>
                /{employmentType === 'federal' ? 'pay period' : 'mo'}
              </span>
              <span>{Math.round(irsUtilizationPct)}% of cap</span>
            </div>
          </div>

          {projection.exceedsIrsCap && (
            <div
              role="alert"
              className="rounded-lg border border-amber-300 bg-amber-50 p-3.5 flex items-start gap-2.5 text-amber-950"
            >
              <AlertTriangle
                className="w-4 h-4 text-amber-600 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div className="text-xs leading-relaxed space-y-1">
                <p className="font-semibold">
                  You would hit the IRS cap early—spread contributions across all pay periods so you
                  don&apos;t lose agency/BRS matching!
                </p>
                <p className="text-amber-900/90 tabular-nums">
                  Your setting requests {formatCurrency(projection.requestedAnnualEmployee)}/yr, so
                  the model caps annual deferrals at{' '}
                  <strong>{formatCurrency(projection.irsLimitInfo.totalLimit)}</strong>. Set{' '}
                  <strong className="font-mono">
                    {formatCurrency(Math.ceil(projection.exactPerPayPeriodToMax))}
                  </strong>{' '}
                  per {employmentType === 'federal' ? 'pay period (26/yr)' : 'month (12/yr)'} to
                  capture every matching paycheck.
                </p>
              </div>
            </div>
          )}

          {projection.triggersMandatoryRothCatchUp && (
            <div className="rounded-lg border border-blue-200 bg-blue-50/70 p-3 flex items-start gap-2 text-blue-950">
              <Info className="w-4 h-4 text-blue-800 shrink-0 mt-0.5" aria-hidden="true" />
              <p className="text-xs leading-relaxed">
                <strong>SECURE 2.0 ({taxYear} Rule):</strong> Because you are 50+ with annual wages
                above {formatCurrency(projection.irsLimitInfo.mandatoryRothCatchUpThreshold)},
                catch-up deferrals above {formatCurrency(projection.irsLimitInfo.baseLimit)} must go
                to <strong>Roth TSP</strong>. Reflected automatically in your split.
              </p>
            </div>
          )}

          {/* Roth vs Traditional Split Slider */}
          <div className="pt-1 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="roth-split" className="font-medium text-slate-700">
                Roth vs. Traditional Split
              </label>
              <span className="font-mono font-medium tabular-nums text-slate-800">
                {rothSplitPct}% Roth · {100 - rothSplitPct}% Trad
              </span>
            </div>
            <input
              id="roth-split"
              type="range"
              min={0}
              max={100}
              step={5}
              value={rothSplitPct}
              onChange={(e) => setRothSplitPct(Number(e.target.value))}
              className="w-full tsp-slider tsp-slider-emerald"
            />
            <div className="flex justify-between text-xs text-slate-500">
              <span>100% Traditional</span>
              <span>50 / 50</span>
              <span>100% Roth</span>
            </div>
          </div>
        </div>

        {/* 4. Fund Allocation */}
        <div className="p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900">4. Core TSP Fund Mix</h2>
            <span
              className={`text-xs font-mono font-semibold tabular-nums ${
                portfolioMetrics.totalPct === 100 ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              Total: {portfolioMetrics.totalPct}%
            </span>
          </div>

          {/* Preset Buttons */}
          <div className="flex flex-wrap gap-1.5">
            {ALLOCATION_PRESETS.map((preset) => {
              const isActive = TSP_FUND_CODES.every(
                (code) => allocation[code] === preset.allocation[code]
              );
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleApplyPreset(preset.allocation)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-blue-900 text-white border-blue-900'
                      : 'bg-white text-slate-700 border-slate-300 hover:border-slate-400 hover:bg-slate-50'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          {portfolioMetrics.totalPct !== 100 && (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              <span>Allocation sums to {portfolioMetrics.totalPct}% (must equal 100%).</span>
              <button
                type="button"
                onClick={handleNormalizeAllocation}
                className="font-semibold underline hover:text-amber-950 whitespace-nowrap"
              >
                Normalize to 100%
              </button>
            </div>
          )}

          {/* Individual Fund Sliders */}
          <div className="space-y-3">
            {TSP_FUND_CODES.map((code) => {
              const fund = TSP_FUNDS[code];
              return (
                <div key={code} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <label htmlFor={`fund-${code}`} className="text-slate-700 font-medium">
                      {fund.name}{' '}
                      <span className="text-slate-500 font-normal">
                        ({fund.subtitle} · {fund.defaultReturnPct.toFixed(1)}% /{' '}
                        {fund.expenseRatioPct.toFixed(3)}% ER)
                      </span>
                    </label>
                    <div className="flex items-center gap-1 shrink-0">
                      <input
                        id={`fund-${code}`}
                        type="number"
                        min={0}
                        max={100}
                        value={allocation[code]}
                        onChange={(e) => handleFundChange(code, Number(e.target.value) || 0)}
                        className="w-14 rounded border border-slate-300 px-1.5 py-0.5 text-right text-xs font-mono font-medium tabular-nums text-slate-900 focus:border-blue-900 focus:outline-none"
                      />
                      <span className="text-slate-500">%</span>
                    </div>
                  </div>
                  <input
                    aria-label={`${fund.name} allocation slider`}
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={allocation[code]}
                    onChange={(e) => handleFundChange(code, Number(e.target.value))}
                    className="w-full tsp-slider"
                  />
                </div>
              );
            })}
          </div>

          {/* Weighted Expected Return Override */}
          <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div>
              <label htmlFor="expected-return-override" className="block text-xs font-medium text-slate-700">
                Weighted Expected Return (%/yr)
              </label>
              <span className="text-xs text-slate-500 tabular-nums">
                Avg expense ratio: {portfolioMetrics.weightedExpenseRatioPct.toFixed(3)}%
                {returnOverridePct !== null && (
                  <>
                    {' '}
                    ·{' '}
                    <button
                      type="button"
                      onClick={() => setReturnOverridePct(null)}
                      className="text-blue-900 font-medium hover:underline"
                    >
                      Use blend ({portfolioMetrics.weightedReturnPct.toFixed(2)}%)
                    </button>
                  </>
                )}
              </span>
            </div>
            <div className="relative w-24">
              <input
                id="expected-return-override"
                type="number"
                min={0}
                max={20}
                step={0.25}
                value={effectiveReturnPct}
                onChange={(e) =>
                  setReturnOverridePct(Math.max(0, Math.min(20, Number(e.target.value) || 0)))
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 pr-6 py-1.5 text-right text-sm font-mono font-semibold tabular-nums text-slate-900 focus:border-blue-900 focus:outline-none"
              />
              <span className="pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-xs text-slate-500">
                %
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* RIGHT COLUMN: LIVE RESULTS */}
      <section
        id="growth-results-section"
        aria-label="TSP Projection Results"
        className="lg:col-span-7 space-y-6 scroll-mt-4"
      >
        {/* Display Controls Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Projected Retirement Outlook (Age {targetRetirementAge})
            </h2>
            <p className="text-xs text-slate-500">
              {showTodaysDollars
                ? `Adjusted for ${DEFAULT_INFLATION_RATE_PCT}% annual inflation (Today's purchasing power)`
                : 'Nominal future dollars before inflation'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleCopyPlanLink}
              data-testid="copy-plan-link-btn"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-900 ${
                linkCopied
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                  : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              {linkCopied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                  <span>Link copied!</span>
                </>
              ) : (
                <>
                  <Link2 className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                  <span>Copy Plan Link</span>
                </>
              )}
            </button>

            <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
              <span className="text-xs font-medium text-slate-700 whitespace-nowrap">
                Show in Today&apos;s Dollars
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={showTodaysDollars}
                aria-label="Show in Today's Dollars (2.5% inflation adjustment)"
                onClick={() => setShowTodaysDollars((v) => !v)}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-900 focus-visible:ring-offset-2 ${
                  showTodaysDollars ? 'bg-blue-900' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 rounded-full bg-white shadow-xs transition-transform ${
                    showTodaysDollars ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </label>
          </div>
        </div>

        {/* 4 Summary KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* KPI 1: Projected Balance */}
          <div className="bg-white border border-slate-200/90 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500">
              Projected Balance at Age {targetRetirementAge}
            </p>
            <p
              data-testid="kpi-projected-balance"
              className="mt-1.5 text-2xl sm:text-3xl font-bold font-mono tabular-nums tracking-tight text-slate-900"
            >
              {formatCurrency(projection.projectedBalance)}
            </p>
            <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
              {formatCurrency(projection.totalInvestmentGrowth)} investment growth over{' '}
              {yearsRemaining} yrs
            </p>
          </div>

          {/* KPI 2: Monthly Income at 4% SWR */}
          <div className="bg-white border border-slate-200/90 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500">
              Est. Monthly Income (4% Rule)
            </p>
            <p
              data-testid="kpi-monthly-income"
              className="mt-1.5 text-2xl sm:text-3xl font-bold font-mono tabular-nums tracking-tight text-blue-900"
            >
              {formatCurrency(projection.estimatedMonthlyIncome)}
              <span className="text-sm font-normal text-slate-500">/mo</span>
            </p>
            <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
              {formatCurrency(projection.estimatedMonthlyIncome * 12)}/yr sustainable withdrawal
            </p>
          </div>

          {/* KPI 3: Total Agency/BRS Match */}
          <div className="bg-white border border-slate-200/90 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500">
              Total {employmentType === 'federal' ? 'Agency (FERS)' : 'Service (BRS)'} Match Earned
            </p>
            <p
              data-testid="kpi-total-match"
              className={`mt-1.5 text-2xl sm:text-3xl font-bold font-mono tabular-nums tracking-tight ${
                hasMatch ? 'text-emerald-600' : 'text-slate-400'
              }`}
            >
              {formatCurrency(projection.totalAgencyMatchEarned)}
            </p>
            <p className="mt-1.5 text-xs text-slate-500">
              {!hasMatch
                ? 'No matching under CSRS / Legacy High-3'
                : earlySeparation && effectiveSeparationAge <= currentAge
                  ? `Contributions stopped at Age ${effectiveSeparationAge} ($0 future match)`
                  : earlySeparation && effectiveSeparationAge < targetRetirementAge
                    ? `Earned through Age ${effectiveSeparationAge} (${projection.year1Match.effectiveMatchPct.toFixed(1)}% of Year-1 base pay)`
                    : `Free employer contributions (${projection.year1Match.effectiveMatchPct.toFixed(1)}% of Year-1 base pay)`}
            </p>
          </div>

          {/* KPI 4: Roth vs Traditional Split */}
          <div className="bg-white border border-slate-200/90 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500">
              Roth (Tax-Free) vs. Traditional Split
            </p>
            <div className="mt-1.5 flex items-baseline justify-between gap-2 font-mono tabular-nums">
              <div>
                <span className="text-lg font-bold text-emerald-700">
                  {formatCompactCurrency(projection.finalRothBalance)}
                </span>
                <span className="ml-1 text-xs text-slate-500">
                  Roth ({Math.round(projection.rothSharePct)}%)
                </span>
              </div>
              <div className="text-right">
                <span className="text-lg font-bold text-slate-800">
                  {formatCompactCurrency(projection.finalTraditionalBalance)}
                </span>
                <span className="ml-1 text-xs text-slate-500">
                  Trad ({Math.round(projection.traditionalSharePct)}%)
                </span>
              </div>
            </div>
            <div className="mt-2 h-2 w-full rounded-full bg-slate-200 overflow-hidden flex">
              <div
                className="bg-emerald-600 h-full transition-all duration-200"
                style={{ width: `${projection.rothSharePct}%` }}
              />
              <div
                className="bg-slate-700 h-full transition-all duration-200"
                style={{ width: `${projection.traditionalSharePct}%` }}
              />
            </div>
            <p className="mt-1.5 text-xs text-slate-500">
              Agency/BRS match always accrues in Traditional TSP
            </p>
          </div>
        </div>

        {/* Stacked Growth AreaChart */}
        <div className="bg-white border border-slate-200/90 rounded-xl p-5 sm:p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Year-by-Year TSP Growth Breakdown
              </h3>
              <p className="text-xs text-slate-500">
                Compounded monthly at {effectiveReturnPct.toFixed(2)}% gross ({(
                  effectiveReturnPct - portfolioMetrics.weightedExpenseRatioPct
                ).toFixed(2)}% net of ER)
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs font-mono tabular-nums text-slate-500">
              <span>
                Age {currentAge} → {targetRetirementAge}
              </span>
              {earlySeparation && (
                <span className="text-amber-700 font-sans font-medium">
                  · Contributions stop at Age {effectiveSeparationAge}
                </span>
              )}
            </div>
          </div>

          <div className="h-[320px] sm:h-[340px] w-full" data-testid="growth-chart-container">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={projection.yearlyData}
                margin={{ top: 16, right: 12, left: 4, bottom: 4 }}
              >
                <defs>
                  <linearGradient id="gradGrowth" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#059669" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="#059669" stopOpacity={0.08} />
                  </linearGradient>
                  <linearGradient id="gradMatch" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.48} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0.18} />
                  </linearGradient>
                  <linearGradient id="gradEmp" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#1e3a8a" stopOpacity={0.45} />
                    <stop offset="95%" stopColor="#1e3a8a" stopOpacity={0.18} />
                  </linearGradient>
                  <linearGradient id="gradStart" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#475569" stopOpacity={0.42} />
                    <stop offset="95%" stopColor="#475569" stopOpacity={0.18} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="age"
                  tick={{ fontSize: 12, fill: '#64748b' }}
                  tickLine={false}
                  axisLine={{ stroke: '#cbd5e1' }}
                  tickFormatter={(age) => `Age ${age}`}
                  minTickGap={28}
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
                      <div className="rounded-lg border border-slate-200 bg-white/95 backdrop-blur-xs p-3 shadow-md text-xs space-y-1.5 min-w-[210px]">
                        <div className="flex items-center justify-between font-semibold text-slate-900 border-b border-slate-100 pb-1">
                          <span>Age {label}</span>
                          <span className="font-mono tabular-nums">
                            {formatCurrency(row.totalBalance)}
                          </span>
                        </div>
                        <div className="space-y-1 font-mono tabular-nums">
                          <div className="flex justify-between gap-4">
                            <span className="font-sans text-slate-600">Starting Balance</span>
                            <span className="text-slate-900">
                              {formatCurrency(row.startingBalance)}
                            </span>
                          </div>
                          <div className="flex justify-between gap-4">
                            <span className="font-sans text-blue-900">Your Contributions</span>
                            <span className="text-slate-900">
                              {formatCurrency(row.employeeContributions)}
                            </span>
                          </div>
                          <div className="flex justify-between gap-4">
                            <span className="font-sans text-emerald-700">Agency / BRS Match</span>
                            <span className="text-emerald-700">
                              {formatCurrency(row.agencyMatch)}
                            </span>
                          </div>
                          <div className="flex justify-between gap-4">
                            <span className="font-sans text-emerald-600">Investment Growth</span>
                            <span className="text-slate-900">
                              {formatCurrency(row.investmentGrowth)}
                            </span>
                          </div>
                        </div>
                        {earlySeparation && Number(label) >= effectiveSeparationAge && (
                          <p className="pt-1.5 border-t border-slate-100 text-[11px] font-medium text-amber-700">
                            {Number(label) === effectiveSeparationAge
                              ? `Contributions & match stop at Age ${effectiveSeparationAge}`
                              : 'Compounding only ($0 new contributions)'}
                          </p>
                        )}
                      </div>
                    );
                  }}
                />
                <Legend
                  wrapperStyle={{ fontSize: '12px', paddingTop: '12px' }}
                  iconType="square"
                />
                <Area
                  type="monotone"
                  dataKey="startingBalance"
                  name="Starting Balance"
                  stackId="1"
                  stroke="#475569"
                  strokeWidth={1.5}
                  fill="url(#gradStart)"
                />
                <Area
                  type="monotone"
                  dataKey="employeeContributions"
                  name="Your Contributions"
                  stackId="1"
                  stroke="#1e3a8a"
                  strokeWidth={1.5}
                  fill="url(#gradEmp)"
                />
                <Area
                  type="monotone"
                  dataKey="agencyMatch"
                  name="Agency / BRS Match"
                  stackId="1"
                  stroke="#10b981"
                  strokeWidth={1.5}
                  fill="url(#gradMatch)"
                />
                <Area
                  type="monotone"
                  dataKey="investmentGrowth"
                  name="Investment Growth"
                  stackId="1"
                  stroke="#059669"
                  strokeWidth={2}
                  fill="url(#gradGrowth)"
                />
                {earlySeparation && (
                  <ReferenceLine
                    x={effectiveSeparationAge}
                    stroke="#d97706"
                    strokeDasharray="4 4"
                    strokeWidth={1.5}
                    label={{
                      value: 'Contributions Stop',
                      position:
                        yearsRemaining > 0 &&
                        (effectiveSeparationAge - currentAge) / yearsRemaining > 0.65
                          ? 'insideTopLeft'
                          : 'insideTopRight',
                      fill: '#92400e',
                      fontSize: 11,
                      fontWeight: 600,
                      offset: 6,
                    }}
                  />
                )}
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Annual Contribution Breakdown Bar */}
        <div className="bg-white border border-slate-200/90 rounded-xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Year-1 Annual Contribution Breakdown
              </h3>
              <p className="text-xs text-slate-500">
                Your Contribution + 1% Auto + Up to 4% Match = Total Annual Inflow
              </p>
            </div>
            <div className="text-right">
              <span className="text-xs text-slate-500 block">Total Annual Inflow</span>
              <span className="text-lg font-bold font-mono tabular-nums text-slate-900">
                {formatCurrency(projection.year1TotalInflow)}/yr
              </span>
            </div>
          </div>

          {/* Stacked Bar */}
          <div className="h-4 w-full rounded-full bg-slate-100 overflow-hidden flex">
            <div
              className="bg-blue-900 h-full transition-all duration-200"
              style={{ width: `${empBarPct}%` }}
              title={`Your Contribution: ${formatCurrency(projection.effectiveAnnualEmployee)}`}
            />
            {projection.year1Match.auto1Pct > 0 && (
              <div
                className="bg-emerald-400 h-full transition-all duration-200"
                style={{ width: `${auto1BarPct}%` }}
                title={`1% Auto: ${formatCurrency(projection.year1Match.auto1Pct)}`}
              />
            )}
            {projection.year1Match.match4Pct > 0 && (
              <div
                className="bg-emerald-600 h-full transition-all duration-200"
                style={{ width: `${match4BarPct}%` }}
                title={`Up to 4% Match: ${formatCurrency(projection.year1Match.match4Pct)}`}
              />
            )}
          </div>

          {/* Itemized Breakdown Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
            <div className="border-t-2 border-blue-900 pt-2">
              <p className="text-xs text-slate-500">Your Contribution</p>
              <p className="mt-0.5 text-sm font-semibold font-mono tabular-nums text-slate-900">
                {formatCurrency(projection.effectiveAnnualEmployee)}/yr
              </p>
            </div>
            <div className="border-t-2 border-emerald-400 pt-2">
              <p className="text-xs text-slate-500">1% Automatic</p>
              <p className="mt-0.5 text-sm font-semibold font-mono tabular-nums text-emerald-700">
                {formatCurrency(projection.year1Match.auto1Pct)}/yr
              </p>
            </div>
            <div className="border-t-2 border-emerald-600 pt-2">
              <p className="text-xs text-slate-500">Up to 4% Match</p>
              <p className="mt-0.5 text-sm font-semibold font-mono tabular-nums text-emerald-700">
                {formatCurrency(projection.year1Match.match4Pct)}/yr
              </p>
            </div>
            <div className="border-t-2 border-slate-900 pt-2">
              <p className="text-xs text-slate-500">Total Inflow</p>
              <p className="mt-0.5 text-sm font-semibold font-mono tabular-nums text-slate-900">
                {formatCurrency(projection.year1TotalInflow)}/yr
              </p>
            </div>
          </div>
        </div>

        {/* V2: Max-Out Without Losing Match Pay-Period Pacing Helper */}
        <div
          data-testid="pacing-helper-card"
          className="bg-white border border-slate-200/90 rounded-xl overflow-hidden"
        >
          <button
            type="button"
            aria-expanded={pacingOpen}
            aria-controls="pacing-helper-panel"
            onClick={() => setPacingOpen((v) => !v)}
            className="w-full flex items-center justify-between gap-4 px-5 sm:px-6 py-4 text-left hover:bg-slate-50/70 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-900"
          >
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Max-Out Without Losing Match — Pay-Period Pacing Helper
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Target your exact {taxYear} IRS cap ({formatCurrency(projection.irsLimitInfo.totalLimit)}) on the final paycheck to protect your 5%{' '}
                {employmentType === 'federal' ? 'FERS' : 'BRS'} match.
              </p>
            </div>
            <ChevronDown
              className={`w-4 h-4 text-slate-500 shrink-0 transition-transform duration-200 ${
                pacingOpen ? 'rotate-180 text-blue-900' : ''
              }`}
              aria-hidden="true"
            />
          </button>

          {pacingOpen && (
            <div
              id="pacing-helper-panel"
              className="px-5 sm:px-6 pb-5 pt-1 border-t border-slate-100 space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3">
                <div>
                  <label
                    htmlFor="pacing-remaining-periods"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Remaining Pay Periods in {taxYear}
                  </label>
                  <input
                    id="pacing-remaining-periods"
                    type="number"
                    min={1}
                    max={employmentType === 'federal' ? 27 : 12}
                    value={remainingPayPeriods}
                    onChange={(e) => {
                      const maxP = employmentType === 'federal' ? 27 : 12;
                      setRemainingPayPeriods(
                        Math.max(1, Math.min(maxP, Number(e.target.value) || 1))
                      );
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/20"
                  />
                  <p className="mt-1 text-[11px] text-slate-500">
                    Defaults to {employmentType === 'federal' ? '26 biweekly (FERS)' : '12 monthly (Military)'}.
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="pacing-ytd-contributed"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Amount Already Contributed YTD ($)
                  </label>
                  <div className="relative">
                    <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-slate-500">
                      $
                    </span>
                    <input
                      id="pacing-ytd-contributed"
                      type="number"
                      min={0}
                      step={250}
                      value={ytdContributed}
                      onChange={(e) =>
                        setYtdContributed(Math.max(0, Number(e.target.value) || 0))
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white pl-7 pr-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/20"
                    />
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500 tabular-nums">
                    Remaining IRS cap room: {formatCurrency(pacing.remainingRoom)}
                  </p>
                </div>
              </div>

              {pacing.alreadyMaxed ? (
                <div className="rounded-lg border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950">
                  <strong>Already at {taxYear} IRS Cap:</strong> Your YTD contributions have
                  reached {formatCurrency(projection.irsLimitInfo.totalLimit)}. Further payroll
                  deferrals will stop, and any remaining paychecks will receive only the 1%
                  automatic contribution (not the 4% match).
                </div>
              ) : (
                <div className="rounded-lg bg-slate-50 border border-slate-200/90 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-slate-600">
                      Target Per-{employmentType === 'federal' ? 'Pay-Period' : 'Month'} Election
                    </p>
                    <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                      <span
                        data-testid="pacing-exact-dollar"
                        className="text-2xl font-bold font-mono tabular-nums text-blue-900"
                      >
                        {formatCurrency(pacing.exactPerPayPeriodDollar, true)}
                      </span>
                      <span
                        data-testid="pacing-pct-base"
                        className="text-xs font-mono font-semibold tabular-nums text-emerald-700"
                      >
                        ({pacing.pctOfBasePay.toFixed(1)}% of base pay)
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 tabular-nums">
                      Whole-dollar payroll election:{' '}
                      <strong className="font-mono text-slate-800">
                        {formatCurrency(pacing.recommendedWholeDollar)}
                      </strong>
                      /{employmentType === 'federal' ? 'paycheck' : 'mo'} across{' '}
                      {remainingPayPeriods} remaining{' '}
                      {remainingPayPeriods === 1 ? 'period' : 'periods'}.
                      {pacing.exceedsPeriodBasePay && (
                        <span className="text-amber-700 font-medium">
                          {' '}
                          (Exceeds single-period base pay.)
                        </span>
                      )}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setContributionMode('dollar');
                      setDollarPerPayPeriod(pacing.recommendedWholeDollar);
                    }}
                    className="px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 self-start sm:self-center"
                  >
                    Apply {formatCurrency(pacing.recommendedWholeDollar)}/period
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Mobile-Only Sticky Live Results Bar */}
      <div
        data-testid="mobile-sticky-growth-bar"
        className="fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur border-t border-slate-200 px-4 py-2.5 shadow-lg lg:hidden"
      >
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="min-w-0">
              <p className="text-[10px] font-medium uppercase tracking-wide text-slate-500 truncate">
                Projected Balance
              </p>
              <p
                data-testid="mobile-sticky-balance"
                className="text-sm font-bold font-mono tabular-nums text-slate-900"
              >
                {formatCompactCurrency(projection.projectedBalance)}
              </p>
            </div>
            <div className="h-7 w-px bg-slate-200 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-[10px] font-medium uppercase tracking-wide text-slate-500 truncate">
                Est. Monthly (4%)
              </p>
              <p
                data-testid="mobile-sticky-monthly"
                className="text-sm font-bold font-mono tabular-nums text-blue-900"
              >
                {formatCurrency(projection.estimatedMonthlyIncome)}/mo
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              document
                .getElementById('growth-results-section')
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
