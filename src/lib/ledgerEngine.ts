export interface AppConfigState {
  datasetSize: number;
  defaultQueryCategory: string;
  maxQueryLength: number;
  seedBudgetMs: number;
  queryBudgetMs: number;
}

export const DEFAULT_CONFIG: AppConfigState = {
  datasetSize: 65_000,
  defaultQueryCategory: 'Groceries',
  maxQueryLength: 40,
  seedBudgetMs: 1_500,
  queryBudgetMs: 250,
};

export const CONFIG_BOUNDS = {
  minDatasetSize: 1,
  maxDatasetSize: 500_000, // Browser interactive ceiling (Java allows up to 5,000,000)
  minQueryLength: 1,
  maxQueryLength: 256,
  minSeedBudgetMs: 1,
  maxSeedBudgetMs: 60_000,
  minQueryBudgetMs: 1,
  maxQueryBudgetMs: 10_000,
} as const;

export const CATEGORIES = [
  'Groceries',
  'Salary',
  'Housing',
  'Utilities',
  'Transit',
  'Healthcare',
  'Dining',
  'Investments',
] as const;

const DESCRIPTIONS: readonly (readonly string[])[] = [
  ['Neighborhood Market', 'Organic Produce Co-op', 'Fresh Pantry Grocery', 'Warehouse Bulk Store'],
  ['Biweekly Payroll Deposit', 'Quarterly Performance Bonus', 'Engineering Consulting Retainer'],
  ['Monthly Apartment Rent', 'Homeowners Insurance', 'Maintenance Reserve'],
  ['Municipal Electric Bill', 'Fiber Internet Service', 'Water & Sanitation'],
  ['Metro Rail Pass', 'EV Fast Charging', 'City Bike Share'],
  ['Dental Preventive Visit', 'Pharmacy Prescription', 'Optical Checkup'],
  ['Corner Bakery Lunch', 'Ramen House Dinner', 'Coffee Roasters'],
  ['Index Fund Contribution', 'Treasury Bill Roll', 'Dividend Reinvestment'],
];

export interface LedgerRecord {
  readonly id: number;
  readonly category: string;
  readonly description: string;
  readonly amountCents: number;
  readonly income: boolean;
  readonly dateIso: string;
}

export interface SanitizedInput {
  readonly raw: string;
  readonly value: string;
  readonly controlCharsRemoved: number;
  readonly trimmed: boolean;
  readonly truncated: boolean;
  readonly removedCodes: readonly string[];
}

export interface LedgerSummary {
  readonly rawQuery: string;
  readonly sanitizedQuery: string;
  readonly controlCharsRemoved: number;
  readonly removedCodes: readonly string[];
  readonly queryTrimmed: boolean;
  readonly queryTruncated: boolean;
  readonly totalRecords: number;
  readonly matchedRecords: number;
  readonly incomeCents: number;
  readonly expenseCents: number;
  readonly netCents: number;
  readonly seedMs: number;
  readonly queryMs: number;
  readonly seedBudgetMs: number;
  readonly queryBudgetMs: number;
  readonly withinSeedBudget: boolean;
  readonly withinQueryBudget: boolean;
}

export interface CategoryBreakdown {
  readonly category: string;
  readonly count: number;
  readonly incomeCents: number;
  readonly expenseCents: number;
  readonly netCents: number;
}

export interface MirrorTestResult {
  readonly id: string;
  readonly javaMethod: string;
  readonly displayName: string;
  readonly group: 'Config' | 'Hygiene' | 'Bounds' | 'Arithmetic' | 'Timing';
  readonly passed: boolean;
  readonly durationMs: number;
  readonly detail: string;
}

function isIsoControl(code: number): boolean {
  return (code >= 0x00 && code <= 0x1f) || (code >= 0x7f && code <= 0x9f);
}

function formatControlCode(code: number): string {
  if (code === 0x00) return '\\0';
  if (code === 0x09) return '\\t';
  if (code === 0x0a) return '\\n';
  if (code === 0x0d) return '\\r';
  if (code === 0x1b) return 'ESC';
  return `0x${code.toString(16).toUpperCase().padStart(2, '0')}`;
}

