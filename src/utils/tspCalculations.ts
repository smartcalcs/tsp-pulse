import {
  DEFAULT_INFLATION_RATE_PCT,
  FundAllocation,
  IRS_LIMITS_BY_YEAR,
  MFW_RULES,
  SAFE_WITHDRAWAL_RATE,
  TaxYear,
  TSP_FUND_CODES,
  TSP_FUNDS,
  TspFundCode,
} from '../data/tspData';

export type EmploymentType = 'federal' | 'military';
export type ContributionMode = 'percent' | 'dollar';

export interface IrsAgeLimitInfo {
  baseLimit: number;
  catchUpLimit: number;
  totalLimit: number;
  annualAdditionsLimit: number;
  isCatchUpEligible: boolean;
  isSuperCatchUpEligible: boolean;
  mandatoryRothCatchUpThreshold: number;
}

export function getIrsLimitForAge(age: number, year: TaxYear): IrsAgeLimitInfo {
  const limits = IRS_LIMITS_BY_YEAR[year];
  const isSuperCatchUpEligible = age >= 60 && age <= 63;
  const isCatchUpEligible = age >= 50;
  const catchUpLimit = isSuperCatchUpEligible
    ? limits.superCatchUp60To63
    : isCatchUpEligible
      ? limits.catchUp50Plus
      : 0;

  return {
    baseLimit: limits.electiveDeferral,
    catchUpLimit,
    totalLimit: limits.electiveDeferral + catchUpLimit,
    annualAdditionsLimit: limits.annualAdditions,
    isCatchUpEligible,
    isSuperCatchUpEligible,
    mandatoryRothCatchUpThreshold: limits.mandatoryRothCatchUpFicaThreshold,
  };
}

export interface AgencyMatchBreakdown {
  auto1Pct: number;
  match4Pct: number;
  totalMatch: number;
  effectiveMatchPct: number;
}

/**
 * Computes official FERS / BRS Agency & Service contributions:
 * - 1% automatic contribution (always paid regardless of employee contribution)
 * - Dollar-for-dollar match on the first 3% of eligible basic pay
 * - 50 cents on the dollar on the next 2% of eligible basic pay (max 4% match)
 * Total maximum agency/BRS contribution = 5% of eligible basic pay.
 */
export function calculateAnnualAgencyMatch(
  eligibleBasicPay: number,
  employeeContributionAnnual: number,
  hasMatch: boolean
): AgencyMatchBreakdown {
  if (!hasMatch || eligibleBasicPay <= 0) {
    return { auto1Pct: 0, match4Pct: 0, totalMatch: 0, effectiveMatchPct: 0 };
  }

  const contribRatio = Math.max(0, employeeContributionAnnual) / eligibleBasicPay;
  const auto1Pct = Math.round(eligibleBasicPay * 0.01 * 100) / 100;
  const tier1MatchRatio = Math.min(contribRatio, 0.03); // 100% match up to 3%
  const tier2MatchRatio = Math.min(Math.max(contribRatio - 0.03, 0), 0.02) * 0.5; // 50% match on 3%..5%
  const match4Pct = Math.round(eligibleBasicPay * (tier1MatchRatio + tier2MatchRatio) * 100) / 100;
  const totalMatch = Math.round((auto1Pct + match4Pct) * 100) / 100;

  return {
    auto1Pct,
    match4Pct,
    totalMatch,
    effectiveMatchPct: (totalMatch / eligibleBasicPay) * 100,
  };
}

export function computeWeightedPortfolioMetrics(
  allocation: FundAllocation,
  customFundReturns?: Partial<Record<TspFundCode, number>>
): {
  totalPct: number;
  weightedReturnPct: number;
  weightedExpenseRatioPct: number;
} {
  let totalPct = 0;
  let weightedReturnSum = 0;
  let weightedErSum = 0;

  for (const code of TSP_FUND_CODES) {
    const pct = Math.max(0, allocation[code] || 0);
    totalPct += pct;
    const fund = TSP_FUNDS[code];
    const ret = customFundReturns?.[code] ?? fund.defaultReturnPct;
    weightedReturnSum += pct * ret;
    weightedErSum += pct * fund.expenseRatioPct;
  }

  if (totalPct <= 0) {
    return { totalPct: 0, weightedReturnPct: 0, weightedExpenseRatioPct: 0 };
  }

  return {
    totalPct,
    weightedReturnPct: weightedReturnSum / totalPct,
    weightedExpenseRatioPct: weightedErSum / totalPct,
  };
}

