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

export const GS_EX_IV_PAY_CAP_2026 = 195200;

/**
 * 2026 OPM General Schedule Locality Pay Areas.
 * "Rest of U.S." is pinned first for quick access, followed by 55 metro/state
 * locality areas sorted alphabetically. Existing URL-short IDs (rus, dc, sf,
 * ny, la, sea, den, hou, dal, chi) are preserved for shared-link compatibility.
 */
export const OPM_LOCALITIES: LocalityOption[] = [
  { id: 'rus', label: 'Rest of U.S. (+17.06%)', multiplier: 0.1706 },
  { id: 'ak', label: 'Alaska (+32.36%)', multiplier: 0.3236 },
  { id: 'alb', label: 'Albany-Schenectady, NY-MA (+20.77%)', multiplier: 0.2077 },
  { id: 'abq', label: 'Albuquerque-Santa Fe-Las Vegas, NM (+18.33%)', multiplier: 0.1833 },
  { id: 'atl', label: 'Atlanta-Athens-Clarke County-Sandy Springs, GA-AL (+23.79%)', multiplier: 0.2379 },
  { id: 'aus', label: 'Austin-Round Rock-Georgetown, TX (+20.35%)', multiplier: 0.2035 },
  { id: 'bhm', label: 'Birmingham-Hoover-Talladega, AL (+18.24%)', multiplier: 0.1824 },
  { id: 'bos', label: 'Boston-Worcester-Providence, MA-RI-NH-CT-ME-VT (+32.58%)', multiplier: 0.3258 },
  { id: 'buf', label: 'Buffalo-Cheektowaga-Olean, NY (+22.41%)', multiplier: 0.2241 },
  { id: 'clt', label: 'Charlotte-Concord, NC-SC (+19.67%)', multiplier: 0.1967 },
  { id: 'chi', label: 'Chicago-Naperville, IL-IN-WI (+30.86%)', multiplier: 0.3086 },
  { id: 'cin', label: 'Cincinnati-Wilmington-Maysville, OH-KY-IN (+21.93%)', multiplier: 0.2193 },
  { id: 'cle', label: 'Cleveland-Akron-Canton, OH-PA (+22.23%)', multiplier: 0.2223 },
  { id: 'cos', label: 'Colorado Springs, CO (+20.15%)', multiplier: 0.2015 },
  { id: 'cmh', label: 'Columbus-Marion-Zanesville, OH (+22.15%)', multiplier: 0.2215 },
  { id: 'dal', label: 'Dallas-Fort Worth, TX-OK (+27.26%)', multiplier: 0.2726 },
  { id: 'day', label: 'Dayton-Springfield-Kettering, OH (+21.42%)', multiplier: 0.2142 },
  { id: 'den', label: 'Denver-Aurora, CO (+30.52%)', multiplier: 0.3052 },
  { id: 'dsm', label: 'Des Moines-Ames-West Des Moines, IA (+18.01%)', multiplier: 0.1801 },
  { id: 'det', label: 'Detroit-Warren-Ann Arbor, MI (+29.12%)', multiplier: 0.2912 },
  { id: 'fat', label: 'Fresno-Madera-Hanford, CA (+17.65%)', multiplier: 0.1765 },
  { id: 'mdt', label: 'Harrisburg-Lebanon, PA (+19.43%)', multiplier: 0.1943 },
  { id: 'bdl', label: 'Hartford-East Hartford, CT-MA (+32.08%)', multiplier: 0.3208 },
  { id: 'hnl', label: 'Honolulu, HI (+22.21%)', multiplier: 0.2221 },
  { id: 'hou', label: 'Houston-The Woodlands, TX (+35.00%)', multiplier: 0.35 },
  { id: 'hsv', label: 'Huntsville-Decatur, AL-TN (+21.91%)', multiplier: 0.2191 },
  { id: 'ind', label: 'Indianapolis-Carmel-Muncie, IN (+18.15%)', multiplier: 0.1815 },
  { id: 'mci', label: 'Kansas City-Overland Park-Kansas City, MO-KS (+18.97%)', multiplier: 0.1897 },
  { id: 'las', label: 'Las Vegas-Henderson, NV-AZ (+19.57%)', multiplier: 0.1957 },
  { id: 'la', label: 'Los Angeles-Long Beach, CA (+36.47%)', multiplier: 0.3647 },
  { id: 'mia', label: 'Miami-Port St. Lucie-Fort Lauderdale, FL (+24.67%)', multiplier: 0.2467 },
  { id: 'mke', label: 'Milwaukee-Racine-Waukesha, WI (+22.42%)', multiplier: 0.2242 },
  { id: 'msp', label: 'Minneapolis-St. Paul, MN-WI (+27.62%)', multiplier: 0.2762 },
  { id: 'ny', label: 'New York-Newark, NY-NJ-CT-PA (+37.95%)', multiplier: 0.3795 },
  { id: 'oma', label: 'Omaha-Council Bluffs-Fremont, NE-IA (+18.23%)', multiplier: 0.1823 },
  { id: 'mco', label: 'Orlando, FL — Rest of U.S. (+17.06%)', multiplier: 0.1706 },
  { id: 'mlb', label: 'Palm Bay-Melbourne-Titusville, FL (+17.93%)', multiplier: 0.1793 },
  { id: 'phl', label: 'Philadelphia-Reading-Camden, PA-NJ-DE-MD (+28.99%)', multiplier: 0.2899 },
  { id: 'phx', label: 'Phoenix-Mesa, AZ (+22.45%)', multiplier: 0.2245 },
  { id: 'pit', label: 'Pittsburgh-New Castle-Weirton, PA-OH-WV (+21.03%)', multiplier: 0.2103 },
  { id: 'pdx', label: 'Portland-Vancouver-Salem, OR-WA (+26.13%)', multiplier: 0.2613 },
  { id: 'rdu', label: 'Raleigh-Durham-Cary, NC (+22.24%)', multiplier: 0.2224 },
  { id: 'rno', label: 'Reno-Fernley, NV (+17.52%)', multiplier: 0.1752 },
  { id: 'ric', label: 'Richmond, VA (+22.28%)', multiplier: 0.2228 },
  { id: 'roc', label: 'Rochester-Batavia-Seneca Falls, NY (+17.88%)', multiplier: 0.1788 },
  { id: 'sac', label: 'Sacramento-Roseville, CA-NV (+29.76%)', multiplier: 0.2976 },
  { id: 'slc', label: 'Salt Lake City, UT — Rest of U.S. (+17.06%)', multiplier: 0.1706 },
  { id: 'sat', label: 'San Antonio-New Braunfels-Pearsall, TX (+18.78%)', multiplier: 0.1878 },
  { id: 'san', label: 'San Diego-Chula Vista-Carlsbad, CA (+33.72%)', multiplier: 0.3372 },
  { id: 'sf', label: 'San Jose-San Francisco-Oakland, CA (+46.34%)', multiplier: 0.4634 },
  { id: 'sea', label: 'Seattle-Tacoma, WA (+31.57%)', multiplier: 0.3157 },
  { id: 'stl', label: 'St. Louis-St. Charles-Farmington, MO-IL (+20.03%)', multiplier: 0.2003 },
  { id: 'tpa', label: 'Tampa, FL — Rest of U.S. (+17.06%)', multiplier: 0.1706 },
  { id: 'tus', label: 'Tucson-Nogales, AZ (+19.28%)', multiplier: 0.1928 },
  { id: 'orf', label: 'Virginia Beach-Norfolk, VA-NC (+18.80%)', multiplier: 0.188 },
  { id: 'dc', label: 'Washington-Baltimore-Arlington, DC-MD-VA-WV-PA (+33.94%)', multiplier: 0.3394 },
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
 * Official 2026 OPM Federal General Schedule (GS) Base Pay Table (Annual USD before locality).
 * Each grade has Steps 1 through 10 (index 0 = Step 1, index 9 = Step 10).
 */
export const GS_BASE_PAY_2026: Record<GsGrade, readonly number[]> = {
  'GS-1': [22584, 23341, 24092, 24840, 25589, 26028, 26771, 27519, 27550, 28248],
  'GS-2': [25393, 25997, 26839, 27550, 27858, 28677, 29496, 30315, 31134, 31953],
  'GS-3': [27708, 28632, 29556, 30480, 31404, 32328, 33252, 34176, 35100, 36024],
  'GS-4': [31103, 32140, 33177, 34214, 35251, 36288, 37325, 38362, 39399, 40436],
  'GS-5': [34799, 35959, 37119, 38279, 39439, 40599, 41759, 42919, 44079, 45239],
  'GS-6': [38791, 40084, 41377, 42670, 43963, 45256, 46549, 47842, 49135, 50428],
  'GS-7': [43106, 44543, 45980, 47417, 48854, 50291, 51728, 53165, 54602, 56039],
  'GS-8': [47738, 49329, 50920, 52511, 54102, 55693, 57284, 58875, 60466, 62057],
  'GS-9': [52727, 54485, 56243, 58001, 59759, 61517, 63275, 65033, 66791, 68549],
  'GS-10': [58064, 59999, 61934, 63869, 65804, 67739, 69674, 71609, 73544, 75479],
  'GS-11': [63795, 65922, 68049, 70176, 72303, 74430, 76557, 78684, 80811, 82938],
  'GS-12': [76463, 79012, 81561, 84110, 86659, 89208, 91757, 94306, 96855, 99404],
  'GS-13': [90925, 93956, 96987, 100018, 103049, 106080, 109111, 112142, 115173, 118204],
  'GS-14': [107446, 111028, 114610, 118192, 121774, 125356, 128938, 132520, 136102, 139684],
  'GS-15': [126384, 130597, 134810, 139023, 143236, 147449, 151662, 155875, 160088, 164301],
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
  const base = GS_BASE_PAY_2026[grade]?.[step - 1] ?? 84110;
  const locality = OPM_LOCALITIES.find((l) => l.id === localityId)?.multiplier ?? 0.1706;
  return Math.min(GS_EX_IV_PAY_CAP_2026, Math.round(base * (1 + locality)));
}

export function isGsPayCapped(
  grade: GsGrade,
  step: GsStep,
  localityId: string
): boolean {
  const base = GS_BASE_PAY_2026[grade]?.[step - 1] ?? 84110;
  const locality = OPM_LOCALITIES.find((l) => l.id === localityId)?.multiplier ?? 0.1706;
  return Math.round(base * (1 + locality)) > GS_EX_IV_PAY_CAP_2026;
}

export function lookupMilitaryAnnualBasicPay(
  grade: MilitaryGrade,
  yos: MilitaryYosBracket
): number {
  const yosIndex = MILITARY_YOS_BRACKETS.indexOf(yos);
  const monthly = MILITARY_MONTHLY_PAY_2026[grade]?.[yosIndex >= 0 ? yosIndex : 0] ?? 4789;
  return Math.round(monthly * 12);
}
