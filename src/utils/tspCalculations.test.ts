import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateAnnualAgencyMatch,
  calculateMfwComparison,
  calculateTspProjection,
  computeWeightedPortfolioMetrics,
  getIrsLimitForAge,
} from './tspCalculations';
import { lookupGsAnnualPay, lookupMilitaryAnnualBasicPay } from '../data/tspData';

test('2027 and 2026 IRS age-based limits match statutory values', () => {
  const under50_2027 = getIrsLimitForAge(35, 2027);
  assert.equal(under50_2027.totalLimit, 25500);
  assert.equal(under50_2027.catchUpLimit, 0);

  const age55_2027 = getIrsLimitForAge(55, 2027);
  assert.equal(age55_2027.totalLimit, 34000);
  assert.equal(age55_2027.catchUpLimit, 8500);

  const age61_2027 = getIrsLimitForAge(61, 2027);
  assert.equal(age61_2027.totalLimit, 37250);
  assert.equal(age61_2027.catchUpLimit, 11750);
  assert.equal(age61_2027.isSuperCatchUpEligible, true);

  const age64_2027 = getIrsLimitForAge(64, 2027);
  assert.equal(age64_2027.totalLimit, 34000);
  assert.equal(age64_2027.isSuperCatchUpEligible, false);

  const age62_2026 = getIrsLimitForAge(62, 2026);
  assert.equal(age62_2026.totalLimit, 35750);
  assert.equal(age62_2026.baseLimit, 24500);
});

test('FERS and BRS 5% agency match formula calculates tiers accurately', () => {
  const pay = 100000;

  // 0% employee contribution -> 1% auto only
  const m0 = calculateAnnualAgencyMatch(pay, 0, true);
  assert.equal(m0.auto1Pct, 1000);
  assert.equal(m0.match4Pct, 0);
  assert.equal(m0.totalMatch, 1000);

  // 3% employee contribution -> 1% auto + 3% match = 4%
  const m3 = calculateAnnualAgencyMatch(pay, 3000, true);
  assert.equal(m3.match4Pct, 3000);
  assert.equal(m3.totalMatch, 4000);

  // 4% employee contribution -> 1% auto + 3.5% match = 4.5%
  const m4 = calculateAnnualAgencyMatch(pay, 4000, true);
  assert.equal(m4.match4Pct, 3500);
  assert.equal(m4.totalMatch, 4500);

  // 5% or higher -> capped at 1% auto + 4% match = 5%
  const m10 = calculateAnnualAgencyMatch(pay, 10000, true);
  assert.equal(m10.auto1Pct, 1000);
  assert.equal(m10.match4Pct, 4000);
  assert.equal(m10.totalMatch, 5000);

  // CSRS / Legacy High-3 -> no match
  const noMatch = calculateAnnualAgencyMatch(pay, 10000, false);
  assert.equal(noMatch.totalMatch, 0);
});

test('GS and Military pay lookups return realistic values', () => {
  const gs12Step4Rus = lookupGsAnnualPay('GS-12', 4, 'rus');
  assert.ok(gs12Step4Rus > 95000 && gs12Step4Rus < 105000);

  const gs12Step4Sf = lookupGsAnnualPay('GS-12', 4, 'sf');
  assert.ok(gs12Step4Sf > gs12Step4Rus);

  const e6Yos10 = lookupMilitaryAnnualBasicPay('E-6', '10');
  assert.ok(e6Yos10 > 50000 && e6Yos10 < 65000);
});