export interface TspProjectionInput {
  taxYear: TaxYear;
  employmentType: EmploymentType;
  hasMatch: boolean;
  annualBasePay: number;
  monthlySpecialPay: number; // Military only; BRS match applies to Basic Pay only
  currentAge: number;
  targetRetirementAge: number;
  currentBalance: number;
  annualPayRaisePct: number;
  contributionMode: ContributionMode;
  contributionPct: number;
  dollarPerPayPeriod: number;
  rothSplitPct: number; // 0 to 100
  expectedReturnPct: number;
  weightedExpenseRatioPct: number;
  showTodaysDollars: boolean;
  inflationRatePct?: number;
  earlySeparation?: boolean;
  separationAge?: number;
}

export interface TspYearPoint {
  yearIndex: number;
  calendarYear: number;
  age: number;
  startingBalance: number;
  employeeContributions: number;
  agencyMatch: number;
  investmentGrowth: number;
  totalBalance: number;
  rothBalance: number;
  traditionalBalance: number;
}

export interface TspProjectionResult {
  payPeriodsPerYear: number;
  irsLimitInfo: IrsAgeLimitInfo;
  requestedAnnualEmployee: number;
  effectiveAnnualEmployee: number;
  exceedsIrsCap: boolean;
  exactPerPayPeriodToMax: number;
  triggersMandatoryRothCatchUp: boolean;
  year1Match: AgencyMatchBreakdown;
  year1TotalInflow: number;
  projectedBalance: number;
  estimatedMonthlyIncome: number;
  totalEmployeeContributed: number;
  totalAgencyMatchEarned: number;
  totalInvestmentGrowth: number;
  finalRothBalance: number;
  finalTraditionalBalance: number;
  rothSharePct: number;
  traditionalSharePct: number;
  effectiveSeparationAge: number | null;
  contributingYears: number;
  yearlyData: TspYearPoint[];
}

