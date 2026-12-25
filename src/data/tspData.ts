/**
 * Isolated Annual TSP Reference Data
 * Update this single file each fall when IRS limits, OPM GS tables,
 * DFAS military pay charts, or FRTIB expense ratios change.
 */

export type TaxYear = 2027 | 2026;

export interface IrsYearLimits {
  year: TaxYear;
  electiveDeferral: number;
  catchUp50Plus: number;
  superCatchUp60To63: number;
  annualAdditions: number;
  mandatoryRothCatchUpFicaThreshold: number;
}

export const IRS_LIMITS_BY_YEAR: Record<TaxYear, IrsYearLimits> = {
  2027: {
    year: 2027,
    electiveDeferral: 25500,
    catchUp50Plus: 8500,
    superCatchUp60To63: 11750,
    annualAdditions: 75000,
    mandatoryRothCatchUpFicaThreshold: 155000,
  },
  2026: {
    year: 2026,
    electiveDeferral: 24500,
    catchUp50Plus: 8000,
    superCatchUp60To63: 11250,
    annualAdditions: 72000,
    mandatoryRothCatchUpFicaThreshold: 150000,
  },
};

export interface LocalityOption {
  id: string;
  label: string;
  multiplier: number; // e.g., 0.1706 for +17.06%
}

export const OPM_LOCALITIES: LocalityOption[] = [
  { id: 'rus', label: 'Rest of U.S. (+17.06%)', multiplier: 0.1706 },
  { id: 'dc', label: 'Washington-Baltimore (+33.94%)', multiplier: 0.3394 },
  { id: 'sf', label: 'San Francisco (+46.34%)', multiplier: 0.4634 },
  { id: 'ny', label: 'New York (+37.95%)', multiplier: 0.3795 },
  { id: 'la', label: 'Los Angeles (+36.47%)', multiplier: 0.3647 },
  { id: 'sea', label: 'Seattle (+31.57%)', multiplier: 0.3157 },
  { id: 'den', label: 'Denver (+30.52%)', multiplier: 0.3052 },
  { id: 'hou', label: 'Houston (+34.72%)', multiplier: 0.3472 },
  { id: 'dal', label: 'Dallas (+27.36%)', multiplier: 0.2736 },
  { id: 'chi', label: 'Chicago (+30.86%)', multiplier: 0.3086 },
];

export const GS_GRADES = [
  'GS-1',
  'GS-2',
  'GS-3',
  'GS-4',
  'GS-5',
  'GS-6',
  'GS-7',
  'GS-8',
  'GS-9',
  'GS-10',
  'GS-11',
  'GS-12',
  'GS-13',
  'GS-14',
  'GS-15',
] as const;

export type GsGrade = (typeof GS_GRADES)[number];

export const GS_STEPS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;
export type GsStep = (typeof GS_STEPS)[number];

/**
 * Simplified 2026 Federal GS Base Pay Table (Annual USD before locality).
 * Each grade has Steps 1 through 10 (index 0 = Step 1, index 9 = Step 10).
 */
export const GS_BASE_PAY_2026: Record<GsGrade, readonly number[]> = {
  'GS-1': [22806, 23571, 24329, 25084, 25842, 26285, 27036, 27792, 27822, 28529],
  'GS-2': [25642, 26252, 27101, 27822, 28136, 28963, 29790, 30617, 31444, 32271],
  'GS-3': [27979, 28912, 29845, 30778, 31711, 32644, 33577, 34510, 35443, 36376],
  'GS-4': [31408, 32455, 33502, 34549, 35596, 36643, 37690, 38737, 39784, 40831],
  'GS-5': [35141, 36312, 37483, 38654, 39825, 40996, 42167, 43338, 44509, 45680],
  'GS-6': [39172, 40478, 41784, 43090, 44396, 45702, 47008, 48314, 49620, 50926],
  'GS-7': [43530, 44981, 46432, 47883, 49334, 50785, 52236, 53687, 55138, 56589],
  'GS-8': [48208, 49815, 51422, 53029, 54636, 56243, 57850, 59457, 61064, 62671],
  'GS-9': [53245, 55020, 56795, 58570, 60345, 62120, 63895, 65670, 67445, 69220],
  'GS-10': [58635, 60590, 62545, 64500, 66455, 68410, 70365, 72320, 74275, 76230],
  'GS-11': [64422, 66569, 68716, 70863, 73010, 75157, 77304, 79451, 81598, 83745],
  'GS-12': [77216, 79790, 82364, 84938, 87512, 90086, 92660, 95234, 97808, 100382],
  'GS-13': [91819, 94880, 97941, 101002, 104063, 107124, 110185, 113246, 116307, 119368],
  'GS-14': [108502, 112119, 115736, 119353, 122970, 126587, 130204, 133821, 137438, 141055],
  'GS-15': [127628, 131882, 136136, 140390, 144644, 148898, 153152, 157406, 161660, 165914],
};

