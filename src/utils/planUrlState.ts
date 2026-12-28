import {
  FundAllocation,
  GS_GRADES,
  GS_STEPS,
  GsGrade,
  GsStep,
  MILITARY_GRADES,
  MILITARY_YOS_BRACKETS,
  MilitaryGrade,
  MilitaryYosBracket,
  OPM_LOCALITIES,
  TaxYear,
} from '../data/tspData';
import { ContributionMode, EmploymentType } from './tspCalculations';

export interface ShareableTspPlan {
  taxYear: TaxYear;
  employmentType: EmploymentType;
  gsGrade: GsGrade;
  gsStep: GsStep;
  localityId: string;
  federalSystem: 'fers' | 'csrs';
  milGrade: MilitaryGrade;
  milYos: MilitaryYosBracket;
  milSystem: 'brs' | 'legacy';
  monthlySpecialPay: number;
  annualBasePay: number | null; // explicit override or exact base pay
  currentAge: number;
  targetRetirementAge: number;
  currentBalance: number;
  annualPayRaisePct: number;
  contributionMode: ContributionMode;
  contributionPct: number;
  dollarPerPayPeriod: number;
  rothSplitPct: number;
  allocation: FundAllocation;
  returnOverridePct: number | null;
  showTodaysDollars: boolean;
  earlySeparation?: boolean;
  separationAge?: number;
}

const PLAN_QUERY_KEYS = ['svc', 'pay', 'age', 'bal', 'cp', 'mix', 'sep'] as const;