test('IRS cap guardrail caps employee contributions and flags early-cap risk & SECURE 2.0 Roth catch-up', () => {
  const res = calculateTspProjection({
    taxYear: 2027,
    employmentType: 'federal',
    hasMatch: true,
    annualBasePay: 180000,
    monthlySpecialPay: 0,
    currentAge: 52,
    targetRetirementAge: 62,
    currentBalance: 100000,
    annualPayRaisePct: 2,
    contributionMode: 'percent',
    contributionPct: 25, // $45,000 requested > $34,000 cap
    dollarPerPayPeriod: 981,
    rothSplitPct: 0, // Even at 0% Roth, SECURE 2.0 forces catch-up into Roth
    expectedReturnPct: 8.5,
    weightedExpenseRatioPct: 0.04,
    showTodaysDollars: false,
  });

  assert.equal(res.exceedsIrsCap, true);
  assert.equal(res.effectiveAnnualEmployee, 34000);
  assert.equal(res.triggersMandatoryRothCatchUp, true);
  assert.ok(res.finalRothBalance > 0, 'Mandatory Roth catch-up must accumulate Roth balance');
  assert.ok(res.exactPerPayPeriodToMax > 1300 && res.exactPerPayPeriodToMax < 1315);
});

test('Today Dollars inflation toggle discounts projected balance cleanly', () => {
  const baseInput = {
    taxYear: 2027 as const,
    employmentType: 'federal' as const,
    hasMatch: true,
    annualBasePay: 100000,
    monthlySpecialPay: 0,
    currentAge: 32,
    targetRetirementAge: 60,
    currentBalance: 50000,
    annualPayRaisePct: 2,
    contributionMode: 'percent' as const,
    contributionPct: 10,
    dollarPerPayPeriod: 400,
    rothSplitPct: 50,
    expectedReturnPct: 9.0,
    weightedExpenseRatioPct: 0.04,
  };

  const nominal = calculateTspProjection({ ...baseInput, showTodaysDollars: false });
  const real = calculateTspProjection({ ...baseInput, showTodaysDollars: true });

  assert.ok(real.projectedBalance < nominal.projectedBalance);
  const expectedRatio = 1 / Math.pow(1.025, 28);
  const actualRatio = real.projectedBalance / nominal.projectedBalance;
  assert.ok(Math.abs(actualRatio - expectedRatio) < 0.005);
});

test('Weighted portfolio metrics compute expected return and expense ratio accurately', () => {
  const metrics = computeWeightedPortfolioMetrics({ C: 80, S: 20, I: 0, F: 0, G: 0 });
  assert.equal(metrics.totalPct, 100);
  assert.ok(Math.abs(metrics.weightedReturnPct - 9.8) < 0.0001);
  assert.ok(Math.abs(metrics.weightedExpenseRatioPct - 0.039) < 0.0001);
});

test('MFW Fee-Drag calculator computes Year-1 costs, eligibility, and exact break-even alpha', () => {
  // Ineligible < $40k
  const ineligible = calculateMfwComparison({
    totalTspBalance: 30000,
    mfwTransferAmount: 10000,
    tradesPerYear: 4,
    mfwExpenseRatioPct: 0.5,
    mfwExpectedReturnPct: 11.0,
    benchmarkReturnPct: 10.0,
    horizonYears: 15,
  });
  assert.equal(ineligible.isEligible, false);

  // Eligible: $100k total, $25k MFW, 4 trades ($115), $132 fixed, 0.50% ER ($125) => Year-1 = $372
  const standard = calculateMfwComparison({
    totalTspBalance: 100000,
    mfwTransferAmount: 25000,
    tradesPerYear: 4,
    mfwExpenseRatioPct: 0.5,
    mfwExpectedReturnPct: 11.0,
    benchmarkReturnPct: 10.0,
    horizonYears: 15,
  });
  assert.equal(standard.isEligible, true);
  assert.equal(standard.maxMfwAllowed, 25000);
  assert.equal(standard.year1TotalCost, 372);
  assert.ok(standard.breakEvenAlphaPct > 0.8 && standard.breakEvenAlphaPct < 1.6);

  // Verify break-even alpha actually makes MFW match Core TSP at horizon
  const atBreakEven = calculateMfwComparison({
    totalTspBalance: 100000,
    mfwTransferAmount: 25000,
    tradesPerYear: 4,
    mfwExpenseRatioPct: 0.5,
    mfwExpectedReturnPct: 10.0 + standard.breakEvenAlphaPct,
    benchmarkReturnPct: 10.0,
    horizonYears: 15,
  });
  assert.ok(Math.abs(atBreakEven.netAdvantageDollar) <= 5);
});

