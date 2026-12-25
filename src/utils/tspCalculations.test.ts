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