function parseBoundedNumber(
  raw: string | null,
  min: number,
  max: number,
  fallback: number
): number {
  if (raw === null || raw.trim() === '') return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

export function encodePlanToQueryString(plan: ShareableTspPlan): string {
  const params = new URLSearchParams();
  params.set('yr', String(plan.taxYear));
  params.set('svc', plan.employmentType);

  if (plan.employmentType === 'federal') {
    params.set('gs', plan.gsGrade);
    params.set('st', String(plan.gsStep));
    params.set('loc', plan.localityId);
    params.set('fs', plan.federalSystem);
  } else {
    params.set('mg', plan.milGrade);
    params.set('yos', plan.milYos);
    params.set('ms', plan.milSystem);
    if (plan.monthlySpecialPay > 0) {
      params.set('sp', String(Math.round(plan.monthlySpecialPay)));
    }
  }

  if (plan.annualBasePay !== null) {
    params.set('pay', String(Math.round(plan.annualBasePay)));
  }

  params.set('age', String(plan.currentAge));
  params.set('ret', String(plan.targetRetirementAge));
  params.set('bal', String(Math.round(plan.currentBalance)));
  params.set('raise', String(plan.annualPayRaisePct));
  params.set('cm', plan.contributionMode);
  params.set('cp', String(plan.contributionPct));
  if (plan.contributionMode === 'dollar') {
    params.set('cd', String(Math.round(plan.dollarPerPayPeriod)));
  }
  params.set('roth', String(plan.rothSplitPct));
  params.set(
    'mix',
    `${plan.allocation.C},${plan.allocation.S},${plan.allocation.I},${plan.allocation.F},${plan.allocation.G}`
  );
  if (plan.returnOverridePct !== null) {
    params.set('rr', String(plan.returnOverridePct));
  }
  if (plan.showTodaysDollars) {
    params.set('real', '1');
  }
  if (plan.earlySeparation) {
    params.set('sep', '1');
    if (plan.separationAge !== undefined && Number.isFinite(plan.separationAge)) {
      params.set('sepage', String(Math.round(plan.separationAge)));
    }
  }

  return params.toString();
}

export function decodePlanFromSearch(search: string): Partial<ShareableTspPlan> | null {
  const params = new URLSearchParams(search);
  const hasAnyPlanParam = PLAN_QUERY_KEYS.some((key) => params.has(key));
  if (!hasAnyPlanParam) return null;

  const restored: Partial<ShareableTspPlan> = {};

  const yrRaw = params.get('yr');
  if (yrRaw === '2026' || yrRaw === '2027') {
    restored.taxYear = Number(yrRaw) as TaxYear;
  }

  const svcRaw = params.get('svc');
  if (svcRaw === 'federal' || svcRaw === 'military') {
    restored.employmentType = svcRaw;
  }

  const gsRaw = params.get('gs');
  if (gsRaw && (GS_GRADES as readonly string[]).includes(gsRaw)) {
    restored.gsGrade = gsRaw as GsGrade;
  }

  const stRaw = params.get('st');
  if (stRaw) {
    const stNum = Number(stRaw);
    if ((GS_STEPS as readonly number[]).includes(stNum)) {
      restored.gsStep = stNum as GsStep;
    }
  }

  const locRaw = params.get('loc');
  if (locRaw && OPM_LOCALITIES.some((l) => l.id === locRaw)) {
    restored.localityId = locRaw;
  }

  const fsRaw = params.get('fs');
  if (fsRaw === 'fers' || fsRaw === 'csrs') {
    restored.federalSystem = fsRaw;
  }

  const mgRaw = params.get('mg');
  if (mgRaw && (MILITARY_GRADES as readonly string[]).includes(mgRaw)) {
    restored.milGrade = mgRaw as MilitaryGrade;
  }

  const yosRaw = params.get('yos');
  if (yosRaw && (MILITARY_YOS_BRACKETS as readonly string[]).includes(yosRaw)) {
    restored.milYos = yosRaw as MilitaryYosBracket;
  }

  const msRaw = params.get('ms');
  if (msRaw === 'brs' || msRaw === 'legacy') {
    restored.milSystem = msRaw;
  }

  if (params.has('sp')) {
    restored.monthlySpecialPay = parseBoundedNumber(params.get('sp'), 0, 50000, 0);
  }

  if (params.has('pay')) {
    const payVal = Number(params.get('pay'));
    if (Number.isFinite(payVal) && payVal >= 0 && payVal <= 1_000_000) {
      restored.annualBasePay = Math.round(payVal);
    }
  }

  if (params.has('age')) {
    restored.currentAge = Math.round(parseBoundedNumber(params.get('age'), 18, 75, 32));
  }

  if (params.has('ret')) {
    const minRet = restored.currentAge ?? 18;
    restored.targetRetirementAge = Math.round(
      parseBoundedNumber(params.get('ret'), minRet, 85, Math.max(minRet, 60))
    );
  }

  if (params.has('bal')) {
    restored.currentBalance = Math.round(parseBoundedNumber(params.get('bal'), 0, 50_000_000, 50000));
  }

  if (params.has('raise')) {
    restored.annualPayRaisePct = parseBoundedNumber(params.get('raise'), 0, 10, 2.0);
  }

  const cmRaw = params.get('cm');
  if (cmRaw === 'percent' || cmRaw === 'dollar') {
    restored.contributionMode = cmRaw;
  }

  if (params.has('cp')) {
    restored.contributionPct = parseBoundedNumber(params.get('cp'), 0, 60, 10);
  }

  if (params.has('cd')) {
    restored.dollarPerPayPeriod = Math.round(parseBoundedNumber(params.get('cd'), 0, 50000, 400));
  }

  if (params.has('roth')) {
    restored.rothSplitPct = Math.round(parseBoundedNumber(params.get('roth'), 0, 100, 50));
  }

  const mixRaw = params.get('mix');
  if (mixRaw) {
    const parts = mixRaw.split(',').map((p) => Number(p));
    if (parts.length === 5 && parts.every((n) => Number.isFinite(n) && n >= 0 && n <= 100)) {
      restored.allocation = {
        C: Math.round(parts[0]),
        S: Math.round(parts[1]),
        I: Math.round(parts[2]),
        F: Math.round(parts[3]),
        G: Math.round(parts[4]),
      };
    }
  }

  if (params.has('rr')) {
    const rrNum = Number(params.get('rr'));
    if (Number.isFinite(rrNum) && rrNum >= 0 && rrNum <= 20) {
      restored.returnOverridePct = rrNum;
    }
  }

  if (params.has('real')) {
    restored.showTodaysDollars = params.get('real') === '1';
  }

  if (params.has('sep')) {
    restored.earlySeparation = params.get('sep') === '1';
  }

  if (params.has('sepage')) {
    const minSep = restored.currentAge ?? 18;
    const maxSep = restored.targetRetirementAge ?? 85;
    const defaultSep = Math.max(minSep, Math.min(minSep + 10, maxSep - 1));
    restored.separationAge = Math.round(
      parseBoundedNumber(params.get('sepage'), minSep, maxSep, defaultSep)
    );
  }

  return restored;
}