test('Pay-period pacing helper computes exact per-period dollar amount and % of base pay', async () => {
  const { calculatePayPeriodPacing } = await import('./tspCalculations');

  // 2027 under-50 limit $25,500, $5,500 already contributed YTD, 20 remaining pay periods, $104,000 pay ($4,000/pp)
  const fers = calculatePayPeriodPacing({
    irsLimit: 25500,
    ytdContributed: 5500,
    remainingPayPeriods: 20,
    annualBasePay: 104000,
    totalPayPeriodsInYear: 26,
  });
  assert.equal(fers.remainingRoom, 20000);
  assert.equal(fers.exactPerPayPeriodDollar, 1000);
  assert.equal(fers.recommendedWholeDollar, 1000);
  assert.equal(fers.pctOfBasePay, 25);
  assert.equal(fers.alreadyMaxed, false);

  // Already maxed
  const maxed = calculatePayPeriodPacing({
    irsLimit: 25500,
    ytdContributed: 26000,
    remainingPayPeriods: 4,
    annualBasePay: 100000,
    totalPayPeriodsInYear: 26,
  });
  assert.equal(maxed.alreadyMaxed, true);
  assert.equal(maxed.remainingRoom, 0);
  assert.equal(maxed.exactPerPayPeriodDollar, 0);
});

test('Shareable plan URL encoder and decoder roundtrip cleanly and reject invalid params', async () => {
  const { encodePlanToQueryString, decodePlanFromSearch } = await import('./planUrlState');

  const samplePlan = {
    taxYear: 2026 as const,
    employmentType: 'military' as const,
    gsGrade: 'GS-12' as const,
    gsStep: 4 as const,
    localityId: 'dc',
    federalSystem: 'fers' as const,
    milGrade: 'O-3' as const,
    milYos: '8' as const,
    milSystem: 'brs' as const,
    monthlySpecialPay: 500,
    annualBasePay: 96744,
    currentAge: 34,
    targetRetirementAge: 58,
    currentBalance: 120000,
    annualPayRaisePct: 3.0,
    contributionMode: 'percent' as const,
    contributionPct: 18,
    dollarPerPayPeriod: 1450,
    rothSplitPct: 75,
    allocation: { C: 60, S: 20, I: 20, F: 0, G: 0 },
    returnOverridePct: 8.75,
    showTodaysDollars: true,
  };

  const qs = encodePlanToQueryString(samplePlan);
  const decoded = decodePlanFromSearch(`?${qs}`);
  assert.ok(decoded !== null);
  assert.equal(decoded.taxYear, 2026);
  assert.equal(decoded.employmentType, 'military');
  assert.equal(decoded.milGrade, 'O-3');
  assert.equal(decoded.milYos, '8');
  assert.equal(decoded.monthlySpecialPay, 500);
  assert.equal(decoded.annualBasePay, 96744);
  assert.equal(decoded.currentAge, 34);
  assert.equal(decoded.targetRetirementAge, 58);
  assert.equal(decoded.currentBalance, 120000);
  assert.equal(decoded.contributionPct, 18);
  assert.equal(decoded.rothSplitPct, 75);
  assert.deepEqual(decoded.allocation, { C: 60, S: 20, I: 20, F: 0, G: 0 });
  assert.equal(decoded.returnOverridePct, 8.75);
  assert.equal(decoded.showTodaysDollars, true);

  assert.equal(decodePlanFromSearch(''), null);
});