export const MILITARY_YOS_BRACKETS = [
  '<2',
  '2',
  '4',
  '6',
  '8',
  '10',
  '12',
  '14',
  '16',
  '18',
  '20+',
] as const;

export type MilitaryYosBracket = (typeof MILITARY_YOS_BRACKETS)[number];

export const MILITARY_GRADES = [
  'E-1',
  'E-2',
  'E-3',
  'E-4',
  'E-5',
  'E-6',
  'E-7',
  'E-8',
  'E-9',
  'W-1',
  'W-2',
  'W-3',
  'W-4',
  'W-5',
  'O-1',
  'O-2',
  'O-3',
  'O-4',
  'O-5',
  'O-6',
  'O-7',
  'O-8',
  'O-9',
  'O-10',
] as const;

export type MilitaryGrade = (typeof MILITARY_GRADES)[number];

/**
 * Simplified 2026 Military Monthly Basic Pay Table (Monthly USD).
 * Indexed by MILITARY_YOS_BRACKETS: [<2, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20+].
 */
export const MILITARY_MONTHLY_PAY_2026: Record<MilitaryGrade, readonly number[]> = {
  'E-1': [2319, 2319, 2319, 2319, 2319, 2319, 2319, 2319, 2319, 2319, 2319],
  'E-2': [2599, 2599, 2599, 2599, 2599, 2599, 2599, 2599, 2599, 2599, 2599],
  'E-3': [2733, 2905, 3080, 3080, 3080, 3080, 3080, 3080, 3080, 3080, 3080],
  'E-4': [3027, 3182, 3530, 3681, 3681, 3681, 3681, 3681, 3681, 3681, 3681],
  'E-5': [3302, 3525, 3893, 4166, 4451, 4480, 4480, 4480, 4480, 4480, 4480],
  'E-6': [3417, 3761, 4094, 4262, 4641, 4789, 5074, 5162, 5226, 5300, 5300],
  'E-7': [3951, 4312, 4695, 4866, 5159, 5324, 5618, 5862, 6028, 6205, 6274],
  'E-8': [5684, 5684, 5684, 5684, 5684, 5935, 6090, 6277, 6479, 6844, 7029],
  'E-9': [6944, 6944, 6944, 6944, 6944, 6944, 7138, 7337, 7572, 7808, 8187],
  'W-1': [3997, 4428, 4684, 4967, 5413, 5608, 5882, 6151, 6363, 6558, 6794],
  'W-2': [4551, 4981, 5201, 5495, 5953, 6180, 6404, 6677, 6891, 7085, 7318],
  'W-3': [5142, 5576, 5718, 5951, 6409, 6887, 7112, 7372, 7653, 8136, 8462],
  'W-4': [5627, 6053, 6226, 6513, 6796, 7084, 7516, 7894, 8256, 8553, 8840],
  'W-5': [9885, 9885, 9885, 9885, 9885, 9885, 9885, 9885, 9885, 9885, 9885],
  'O-1': [4150, 4320, 5222, 5222, 5222, 5222, 5222, 5222, 5222, 5222, 5222],
  'O-2': [4781, 5446, 6486, 6619, 6619, 6619, 6619, 6619, 6619, 6619, 6619],
  'O-3': [5534, 6273, 7327, 7677, 8062, 8312, 8722, 8935, 8935, 8935, 8935],
  'O-4': [6296, 7287, 7886, 8338, 8822, 9425, 9894, 10221, 10408, 10516, 10516],
  'O-5': [7295, 8220, 8900, 9255, 9468, 9936, 10279, 10722, 11400, 11723, 12042],
  'O-6': [8753, 9616, 10247, 10286, 10727, 10786, 10786, 11398, 12481, 13117, 13753],
  'O-7': [11543, 12079, 12529, 12886, 13244, 13652, 14059, 14468, 15754, 16838, 16838],
  'O-8': [13891, 14346, 14734, 15111, 15741, 15887, 16485, 16656, 17344, 18096, 18790],
  'O-9': [19641, 19641, 19641, 19641, 19641, 19641, 19641, 19641, 19641, 19641, 19641],
  'O-10': [19641, 19641, 19641, 19641, 19641, 19641, 19641, 19641, 19641, 19641, 19641],
};