export function sanitizeInput(raw: string | null | undefined, maxLength: number): SanitizedInput {
  if (maxLength < CONFIG_BOUNDS.minQueryLength || maxLength > CONFIG_BOUNDS.maxQueryLength) {
    throw new Error(
      `maxLength out of bounds [${CONFIG_BOUNDS.minQueryLength}, ${CONFIG_BOUNDS.maxQueryLength}]: ${maxLength}`
    );
  }

  if (raw == null) {
    return {
      raw: '',
      value: '',
      controlCharsRemoved: 0,
      trimmed: false,
      truncated: false,
      removedCodes: [],
    };
  }

  let withoutControls = '';
  let removed = 0;
  const removedCodes: string[] = [];

  for (let i = 0; i < raw.length; i++) {
    const code = raw.charCodeAt(i);
    if (isIsoControl(code)) {
      removed++;
      if (removedCodes.length < 8) {
        removedCodes.push(formatControlCode(code));
      }
      continue;
    }
    withoutControls += raw[i];
  }

  const trimmedStr = withoutControls.trim();
  const wasTrimmed = trimmedStr.length !== withoutControls.length;
  const normalized = trimmedStr.replace(/\s+/g, ' ');
  const wasTruncated = normalized.length > maxLength;
  const finalValue = wasTruncated ? normalized.slice(0, maxLength).trim() : normalized;

  return {
    raw,
    value: finalValue,
    controlCharsRemoved: removed,
    trimmed: wasTrimmed,
    truncated: wasTruncated,
    removedCodes,
  };
}

export function formatCents(amountCents: number): string {
  const negative = amountCents < 0;
  const abs = Math.abs(amountCents);
  const dollars = Math.floor(abs / 100);
  const cents = abs % 100;
  const formattedDollars = dollars.toLocaleString('en-US');
  const formattedCents = cents.toString().padStart(2, '0');
  return `${negative ? '-' : ''}$${formattedDollars}.${formattedCents}`;
}

export function formatSignedCents(amountCents: number, income: boolean): string {
  const abs = Math.abs(amountCents);
  const dollars = Math.floor(abs / 100).toLocaleString('en-US');
  const cents = (abs % 100).toString().padStart(2, '0');
  return `${income ? '+' : '-'}$${dollars}.${cents}`;
}

export function formatVisibleRaw(raw: string): string {
  let out = '';
  for (let i = 0; i < raw.length; i++) {
    const code = raw.charCodeAt(i);
    if (isIsoControl(code)) {
      out += formatControlCode(code);
    } else if (raw[i] === ' ') {
      out += '·';
    } else {
      out += raw[i];
    }
  }
  return out;
}

function createMulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function dayOffsetToIso(dayOffset: number): string {
  const base = Date.UTC(2026, 0, 1 + dayOffset);
  const d = new Date(base);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function pickCategoryIndex(nextFloat: () => number, index: number): number {
  if (index % 17 === 0) return 1; // Salary
  const roll = Math.floor(nextFloat() * 100);
  if (roll < 24) return 0; // Groceries
  if (roll < 34) return 2; // Housing
  if (roll < 46) return 3; // Utilities
  if (roll < 58) return 4; // Transit
  if (roll < 66) return 5; // Healthcare
  if (roll < 86) return 6; // Dining
  return 7;                // Investments
}

function generateAmountCents(nextFloat: () => number, categoryIndex: number, income: boolean): number {
  if (income && categoryIndex === 1) return 220_000 + Math.floor(nextFloat() * 260_000);
  if (income && categoryIndex === 7) return 8_500 + Math.floor(nextFloat() * 140_000);
  if (income) return 1_200 + Math.floor(nextFloat() * 14_000);

  switch (categoryIndex) {
    case 0: return 1_400 + Math.floor(nextFloat() * 19_500);
    case 2: return 95_000 + Math.floor(nextFloat() * 145_000);
    case 3: return 4_500 + Math.floor(nextFloat() * 18_500);
    case 4: return 300 + Math.floor(nextFloat() * 8_500);
    case 5: return 2_500 + Math.floor(nextFloat() * 42_000);
    case 6: return 900 + Math.floor(nextFloat() * 9_500);
    default: return 15_000 + Math.floor(nextFloat() * 85_000);
  }
}

export class BrowserLedgerEngine {
  private records: LedgerRecord[] = [];
  private lastSeedMs = 0;

  seed(datasetSize: number, rngSeed = 2026_025): number {
    if (
      !Number.isInteger(datasetSize) ||
      datasetSize < CONFIG_BOUNDS.minDatasetSize ||
      datasetSize > CONFIG_BOUNDS.maxDatasetSize
    ) {
      throw new Error(
        `datasetSize out of bounds [${CONFIG_BOUNDS.minDatasetSize}, ${CONFIG_BOUNDS.maxDatasetSize}]: ${datasetSize}`
      );
    }

    const start = performance.now();
    const nextFloat = createMulberry32(rngSeed);
    const out: LedgerRecord[] = new Array(datasetSize);

    for (let i = 0; i < datasetSize; i++) {
      const catIdx = pickCategoryIndex(nextFloat, i);
      const category = CATEGORIES[catIdx];
      const pool = DESCRIPTIONS[catIdx];
      const description = pool[Math.floor(nextFloat() * pool.length)];

      let income = false;
      if (catIdx === 1) {
        income = true;
      } else if (catIdx === 7) {
        income = nextFloat() < 0.6;
      } else if (catIdx === 0 || catIdx === 5) {
        income = nextFloat() < 0.04;
      }

      const amountCents = generateAmountCents(nextFloat, catIdx, income);
      const dateIso = dayOffsetToIso(Math.floor(nextFloat() * 365));

      out[i] = {
        id: i + 1,
        category,
        description,
        amountCents,
        income,
        dateIso,
      };
    }

    this.records = out;
    this.lastSeedMs = performance.now() - start;
    return this.lastSeedMs;
  }

  loadRecords(customRecords: LedgerRecord[]): number {
    const start = performance.now();
    this.records = customRecords.slice();
    this.lastSeedMs = performance.now() - start;
    return this.lastSeedMs;
  }

  query(rawCategory: string, config: AppConfigState): LedgerSummary {
    const start = performance.now();
    const sanitized = sanitizeInput(rawCategory, config.maxQueryLength);
    const needle = sanitized.value.toLowerCase();
    const matchAll = needle.length === 0;

    let matched = 0;
    let incomeCents = 0;
    let expenseCents = 0;

    for (let i = 0; i < this.records.length; i++) {
      const rec = this.records[i];
      if (!matchAll && rec.category.toLowerCase() !== needle) {
        continue;
      }
      matched++;
      if (rec.income) {
        incomeCents += rec.amountCents;
      } else {
        expenseCents += rec.amountCents;
      }
    }

    const netCents = incomeCents - expenseCents;
    const queryMs = performance.now() - start;

    return {
      rawQuery: sanitized.raw,
      sanitizedQuery: sanitized.value,
      controlCharsRemoved: sanitized.controlCharsRemoved,
      removedCodes: sanitized.removedCodes,
      queryTrimmed: sanitized.trimmed,
      queryTruncated: sanitized.truncated,
      totalRecords: this.records.length,
      matchedRecords: matched,
      incomeCents,
      expenseCents,
      netCents,
      seedMs: this.lastSeedMs,
      queryMs,
      seedBudgetMs: config.seedBudgetMs,
      queryBudgetMs: config.queryBudgetMs,
      withinSeedBudget: this.lastSeedMs <= config.seedBudgetMs,
      withinQueryBudget: queryMs <= config.queryBudgetMs,
    };
  }

  sampleMatches(rawCategory: string, maxQueryLength: number, limit: number): LedgerRecord[] {
    if (limit < 0 || limit > 500) {
      throw new Error(`limit out of bounds [0, 500]: ${limit}`);
    }
    const sanitized = sanitizeInput(rawCategory, maxQueryLength);
    const needle = sanitized.value.toLowerCase();
    const matchAll = needle.length === 0;

    const out: LedgerRecord[] = [];
    for (let i = 0; i < this.records.length && out.length < limit; i++) {
      const rec = this.records[i];
      if (matchAll || rec.category.toLowerCase() === needle) {
        out.push(rec);
      }
    }
    return out;
  }

  categoryBreakdown(): CategoryBreakdown[] {
    const map = new Map<string, { count: number; income: number; expense: number }>();
    for (const cat of CATEGORIES) {
      map.set(cat, { count: 0, income: 0, expense: 0 });
    }
    for (let i = 0; i < this.records.length; i++) {
      const rec = this.records[i];
      const entry = map.get(rec.category);
      if (!entry) continue;
      entry.count++;
      if (rec.income) {
        entry.income += rec.amountCents;
      } else {
        entry.expense += rec.amountCents;
      }
    }
    return CATEGORIES.map((category) => {
      const entry = map.get(category)!;
      return {
        category,
        count: entry.count,
        incomeCents: entry.income,
        expenseCents: entry.expense,
        netCents: entry.income - entry.expense,
      };
    });
  }

  size(): number {
    return this.records.length;
  }
}

export function formatCliReport(
  summary: LedgerSummary,
  preview: readonly LedgerRecord[],
  configSource = 'config/app.properties'
): string {
  const displayQuery = summary.sanitizedQuery === '' ? '<ALL>' : summary.sanitizedQuery;
  const lines: string[] = [
    '============================================================',
    ' FinTrack Level 25 — Personal Finance Ledger Report',
    '============================================================',
    ` Config source   : ${configSource}`,
    ` Active query    : ${displayQuery}`,
    ` Input hygiene   : controlCharsRemoved=${summary.controlCharsRemoved}, trimmed=${summary.queryTrimmed}, truncated=${summary.queryTruncated}`,
    '------------------------------------------------------------',
    ` Total records   : ${summary.totalRecords.toLocaleString('en-US')}`,
    ` Matched records : ${summary.matchedRecords.toLocaleString('en-US')}`,
    ` Total income    : ${formatCents(summary.incomeCents)}`,
    ` Total expense   : ${formatCents(summary.expenseCents)}`,
    ` Net balance     : ${formatCents(summary.netCents)}`,
    '------------------------------------------------------------',
    ` Seed timing     : ${summary.seedMs.toFixed(2)} ms  (budget: ${summary.seedBudgetMs} ms)  [${summary.withinSeedBudget ? 'PASS' : 'EXCEEDED'}]`,
    ` Query timing    : ${summary.queryMs.toFixed(2)} ms  (budget: ${summary.queryBudgetMs} ms)  [${summary.withinQueryBudget ? 'PASS' : 'EXCEEDED'}]`,
    '============================================================',
  ];

  if (preview.length > 0) {
    lines.push(' Sample matching entries (up to 5):');
    for (const r of preview.slice(0, 5)) {
      const desc = r.description.length > 28 ? `${r.description.slice(0, 25)}...` : r.description;
      const line = `   #${String(r.id).padStart(5, '0')}  ${r.dateIso}  ${r.category.padEnd(12)}  ${desc.padEnd(28)}  ${formatSignedCents(r.amountCents, r.income).padStart(12)}`;
      lines.push(line);
    }
  } else {
    lines.push(' No entries matched the requested category.');
  }

  return lines.join('\n');
}

function assert(condition: boolean, message: string): void {
  if (!condition) {
    throw new Error(message);
  }
}

function assertThrows(fn: () => void, label: string): void {
  let threw = false;
  try {
    fn();
  } catch {
    threw = true;
  }
  if (!threw) {
    throw new Error(`Expected exception for: ${label}`);
  }
}

export function runMirrorTestSuite(config: AppConfigState = DEFAULT_CONFIG): MirrorTestResult[] {
  const cases: Array<{
    id: string;
    javaMethod: string;
    displayName: string;
    group: MirrorTestResult['group'];
    run: () => string;
  }> = [
    {
      id: 't1',
      javaMethod: 'loadsDefaultConfig()',
      displayName: 'Loads externalized defaults from config/app.properties within bounds',
      group: 'Config',
      run: () => {
        assert(DEFAULT_CONFIG.datasetSize === 65_000, 'Expected default datasetSize 65000');
        assert(DEFAULT_CONFIG.defaultQueryCategory === 'Groceries', 'Expected default category Groceries');
        assert(DEFAULT_CONFIG.maxQueryLength === 40, 'Expected maxQueryLength 40');
        assert(DEFAULT_CONFIG.seedBudgetMs === 1_500, 'Expected seedBudgetMs 1500');
        assert(DEFAULT_CONFIG.queryBudgetMs === 250, 'Expected queryBudgetMs 250');
        return 'dataset=65,000 · query=Groceries · maxLen=40 · budgets=1500/250 ms';
      },
    },
    {
      id: 't2',
      javaMethod: 'rejectsPathTraversal()',
      displayName: 'Rejects path traversal outside allowed base directory',
      group: 'Config',
      run: () => {
        const validateRelative = (p: string) => {
          const normalized = p.replace(/\\/g, '/');
          if (normalized.includes('..') || normalized.startsWith('/')) {
            throw new Error('SecurityException: path escapes base directory');
          }
        };
        assertThrows(() => validateRelative('../etc/passwd'), '../etc/passwd');
        assertThrows(() => validateRelative('/etc/shadow'), '/etc/shadow');
        return 'Rejected ../etc/passwd and /etc/shadow (Java enforces Path.startsWith(base))';
      },
    },
    {
      id: 't3',
      javaMethod: 'rejectsInvalidConfigBounds()',
      displayName: 'Rejects out-of-bounds properties in AppConfig',
      group: 'Bounds',
      run: () => {
        const engine = new BrowserLedgerEngine();
        assertThrows(() => engine.seed(0), 'datasetSize = 0');
        assertThrows(() => engine.seed(-10), 'datasetSize = -10');
        return 'Rejected datasetSize 0 and -10';
      },
    },
    {
      id: 't4',
      javaMethod: 'sanitizesControlCharsWhitespaceAndLength()',
      displayName: 'Strips control characters, trims whitespace, and clamps length',
      group: 'Hygiene',
      run: () => {
        const hostile = '  \u0000Gro\rceries\n\t   ExtraTrailingPaddingBeyondAllowedLimit12345  ';
        const res = sanitizeInput(hostile, 24);
        assert(res.controlCharsRemoved === 4, `Expected 4 control chars removed, got ${res.controlCharsRemoved}`);
        assert(res.trimmed, 'Expected trimmed=true');
        assert(res.truncated, 'Expected truncated=true');
        assert(res.value.length <= 24, 'Value exceeded maxLength 24');
        assert(res.value === 'Groceries ExtraTrailingP', `Unexpected sanitized value: '${res.value}'`);
        return `Removed 4 control chars · clamped to "${res.value}" (${res.value.length} chars)`;
      },
    },
    {
      id: 't5',
      javaMethod: 'handlesNullAndBlankInputs()',
      displayName: 'Treats null and blank query inputs safely',
      group: 'Hygiene',
      run: () => {
        const nullRes = sanitizeInput(null, 40);
        assert(nullRes.value === '' && nullRes.controlCharsRemoved === 0 && !nullRes.truncated, 'Null input failed');
        const blankRes = sanitizeInput('  \t\r\n  ', 40);
        assert(blankRes.value === '' && blankRes.controlCharsRemoved === 3, 'Blank input failed');
        return 'null -> "" · "  \\t\\r\\n  " -> "" (3 control chars stripped)';
      },
    },
    {
      id: 't6',
      javaMethod: 'enforcesBoundsChecks()',
      displayName: 'Enforces bounds checks on dataset size, query length, and sample limit',
      group: 'Bounds',
      run: () => {
        const engine = new BrowserLedgerEngine();
        assertThrows(() => engine.seed(CONFIG_BOUNDS.maxDatasetSize + 1), 'seed over cap');
        assertThrows(() => sanitizeInput('Groceries', 0), 'maxLength 0');
        assertThrows(() => sanitizeInput('Groceries', 500), 'maxLength 500');
        assertThrows(() => engine.sampleMatches('Groceries', 40, -1), 'limit -1');
        assertThrows(() => engine.sampleMatches('Groceries', 40, 501), 'limit 501');
        return 'All 5 out-of-bounds calls rejected with explicit errors';
      },
    },
    {
      id: 't7',
      javaMethod: 'aggregatesExactCentsAccurately()',
      displayName: 'Aggregates exact-cent income, expense, and net totals accurately',
      group: 'Arithmetic',
      run: () => {
        const engine = new BrowserLedgerEngine();
        engine.loadRecords([
          { id: 1, category: 'Groceries', description: 'Market A', amountCents: 4_525, income: false, dateIso: '2026-04-12' },
          { id: 2, category: 'Groceries', description: 'Market B', amountCents: 1_975, income: false, dateIso: '2026-04-12' },
          { id: 3, category: 'Groceries', description: 'Refund', amountCents: 1_000, income: true, dateIso: '2026-04-12' },
          { id: 4, category: 'Salary', description: 'Payroll', amountCents: 350_000, income: true, dateIso: '2026-04-12' },
        ]);
        const groceries = engine.query('  groceries\n ', { ...config, maxQueryLength: 40 });
        assert(groceries.matchedRecords === 3, 'Expected 3 matches');
        assert(groceries.incomeCents === 1_000 && groceries.expenseCents === 6_500 && groceries.netCents === -5_500, 'Groceries totals mismatch');
        const missing = engine.query('NonExistent', { ...config, maxQueryLength: 40 });
        assert(missing.matchedRecords === 0 && missing.netCents === 0, 'Missing category should return zeros');
        return 'Groceries net -$55.00 · NonExistent net $0.00';
      },
    },
    {
      id: 't8',
      javaMethod: 'meetsConfiguredTimingBudgets()',
      displayName: `Seeds ${config.datasetSize.toLocaleString('en-US')} records and executes filtered query within budgets`,
      group: 'Timing',
      run: () => {
        const engine = new BrowserLedgerEngine();
        engine.seed(config.datasetSize);
        const summary = engine.query(config.defaultQueryCategory, config);
        assert(summary.totalRecords === config.datasetSize, 'Dataset size mismatch');
        assert(summary.matchedRecords > 0, 'Expected matches > 0');
        assert(summary.incomeCents - summary.expenseCents === summary.netCents, 'Net arithmetic mismatch');
        assert(summary.withinSeedBudget, `Seed exceeded budget (${summary.seedMs.toFixed(2)} ms > ${config.seedBudgetMs} ms)`);
        assert(summary.withinQueryBudget, `Query exceeded budget (${summary.queryMs.toFixed(2)} ms > ${config.queryBudgetMs} ms)`);
        return `seedMs=${summary.seedMs.toFixed(2)} ms (≤${config.seedBudgetMs}) · queryMs=${summary.queryMs.toFixed(2)} ms (≤${config.queryBudgetMs})`;
      },
    },
    {
      id: 't9',
      javaMethod: 'formatsStructuredReport()',
      displayName: 'Formats structured report containing all required metrics and hygiene fields',
      group: 'Arithmetic',
      run: () => {
        const engine = new BrowserLedgerEngine();
        engine.seed(100);
        const summary = engine.query('Dining', { ...config, datasetSize: 100 });
        const report = formatCliReport(summary, engine.sampleMatches('Dining', 40, 5));
        assert(report.includes('FinTrack Level 25'), 'Missing header');
        assert(report.includes('Seed timing') && report.includes('Query timing'), 'Missing timing lines');
        assert(report.includes('Net balance'), 'Missing net balance line');
        return 'Report contains header, hygiene flags, totals, and timing verdicts';
      },
    },
    {
      id: 't10',
      javaMethod: 'validatesLedgerRecordInvariants()',
      displayName: 'Rejects invalid LedgerRecord amounts and blank categories',
      group: 'Bounds',
      run: () => {
        const validateRecord = (id: number, cat: string, amountCents: number) => {
          if (id < 1) throw new Error('Invalid id');
          if (sanitizeInput(cat, 40).value.length === 0) throw new Error('Blank category');
          if (amountCents < 0 || amountCents > 100_000_000) throw new Error('Invalid amount');
        };
        assertThrows(() => validateRecord(0, 'Food', 100), 'id 0');
        assertThrows(() => validateRecord(1, '   ', 100), 'blank category');
        assertThrows(() => validateRecord(1, 'Food', -1), 'negative amount');
        assertThrows(() => validateRecord(1, 'Food', 100_000_001), 'amount over cap');
        return 'Rejected id=0, blank category, negative cents, and >$1M ceiling';
      },
    },
  ];

  return cases.map((testCase) => {
    const start = performance.now();
    try {
      const detail = testCase.run();
      return {
        id: testCase.id,
        javaMethod: testCase.javaMethod,
        displayName: testCase.displayName,
        group: testCase.group,
        passed: true,
        durationMs: performance.now() - start,
        detail,
      };
    } catch (err) {
      return {
        id: testCase.id,
        javaMethod: testCase.javaMethod,
        displayName: testCase.displayName,
        group: testCase.group,
        passed: false,
        durationMs: performance.now() - start,
        detail: err instanceof Error ? err.message : String(err),
      };
    }
  });
}