test('scripts/fetch-tsp.mjs CSV parser computes 1D, YTD, 1Y, and 10Y CAGR accurately', async () => {
  const { parseTspCsv } = await import('../../scripts/fetch-tsp.mjs');

  const csv = [
    'Date,L Income,L 2050,G Fund,F Fund,C Fund,S Fund,I Fund',
    '2026-12-23,28.0000,40.0000,20.0000,20.0000,110.0000,100.0000,50.0000',
    '2026-12-22,27.5000,39.0000,19.9900,20.1000,100.0000,102.0000,49.0000',
    '2025-12-31,26.0000,35.0000,19.0000,19.0000,90.0000,80.0000,45.0000',
    '2025-12-23,25.5000,34.0000,18.9000,18.8000,88.0000,79.0000,44.0000',
    '2016-12-23,18.0000,16.0000,15.0000,17.0000,30.0000,40.0000,25.0000',
  ].join('\n');

  const result = parseTspCsv(csv, '2026-12-24T01:30:00Z') as {
    asOf: string;
    funds: Record<
      string,
      { price: number; dayChangePct: number; ytdPct: number; oneYearPct: number; tenYearCagrPct: number }
    >;
    lFunds: Record<string, { price: number }>;
  };
  assert.equal(result.asOf, '2026-12-23');
  assert.equal(result.funds.C.price, 110);
  assert.equal(result.funds.C.dayChangePct, 10);
  assert.equal(result.funds.C.ytdPct, 22.22);
  assert.equal(result.funds.C.oneYearPct, 25);
  assert.ok(result.funds.C.tenYearCagrPct > 13.5 && result.funds.C.tenYearCagrPct < 14.2);
  assert.equal(result.funds.S.dayChangePct, -1.96);
  assert.equal(result.lFunds['L 2050'].price, 40);
  assert.equal(result.lFunds['L Income'].price, 28);
});

test('Early separation stops contributions and match at separationAge while continuing monthly compounding', () => {
  const baseInput = {
    taxYear: 2027 as const,
    employmentType: 'federal' as const,
    hasMatch: true,
    annualBasePay: 100000,
    monthlySpecialPay: 0,
    currentAge: 32,
    targetRetirementAge: 60,
    currentBalance: 50000,
    annualPayRaisePct: 2,
    contributionMode: 'percent' as const,
    contributionPct: 10,
    dollarPerPayPeriod: 400,
    rothSplitPct: 50,
    expectedReturnPct: 9.0,
    weightedExpenseRatioPct: 0.04,
    showTodaysDollars: false,
  };

  const fullCareer = calculateTspProjection(baseInput);
  const stopAt42 = calculateTspProjection({
    ...baseInput,
    earlySeparation: true,
    separationAge: 42,
  });

  // 10 contributing years (ages 32..41 -> stops at 42)
  assert.equal(stopAt42.effectiveSeparationAge, 42);
  assert.equal(stopAt42.contributingYears, 10);
  assert.ok(stopAt42.projectedBalance < fullCareer.projectedBalance);
  assert.ok(stopAt42.totalAgencyMatchEarned < fullCareer.totalAgencyMatchEarned);
  assert.ok(stopAt42.totalEmployeeContributed < fullCareer.totalEmployeeContributed);

  // Employee contributions and agency match must freeze at Age 42 and stay constant through Age 60
  const at42 = stopAt42.yearlyData.find((p) => p.age === 42)!;
  const at43 = stopAt42.yearlyData.find((p) => p.age === 43)!;
  const at60 = stopAt42.yearlyData.find((p) => p.age === 60)!;

  assert.equal(at43.employeeContributions, at42.employeeContributions);
  assert.equal(at60.employeeContributions, at42.employeeContributions);
  assert.equal(at43.agencyMatch, at42.agencyMatch);
  assert.equal(at60.agencyMatch, at42.agencyMatch);

  // Existing balance must continue compounding after Age 42
  assert.ok(at43.totalBalance > at42.totalBalance);
  assert.ok(at60.totalBalance > at42.totalBalance * 3);

  // Boundary: separationAge === currentAge -> $0 new employee & match, pure compounding of starting balance
  const stopNow = calculateTspProjection({
    ...baseInput,
    earlySeparation: true,
    separationAge: 32,
  });
  assert.equal(stopNow.totalEmployeeContributed, 0);
  assert.equal(stopNow.totalAgencyMatchEarned, 0);
  const expectedNetRate = (9.0 - 0.04) / 100;
  const expectedPureCompounded = Math.round(50000 * Math.pow(1 + expectedNetRate, 28));
  assert.ok(Math.abs(stopNow.projectedBalance - expectedPureCompounded) <= 5);

  // Boundary: separationAge === targetRetirementAge -> identical to full career
  const stopAtRetirement = calculateTspProjection({
    ...baseInput,
    earlySeparation: true,
    separationAge: 60,
  });
  assert.equal(stopAtRetirement.projectedBalance, fullCareer.projectedBalance);
  assert.equal(stopAtRetirement.totalAgencyMatchEarned, fullCareer.totalAgencyMatchEarned);
});