export type TspFundCode = 'C' | 'S' | 'I' | 'F' | 'G';

export interface TspFundInfo {
  code: TspFundCode;
  name: string;
  subtitle: string;
  defaultReturnPct: number;
  expenseRatioPct: number;
  color: string;
}

export const TSP_FUNDS: Record<TspFundCode, TspFundInfo> = {
  C: {
    code: 'C',
    name: 'C Fund',
    subtitle: 'S&P 500 Large-Cap',
    defaultReturnPct: 10.0,
    expenseRatioPct: 0.036,
    color: '#1e3a8a',
  },
  S: {
    code: 'S',
    name: 'S Fund',
    subtitle: 'Small / Mid-Cap Completion',
    defaultReturnPct: 9.0,
    expenseRatioPct: 0.051,
    color: '#059669',
  },
  I: {
    code: 'I',
    name: 'I Fund',
    subtitle: 'International Equity',
    defaultReturnPct: 6.5,
    expenseRatioPct: 0.048,
    color: '#0284c7',
  },
  F: {
    code: 'F',
    name: 'F Fund',
    subtitle: 'Fixed Income Index',
    defaultReturnPct: 4.5,
    expenseRatioPct: 0.035,
    color: '#64748b',
  },
  G: {
    code: 'G',
    name: 'G Fund',
    subtitle: 'Government Securities',
    defaultReturnPct: 4.0,
    expenseRatioPct: 0.034,
    color: '#94a3b8',
  },
};

export const TSP_FUND_CODES: readonly TspFundCode[] = ['C', 'S', 'I', 'F', 'G'];

export type FundAllocation = Record<TspFundCode, number>;

export interface AllocationPreset {
  id: string;
  label: string;
  allocation: FundAllocation;
}

export const ALLOCATION_PRESETS: AllocationPreset[] = [
  {
    id: '100-c',
    label: '100% C Fund',
    allocation: { C: 100, S: 0, I: 0, F: 0, G: 0 },
  },
  {
    id: '80-20-cs',
    label: '80/20 C/S',
    allocation: { C: 80, S: 20, I: 0, F: 0, G: 0 },
  },
  {
    id: '60-20-20-csi',
    label: '60/20/20 C/S/I',
    allocation: { C: 60, S: 20, I: 20, F: 0, G: 0 },
  },
  {
    id: 'balanced-l',
    label: 'Balanced (L-Fund Style)',
    allocation: { C: 42, S: 12, I: 26, F: 8, G: 12 },
  },
];

export const MFW_RULES = {
  minTotalBalance: 40000,
  minInitialTransfer: 10000,
  maxAllocationRatio: 0.25,
  annualAdminFee: 37,
  annualMaintenanceFee: 95,
  annualFixedFee: 132,
  perTradeFee: 28.75,
  defaultBenchmarkReturnPct: 10.0,
  defaultBenchmarkErPct: 0.04,
} as const;

export const DEFAULT_INFLATION_RATE_PCT = 2.5;
export const SAFE_WITHDRAWAL_RATE = 0.04;

export function lookupGsAnnualPay(
  grade: GsGrade,
  step: GsStep,
  localityId: string
): number {
  const base = GS_BASE_PAY_2026[grade]?.[step - 1] ?? 84938;
  const locality = OPM_LOCALITIES.find((l) => l.id === localityId)?.multiplier ?? 0.1706;
  return Math.round(base * (1 + locality));
}

export function lookupMilitaryAnnualBasicPay(
  grade: MilitaryGrade,
  yos: MilitaryYosBracket
): number {
  const yosIndex = MILITARY_YOS_BRACKETS.indexOf(yos);
  const monthly = MILITARY_MONTHLY_PAY_2026[grade]?.[yosIndex >= 0 ? yosIndex : 0] ?? 4789;
  return Math.round(monthly * 12);
}