function finiteOr(value: number | undefined, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

export function calculateTspProjection(input: TspProjectionInput): TspProjectionResult {
  const payPeriodsPerYear = input.employmentType === 'federal' ? 26 : 12;
  const safeBasePay = Math.max(0, finiteOr(input.annualBasePay, 0));
  const safeSpecialAnnual =
    input.employmentType === 'military' ? Math.max(0, finiteOr(input.monthlySpecialPay, 0)) * 12 : 0;
  const totalCompYear1 = safeBasePay + safeSpecialAnnual;
  const safeCurrentAge = Math.max(18, Math.min(75, Math.floor(finiteOr(input.currentAge, 18))));
  const safeTargetAge = Math.max(
    safeCurrentAge,
    Math.min(85, Math.floor(finiteOr(input.targetRetirementAge, Math.max(25, safeCurrentAge))))
  );
  const years = safeTargetAge - safeCurrentAge;
  const effectiveSeparationAge = input.earlySeparation
    ? Math.max(
        safeCurrentAge,
        Math.min(
          safeTargetAge,
          Math.floor(
            finiteOr(
              input.separationAge,
              Math.max(safeCurrentAge, Math.min(safeCurrentAge + 10, safeTargetAge - 1))
            )
          )
        )
      )
    : null;
  const contributingYears =
    effectiveSeparationAge !== null ? effectiveSeparationAge - safeCurrentAge : years;
  const safeCurrentBalance = Math.max(0, finiteOr(input.currentBalance, 0));
  const safePayRaisePct = Math.max(0, Math.min(20, finiteOr(input.annualPayRaisePct, 0)));
  const safeContributionPct = Math.max(0, finiteOr(input.contributionPct, 0));
  const safeDollarPerPeriod = Math.max(0, finiteOr(input.dollarPerPayPeriod, 0));
  const inflationRate =
    Math.max(0, finiteOr(input.inflationRatePct, DEFAULT_INFLATION_RATE_PCT)) / 100;

  const irsLimitInfo = getIrsLimitForAge(safeCurrentAge, input.taxYear);
  const requestedAnnualEmployee =
    input.contributionMode === 'percent'
      ? safeBasePay * (safeContributionPct / 100)
      : safeDollarPerPeriod * payPeriodsPerYear;

  const exceedsIrsCap = requestedAnnualEmployee > irsLimitInfo.totalLimit + 0.01;
  const effectiveAnnualEmployee = Math.min(requestedAnnualEmployee, irsLimitInfo.totalLimit);
  const exactPerPayPeriodToMax = irsLimitInfo.totalLimit / payPeriodsPerYear;

  const triggersMandatoryRothCatchUp =
    safeCurrentAge >= 50 && totalCompYear1 > irsLimitInfo.mandatoryRothCatchUpThreshold;

  const year1RawMatch = calculateAnnualAgencyMatch(
    safeBasePay,
    effectiveAnnualEmployee,
    input.hasMatch
  );
  // Respect IRS 415(c) annual additions cap
  const maxAllowedMatchYear1 = Math.max(
    0,
    irsLimitInfo.annualAdditionsLimit - effectiveAnnualEmployee
  );
  const year1MatchScale =
    year1RawMatch.totalMatch > maxAllowedMatchYear1 && year1RawMatch.totalMatch > 0
      ? maxAllowedMatchYear1 / year1RawMatch.totalMatch
      : 1;
  const year1Match: AgencyMatchBreakdown = {
    auto1Pct: year1RawMatch.auto1Pct * year1MatchScale,
    match4Pct: year1RawMatch.match4Pct * year1MatchScale,
    totalMatch: year1RawMatch.totalMatch * year1MatchScale,
    effectiveMatchPct: year1RawMatch.effectiveMatchPct * year1MatchScale,
  };
  const year1TotalInflow = effectiveAnnualEmployee + year1Match.totalMatch;

  // Net annual growth rate after fund expense ratios
  const safeExpectedReturnPct = finiteOr(input.expectedReturnPct, 0);
  const safeWeightedErPct = Math.max(0, finiteOr(input.weightedExpenseRatioPct, 0));
  const netAnnualReturn = (safeExpectedReturnPct - safeWeightedErPct) / 100;
  const monthlyRate = Math.pow(Math.max(0.01, 1 + netAnnualReturn), 1 / 12) - 1;

  const rothRatio = Math.max(0, Math.min(100, finiteOr(input.rothSplitPct, 50))) / 100;
  let rothBalanceNominal = safeCurrentBalance * rothRatio;
  let tradBalanceNominal = safeCurrentBalance * (1 - rothRatio);
  let cumulativeEmployeeNominal = 0;
  let cumulativeMatchNominal = 0;

  const startCalendarYear = input.taxYear;
  const yearlyData: TspYearPoint[] = [
    {
      yearIndex: 0,
      calendarYear: startCalendarYear,
      age: safeCurrentAge,
      startingBalance: Math.round(safeCurrentBalance),
      employeeContributions: 0,
      agencyMatch: 0,
      investmentGrowth: 0,
      totalBalance: Math.round(safeCurrentBalance),
      rothBalance: Math.round(rothBalanceNominal),
      traditionalBalance: Math.round(tradBalanceNominal),
    },
  ];

  let nominalDiscountedMatchTotal = 0;

  for (let y = 1; y <= years; y++) {
    const ageThisYear = safeCurrentAge + y - 1;
    const isContributingThisYear =
      effectiveSeparationAge === null || ageThisYear < effectiveSeparationAge;

    let empThisYear = 0;
    let matchThisYear = 0;
    let empRothThisYear = 0;
    let empTradThisYear = 0;

    if (isContributingThisYear) {
      const payMultiplier = Math.pow(1 + safePayRaisePct / 100, y - 1);
      const basePayThisYear = safeBasePay * payMultiplier;
      const totalCompThisYear = basePayThisYear + safeSpecialAnnual;
      const yearLimits = getIrsLimitForAge(ageThisYear, input.taxYear);

      const rawEmpThisYear =
        input.contributionMode === 'percent'
          ? basePayThisYear * (safeContributionPct / 100)
          : safeDollarPerPeriod * payPeriodsPerYear;

      empThisYear = Math.min(rawEmpThisYear, yearLimits.totalLimit);
      const rawMatch = calculateAnnualAgencyMatch(basePayThisYear, empThisYear, input.hasMatch);
      matchThisYear = Math.min(
        rawMatch.totalMatch,
        Math.max(0, yearLimits.annualAdditionsLimit - empThisYear)
      );

      // Split employee contribution into Roth & Traditional; apply SECURE 2.0 Roth catch-up rule
      const mandatoryRothCatchUpThisYear =
        ageThisYear >= 50 && totalCompThisYear > yearLimits.mandatoryRothCatchUpThreshold;

      empRothThisYear = empThisYear * rothRatio;
      empTradThisYear = empThisYear * (1 - rothRatio);

      if (mandatoryRothCatchUpThisYear && empThisYear > yearLimits.baseLimit) {
        const catchUpPortion = empThisYear - yearLimits.baseLimit;
        const regularPortion = yearLimits.baseLimit;
        empRothThisYear = regularPortion * rothRatio + catchUpPortion;
        empTradThisYear = regularPortion * (1 - rothRatio);
      }
    }

    // Monthly compounding: employee contributions + agency match (match ALWAYS goes to Traditional)
    const monthlyEmpRoth = empRothThisYear / 12;
    const monthlyEmpTrad = empTradThisYear / 12;
    const monthlyMatchTrad = matchThisYear / 12;

    for (let m = 0; m < 12; m++) {
      rothBalanceNominal = (rothBalanceNominal + monthlyEmpRoth) * (1 + monthlyRate);
      tradBalanceNominal =
        (tradBalanceNominal + monthlyEmpTrad + monthlyMatchTrad) * (1 + monthlyRate);
    }

    cumulativeEmployeeNominal += empThisYear;
    cumulativeMatchNominal += matchThisYear;

    const totalNominal = rothBalanceNominal + tradBalanceNominal;
    const growthNominal = Math.max(
      0,
      totalNominal - safeCurrentBalance - cumulativeEmployeeNominal - cumulativeMatchNominal
    );

    const discount = input.showTodaysDollars ? 1 / Math.pow(1 + inflationRate, y) : 1;
    nominalDiscountedMatchTotal += matchThisYear * discount;

    // For stacked chart consistency in Today's Dollars, discount all components by the year's deflator
    const startingDisplay = safeCurrentBalance * discount;
    const empDisplay = cumulativeEmployeeNominal * discount;
    const matchDisplay = cumulativeMatchNominal * discount;
    const totalDisplay = totalNominal * discount;
    const growthDisplay = Math.max(0, totalDisplay - startingDisplay - empDisplay - matchDisplay);

    yearlyData.push({
      yearIndex: y,
      calendarYear: startCalendarYear + y,
      age: safeCurrentAge + y,
      startingBalance: Math.round(startingDisplay),
      employeeContributions: Math.round(empDisplay),
      agencyMatch: Math.round(matchDisplay),
      investmentGrowth: Math.round(growthDisplay),
      totalBalance: Math.round(totalDisplay),
      rothBalance: Math.round(rothBalanceNominal * discount),
      traditionalBalance: Math.round(tradBalanceNominal * discount),
    });
  }

  const finalPoint = yearlyData[yearlyData.length - 1];
  const projectedBalance = finalPoint.totalBalance;
  const estimatedMonthlyIncome = (projectedBalance * SAFE_WITHDRAWAL_RATE) / 12;
  const totalBalanceForSplit = finalPoint.rothBalance + finalPoint.traditionalBalance;
  const rothSharePct =
    totalBalanceForSplit > 0 ? (finalPoint.rothBalance / totalBalanceForSplit) * 100 : 0;
  const traditionalSharePct = totalBalanceForSplit > 0 ? 100 - rothSharePct : 0;

  return {
    payPeriodsPerYear,
    irsLimitInfo,
    requestedAnnualEmployee,
    effectiveAnnualEmployee,
    exceedsIrsCap,
    exactPerPayPeriodToMax,
    triggersMandatoryRothCatchUp,
    year1Match,
    year1TotalInflow,
    projectedBalance,
    estimatedMonthlyIncome,
    totalEmployeeContributed: finalPoint.employeeContributions,
    totalAgencyMatchEarned: input.showTodaysDollars
      ? Math.round(nominalDiscountedMatchTotal)
      : Math.round(cumulativeMatchNominal),
    totalInvestmentGrowth: finalPoint.investmentGrowth,
    finalRothBalance: finalPoint.rothBalance,
    finalTraditionalBalance: finalPoint.traditionalBalance,
    rothSharePct,
    traditionalSharePct,
    effectiveSeparationAge,
    contributingYears,
    yearlyData,
  };
}

export interface MfwComparisonInput {
  totalTspBalance: number;
  mfwTransferAmount: number;
  tradesPerYear: number;
  mfwExpenseRatioPct: number;
  mfwExpectedReturnPct: number;
  benchmarkReturnPct: number;
  benchmarkExpenseRatioPct?: number;
  horizonYears: number;
}

export interface MfwYearPoint {
  year: number;
  coreTspBalance: number;
  mfwNetBalance: number;
  difference: number;
}

export interface MfwComparisonResult {
  isEligible: boolean;
  maxMfwAllowed: number;
  effectiveMfwAmount: number;
  annualFixedFee: number;
  annualTradeFees: number;
  year1ErCost: number;
  year1TotalCost: number;
  year1CostPct: number;
  breakEvenAlphaPct: number;
  coreTspFinalBalance: number;
  mfwFinalBalance: number;
  netAdvantageDollar: number; // positive => MFW beats Core TSP; negative => Core TSP wins
  mfwWins: boolean;
  totalFeesPaidNominal: number;
  yearlyData: MfwYearPoint[];
}

function simulateMfwFinalBalance(
  principal: number,
  grossReturnPct: number,
  expenseRatioPct: number,
  annualFixedPlusTradeFees: number,
  years: number
): number {
  let balance = principal;
  const netRate = (grossReturnPct - expenseRatioPct) / 100;
  for (let y = 1; y <= years; y++) {
    balance = Math.max(0, balance * (1 + netRate) - annualFixedPlusTradeFees);
  }
  return balance;
}

export function calculateMfwComparison(input: MfwComparisonInput): MfwComparisonResult {
  const safeTotal = Math.max(0, input.totalTspBalance);
  const isEligible = safeTotal >= MFW_RULES.minTotalBalance;
  const maxMfwAllowed = Math.floor(safeTotal * MFW_RULES.maxAllocationRatio);
  const effectiveMfwAmount = isEligible
    ? Math.min(Math.max(input.mfwTransferAmount, MFW_RULES.minInitialTransfer), maxMfwAllowed)
    : Math.min(Math.max(0, input.mfwTransferAmount), maxMfwAllowed);

  const safeTrades = Math.max(0, Math.round(input.tradesPerYear));
  const safeHorizon = Math.max(1, Math.min(40, Math.round(input.horizonYears)));
  const benchmarkErPct = input.benchmarkExpenseRatioPct ?? MFW_RULES.defaultBenchmarkErPct;

  const annualFixedFee = MFW_RULES.annualFixedFee;
  const annualTradeFees = safeTrades * MFW_RULES.perTradeFee;
  const year1ErCost = effectiveMfwAmount * (Math.max(0, input.mfwExpenseRatioPct) / 100);
  const year1TotalCost = annualFixedFee + annualTradeFees + year1ErCost;
  const year1CostPct = effectiveMfwAmount > 0 ? (year1TotalCost / effectiveMfwAmount) * 100 : 0;

  const coreNetRate = (input.benchmarkReturnPct - benchmarkErPct) / 100;
  const mfwNetRate = (input.mfwExpectedReturnPct - input.mfwExpenseRatioPct) / 100;
  const annualFixedPlusTradeFees = annualFixedFee + annualTradeFees;

  let coreBalance = effectiveMfwAmount;
  let mfwBalance = effectiveMfwAmount;
  let totalFeesPaidNominal = 0;

  const yearlyData: MfwYearPoint[] = [
    {
      year: 0,
      coreTspBalance: Math.round(coreBalance),
      mfwNetBalance: Math.round(mfwBalance),
      difference: 0,
    },
  ];

  for (let y = 1; y <= safeHorizon; y++) {
    const erDragThisYear = mfwBalance * (Math.max(0, input.mfwExpenseRatioPct) / 100);
    totalFeesPaidNominal += annualFixedPlusTradeFees + erDragThisYear;

    coreBalance = Math.max(0, coreBalance * (1 + coreNetRate));
    mfwBalance = Math.max(0, mfwBalance * (1 + mfwNetRate) - annualFixedPlusTradeFees);

    yearlyData.push({
      year: y,
      coreTspBalance: Math.round(coreBalance),
      mfwNetBalance: Math.round(mfwBalance),
      difference: Math.round(mfwBalance - coreBalance),
    });
  }

  // Exact horizon break-even alpha via binary search
  let breakEvenAlphaPct = 0;
  if (effectiveMfwAmount > 0) {
    let low = input.benchmarkReturnPct - 5;
    let high = input.benchmarkReturnPct + 40;
    for (let i = 0; i < 45; i++) {
      const mid = (low + high) / 2;
      const simulated = simulateMfwFinalBalance(
        effectiveMfwAmount,
        mid,
        input.mfwExpenseRatioPct,
        annualFixedPlusTradeFees,
        safeHorizon
      );
      if (simulated < coreBalance) {
        low = mid;
      } else {
        high = mid;
      }
    }
    breakEvenAlphaPct = Math.max(0, (low + high) / 2 - input.benchmarkReturnPct);
  }

  const netAdvantageDollar = Math.round(mfwBalance - coreBalance);

  return {
    isEligible,
    maxMfwAllowed,
    effectiveMfwAmount,
    annualFixedFee,
    annualTradeFees,
    year1ErCost,
    year1TotalCost,
    year1CostPct,
    breakEvenAlphaPct,
    coreTspFinalBalance: Math.round(coreBalance),
    mfwFinalBalance: Math.round(mfwBalance),
    netAdvantageDollar,
    mfwWins: netAdvantageDollar >= 0,
    totalFeesPaidNominal: Math.round(totalFeesPaidNominal),
    yearlyData,
  };
}

export interface PayPeriodPacingInput {
  irsLimit: number;
  ytdContributed: number;
  remainingPayPeriods: number;
  annualBasePay: number;
  totalPayPeriodsInYear: number;
}

export interface PayPeriodPacingResult {
  remainingRoom: number;
  alreadyMaxed: boolean;
  exactPerPayPeriodDollar: number;
  recommendedWholeDollar: number;
  pctOfBasePay: number;
  basePayPerPeriod: number;
  exceedsPeriodBasePay: boolean;
}

export function calculatePayPeriodPacing(input: PayPeriodPacingInput): PayPeriodPacingResult {
  const safeLimit = Math.max(0, input.irsLimit);
  const safeYtd = Math.max(0, input.ytdContributed);
  const safeRemainingPeriods = Math.max(1, Math.floor(input.remainingPayPeriods));
  const safeTotalPeriods = Math.max(1, Math.floor(input.totalPayPeriodsInYear));
  const safeAnnualBase = Math.max(0, input.annualBasePay);

  const remainingRoom = Math.max(0, Math.round((safeLimit - safeYtd) * 100) / 100);
  const alreadyMaxed = safeYtd >= safeLimit && safeLimit > 0;
  const exactPerPayPeriodDollar =
    remainingRoom > 0 ? Math.round((remainingRoom / safeRemainingPeriods) * 100) / 100 : 0;
  const recommendedWholeDollar = remainingRoom > 0 ? Math.ceil(exactPerPayPeriodDollar) : 0;

  const basePayPerPeriod = safeAnnualBase / safeTotalPeriods;
  const pctOfBasePay =
    basePayPerPeriod > 0 ? (exactPerPayPeriodDollar / basePayPerPeriod) * 100 : 0;
  const exceedsPeriodBasePay = basePayPerPeriod > 0 && exactPerPayPeriodDollar > basePayPerPeriod;

  return {
    remainingRoom,
    alreadyMaxed,
    exactPerPayPeriodDollar,
    recommendedWholeDollar,
    pctOfBasePay,
    basePayPerPeriod,
    exceedsPeriodBasePay,
  };
}

export function formatCurrency(value: number, showCents = false): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: showCents ? 2 : 0,
    maximumFractionDigits: showCents ? 2 : 0,
  }).format(Number.isFinite(value) ? value : 0);
}

export function formatCompactCurrency(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs >= 1_000_000) {
    return `${sign}$${(abs / 1_000_000).toFixed(2)}M`;
  }
  if (abs >= 1_000) {
    return `${sign}$${Math.round(abs / 1_000)}k`;
  }
  return `${sign}$${Math.round(abs)}`;
}