test('Shareable plan URL preserves early separation toggle and clamped separation age', async () => {
  const { encodePlanToQueryString, decodePlanFromSearch } = await import('./planUrlState');

  const qs = encodePlanToQueryString({
    taxYear: 2027,
    employmentType: 'military',
    gsGrade: 'GS-12',
    gsStep: 4,
    localityId: 'rus',
    federalSystem: 'fers',
    milGrade: 'E-6',
    milYos: '10',
    milSystem: 'brs',
    monthlySpecialPay: 0,
    annualBasePay: 55000,
    currentAge: 30,
    targetRetirementAge: 60,
    currentBalance: 40000,
    annualPayRaisePct: 2,
    contributionMode: 'percent',
    contributionPct: 12,
    dollarPerPayPeriod: 550,
    rothSplitPct: 100,
    allocation: { C: 80, S: 20, I: 0, F: 0, G: 0 },
    returnOverridePct: null,
    showTodaysDollars: false,
    earlySeparation: true,
    separationAge: 38,
  });

  assert.ok(qs.includes('sep=1'));
  assert.ok(qs.includes('sepage=38'));

  const decoded = decodePlanFromSearch(`?${qs}`);
  assert.ok(decoded !== null);
  assert.equal(decoded.earlySeparation, true);
  assert.equal(decoded.separationAge, 38);

  // Out-of-range separation age clamps to [currentAge, targetRetirementAge]
  const clamped = decodePlanFromSearch('?age=35&ret=60&sep=1&sepage=25');
  assert.equal(clamped?.separationAge, 35);
});

test('Cloudflare Function sanitizeTicker and parseYahooChartResponse compute 1Y/3Y/5Y/10Y CAGRs and $10k series', async () => {
  const { sanitizeTicker, parseYahooChartResponse } = await import('../../functions/api/fund');

  assert.equal(sanitizeTicker(' fselx '), 'FSELX');
  assert.equal(sanitizeTicker('brk.b'), 'BRK.B');
  assert.equal(sanitizeTicker('abc$%def'), 'ABCDEF');
  assert.equal(sanitizeTicker(''), null);
  assert.equal(sanitizeTicker('..'), null);
  assert.equal(sanitizeTicker('.bad'), null);
  assert.equal(sanitizeTicker('a..b'), null);

  // Synthesize 121 monthly timestamps (10 full years) compounding at exactly 12%/yr
  const startUtc = Date.UTC(2016, 11, 1) / 1000;
  const timestamps: number[] = [];
  const adjclose: Array<number | null> = [];
  const close: Array<number | null> = [];

  for (let m = 0; m <= 120; m++) {
    const d = new Date(Date.UTC(2016, 11 + m, 1));
    timestamps.push(Math.floor(d.getTime() / 1000));
    const price = 100 * Math.pow(1.12, m / 12);
    // Test null adjclose fallback on index 5
    adjclose.push(m === 5 ? null : Number(price.toFixed(4)));
    close.push(Number(price.toFixed(4)));
  }
  // Include a null bar to confirm null filtering
  timestamps.push(startUtc + 999999999);
  adjclose.push(null);
  close.push(null);

  const parsed = parseYahooChartResponse(
    {
      chart: {
        error: null,
        result: [
          {
            meta: {
              symbol: 'FSELX',
              longName: 'Fidelity Select Semiconductors Portfolio',
              currency: 'USD',
              regularMarketPrice: 310.58,
            },
            timestamp: timestamps,
            indicators: {
              adjclose: [{ adjclose }],
              quote: [{ close }],
            },
          },
        ],
      },
    },
    'FSELX'
  );

  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  assert.equal(parsed.data.symbol, 'FSELX');
  assert.equal(parsed.data.name, 'Fidelity Select Semiconductors Portfolio');
  assert.equal(parsed.data.monthsAvailable, 121);
  assert.equal(parsed.data.series[0].value10k, 10000);
  assert.ok(Math.abs((parsed.data.cagr.oneYear ?? 0) - 12.0) < 0.25);
  assert.ok(Math.abs((parsed.data.cagr.threeYear ?? 0) - 12.0) < 0.25);
  assert.ok(Math.abs((parsed.data.cagr.fiveYear ?? 0) - 12.0) < 0.25);
  assert.ok(Math.abs((parsed.data.cagr.tenYear ?? 0) - 12.0) < 0.25);
});

test('buildHistoricalMfwBacktest deducts TSP MFW fixed & trade fees and compares against C Fund 2016–2026', async () => {
  const { parseYahooChartResponse } = await import('../../functions/api/fund');
  const { buildHistoricalMfwBacktest } = await import('./mfwBacktest');

  const timestamps: number[] = [];
  const adjclose: number[] = [];
  for (let m = 0; m <= 60; m++) {
    const d = new Date(Date.UTC(2021, 11 + m, 1));
    timestamps.push(Math.floor(d.getTime() / 1000));
    adjclose.push(Number((100 * Math.pow(1.2, m / 12)).toFixed(4)));
  }

  const parsed = parseYahooChartResponse(
    {
      chart: {
        error: null,
        result: [
          {
            meta: { symbol: 'TESTX', longName: 'Test Growth Fund', regularMarketPrice: 248.83 },
            timestamp: timestamps,
            indicators: { adjclose: [{ adjclose }], quote: [{ close: adjclose }] },
          },
        ],
      },
    },
    'TESTX'
  );
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;

  const backtest5Y = buildHistoricalMfwBacktest({
    fund: parsed.data,
    windowYears: 5,
    startingAmount: 25000,
    tradesPerYear: 4, // $132 + 4 * $28.75 = $247/yr => ~$1,235 over 5 yrs
  });

  assert.equal(backtest5Y.startingAmount, 25000);
  assert.equal(backtest5Y.points[0].mfwNetBalance, 25000);
  assert.equal(backtest5Y.points[0].cFundBalance, 25000);
  assert.ok(
    backtest5Y.totalTspFeesDeducted >= 1200 && backtest5Y.totalTspFeesDeducted <= 1280,
    `Expected ~$1,235 TSP fees deducted, got ${backtest5Y.totalTspFeesDeducted}`
  );
  // Gross 20%/yr for 5 yrs on $25,000 is ~$62,208; after $247/yr fee drag should be slightly lower
  assert.ok(backtest5Y.mfwFinalBalance > 59000 && backtest5Y.mfwFinalBalance < 62208);
  assert.ok(backtest5Y.cFundFinalBalance > 30000);
  assert.equal(backtest5Y.mfwOutperformed, true);
});

test('OPM_LOCALITIES includes 50+ 2026 official areas with Rest of U.S. pinned first and rest sorted alphabetically', async () => {
  const { OPM_LOCALITIES } = await import('../data/tspData');

  assert.ok(OPM_LOCALITIES.length >= 50, `Expected 50+ OPM localities, got ${OPM_LOCALITIES.length}`);
  assert.equal(OPM_LOCALITIES[0].id, 'rus');
  assert.equal(OPM_LOCALITIES[0].multiplier, 0.1706);

  // Verify remaining localities are sorted alphabetically
  const metroLabels = OPM_LOCALITIES.slice(1).map((l) => l.label);
  const sortedCopy = [...metroLabels].sort((a, b) => a.localeCompare(b));
  assert.deepEqual(metroLabels, sortedCopy);

  // Verify key requested areas and backwards-compatible URL IDs exist
  const ids = new Set(OPM_LOCALITIES.map((l) => l.id));
  for (const requiredId of [
    'rus',
    'dc',
    'sf',
    'ny',
    'la',
    'sea',
    'bos',
    'hou',
    'den',
    'chi',
    'dal',
    'atl',
    'phl',
    'san',
    'phx',
    'mia',
    'det',
    'msp',
    'pdx',
    'sac',
    'aus',
    'rdu',
    'orf',
    'hsv',
    'cos',
    'sat',
    'las',
    'slc',
    'tpa',
    'mco',
    'stl',
    'pit',
    'cle',
    'cmh',
    'cin',
    'ind',
    'mci',
    'clt',
    'hnl',
    'ak',
  ]) {
    assert.ok(ids.has(requiredId), `Missing expected OPM locality ID: ${requiredId}`);
  }
});

test('lookupGsAnnualPay applies 2026 GS base pay formula and caps at $195,200 EX-IV statutory limit', async () => {
  const { GS_BASE_PAY_2026, GS_EX_IV_PAY_CAP_2026, isGsPayCapped } = await import('../data/tspData');

  // Default GS-12 Step 4 Rest of U.S. = round(84110 * 1.1706) = 98459
  assert.equal(GS_BASE_PAY_2026['GS-12'][3], 84110);
  assert.equal(lookupGsAnnualPay('GS-12', 4, 'rus'), 98459);
  assert.equal(isGsPayCapped('GS-12', 4, 'rus'), false);

  // GS-15 Step 10 in San Jose-San Francisco-Oakland (+46.34%) would be $240,438 -> capped at $195,200
  assert.equal(GS_EX_IV_PAY_CAP_2026, 195200);
  assert.equal(lookupGsAnnualPay('GS-15', 10, 'sf'), 195200);
  assert.equal(isGsPayCapped('GS-15', 10, 'sf'), true);

  // GS-15 Step 10 in Washington-Baltimore-Arlington (+33.94%) -> also capped at $195,200
  assert.equal(lookupGsAnnualPay('GS-15', 10, 'dc'), 195200);
  assert.equal(isGsPayCapped('GS-15', 10, 'dc'), true);
});

test('calculateTspProjection safely handles intermediate, empty/NaN, and out-of-range values without NaN', () => {
  const edge = calculateTspProjection({
    taxYear: 2027,
    employmentType: 'federal',
    hasMatch: true,
    annualBasePay: Number.NaN,
    monthlySpecialPay: Number.NaN,
    currentAge: 4, // mid-typing "45"
    targetRetirementAge: 10, // mid-typing "65"
    currentBalance: -500,
    annualPayRaisePct: Number.NaN,
    contributionMode: 'percent',
    contributionPct: 10,
    dollarPerPayPeriod: 400,
    rothSplitPct: 50,
    expectedReturnPct: 8.5,
    weightedExpenseRatioPct: 0.04,
    showTodaysDollars: false,
    earlySeparation: true,
    separationAge: 5,
  });

  assert.ok(Number.isFinite(edge.projectedBalance));
  assert.ok(Number.isFinite(edge.estimatedMonthlyIncome));
  assert.ok(edge.yearlyData.length >= 1);
  assert.ok(edge.yearlyData.every((pt) => Number.isFinite(pt.totalBalance)));
});



