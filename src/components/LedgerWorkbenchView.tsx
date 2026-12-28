import { useMemo, useState } from 'react';
import { RotateCcw, Play, Copy, Check } from 'lucide-react';
import {
  type AppConfigState,
  type CategoryBreakdown,
  CATEGORIES,
  CONFIG_BOUNDS,
  DEFAULT_CONFIG,
  type LedgerRecord,
  type LedgerSummary,
  formatCents,
  formatCliReport,
  formatSignedCents,
  formatVisibleRaw,
} from '../lib/ledgerEngine';

interface LedgerWorkbenchViewProps {
  config: AppConfigState;
  rawQuery: string;
  summary: LedgerSummary;
  preview: readonly LedgerRecord[];
  breakdown: readonly CategoryBreakdown[];
  onQueryChange: (next: string) => void;
  onApplyConfig: (next: AppConfigState) => { error?: string };
  onResetDefaults: () => void;
}

const HOSTILE_SAMPLE = '  \u0000Gro\rceries\n\t   ExtraPaddingPastConfiguredLengthLimit987654  ';

export function LedgerWorkbenchView({
  config,
  rawQuery,
  summary,
  preview,
  breakdown,
  onQueryChange,
  onApplyConfig,
  onResetDefaults,
}: LedgerWorkbenchViewProps) {
  const [datasetInput, setDatasetInput] = useState(String(config.datasetSize));
  const [maxLenInput, setMaxLenInput] = useState(String(config.maxQueryLength));
  const [seedBudgetInput, setSeedBudgetInput] = useState(String(config.seedBudgetMs));
  const [queryBudgetInput, setQueryBudgetInput] = useState(String(config.queryBudgetMs));
  const [configError, setConfigError] = useState<string | null>(null);
  const [copiedReport, setCopiedReport] = useState(false);

  const cliReport = useMemo(
    () => formatCliReport(summary, preview, 'config/app.properties'),
    [summary, preview]
  );

  const handleApplyConfig = (e: React.FormEvent) => {
    e.preventDefault();
    const datasetSize = Number(datasetInput);
    const maxQueryLength = Number(maxLenInput);
    const seedBudgetMs = Number(seedBudgetInput);
    const queryBudgetMs = Number(queryBudgetInput);

    if (
      !Number.isInteger(datasetSize) ||
      datasetSize < CONFIG_BOUNDS.minDatasetSize ||
      datasetSize > CONFIG_BOUNDS.maxDatasetSize
    ) {
      setConfigError(
        `dataset.size must be an integer between ${CONFIG_BOUNDS.minDatasetSize.toLocaleString('en-US')} and ${CONFIG_BOUNDS.maxDatasetSize.toLocaleString('en-US')}.`
      );
      return;
    }
    if (
      !Number.isInteger(maxQueryLength) ||
      maxQueryLength < CONFIG_BOUNDS.minQueryLength ||
      maxQueryLength > CONFIG_BOUNDS.maxQueryLength
    ) {
      setConfigError(
        `max.query.length must be an integer between ${CONFIG_BOUNDS.minQueryLength} and ${CONFIG_BOUNDS.maxQueryLength}.`
      );
      return;
    }
    if (
      !Number.isInteger(seedBudgetMs) ||
      seedBudgetMs < CONFIG_BOUNDS.minSeedBudgetMs ||
      seedBudgetMs > CONFIG_BOUNDS.maxSeedBudgetMs
    ) {
      setConfigError(
        `budget.seed.ms must be an integer between ${CONFIG_BOUNDS.minSeedBudgetMs} and ${CONFIG_BOUNDS.maxSeedBudgetMs.toLocaleString('en-US')}.`
      );
      return;
    }
    if (
      !Number.isInteger(queryBudgetMs) ||
      queryBudgetMs < CONFIG_BOUNDS.minQueryBudgetMs ||
      queryBudgetMs > CONFIG_BOUNDS.maxQueryBudgetMs
    ) {
      setConfigError(
        `budget.query.ms must be an integer between ${CONFIG_BOUNDS.minQueryBudgetMs} and ${CONFIG_BOUNDS.maxQueryBudgetMs.toLocaleString('en-US')}.`
      );
      return;
    }

    const result = onApplyConfig({
      datasetSize,
      defaultQueryCategory: config.defaultQueryCategory,
      maxQueryLength,
      seedBudgetMs,
      queryBudgetMs,
    });
    setConfigError(result.error ?? null);
  };

  const handleReset = () => {
    setDatasetInput(String(DEFAULT_CONFIG.datasetSize));
    setMaxLenInput(String(DEFAULT_CONFIG.maxQueryLength));
    setSeedBudgetInput(String(DEFAULT_CONFIG.seedBudgetMs));
    setQueryBudgetInput(String(DEFAULT_CONFIG.queryBudgetMs));
    setConfigError(null);
    onResetDefaults();
  };

  const handleCopyReport = async () => {
    try {
      await navigator.clipboard.writeText(cliReport);
      setCopiedReport(true);
      window.setTimeout(() => setCopiedReport(false), 1800);
    } catch {
      setCopiedReport(false);
    }
  };

  const maxCategoryCount = useMemo(
    () => Math.max(1, ...breakdown.map((b) => b.count)),
    [breakdown]
  );

  return (
    <div className="space-y-6">
      {/* Intro & Live Timing Summary */}
      <section className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#111827] sm:text-3xl [text-wrap:balance]">
            Personal Finance Ledger Engine
          </h1>
          <p className="mt-1 text-sm text-[#4B5563]">
            Interactive browser mirror of <span className="font-mono text-[#111827]">LedgerEngine.java</span> running over{' '}
            <span className="font-mono tabular-nums text-[#111827]">{summary.totalRecords.toLocaleString('en-US')}</span>{' '}
            deterministic exact-cent records.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#4B5563] font-mono tabular-nums">
          <span>
            Seed: <strong className="font-medium text-[#111827]">{summary.seedMs.toFixed(2)} ms</strong> / {summary.seedBudgetMs} ms{' '}
            <span className={summary.withinSeedBudget ? 'text-[#15803D]' : 'text-[#B91C1C]'}>
              [{summary.withinSeedBudget ? 'PASS' : 'EXCEEDED'}]
            </span>
          </span>
          <span aria-hidden="true" className="text-[#D1D5DB]">·</span>
          <span>
            Query: <strong className="font-medium text-[#111827]">{summary.queryMs.toFixed(2)} ms</strong> / {summary.queryBudgetMs} ms{' '}
            <span className={summary.withinQueryBudget ? 'text-[#15803D]' : 'text-[#B91C1C]'}>
              [{summary.withinQueryBudget ? 'PASS' : 'EXCEEDED'}]
            </span>
          </span>
        </div>
      </section>

      {/* Primary KPI Strip */}
      <section className="grid grid-cols-1 divide-y divide-[#E5E7EB] border border-[#E5E7EB] bg-white rounded-lg sm:grid-cols-2 sm:divide-y-0 sm:divide-x lg:grid-cols-4">
        <div className="p-5">
          <div className="text-xs font-medium text-[#6B7280]">Matched records</div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#111827]">
            {summary.matchedRecords.toLocaleString('en-US')}
          </div>
          <div className="mt-1 text-xs text-[#6B7280] tabular-nums">
            of {summary.totalRecords.toLocaleString('en-US')} total
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs font-medium text-[#6B7280]">Total income</div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#15803D]">
            {formatCents(summary.incomeCents)}
          </div>
          <div className="mt-1 text-xs text-[#6B7280]">Exact integer cents</div>
        </div>
        <div className="p-5">
          <div className="text-xs font-medium text-[#6B7280]">Total expense</div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#B91C1C]">
            {formatCents(summary.expenseCents)}
          </div>
          <div className="mt-1 text-xs text-[#6B7280]">Exact integer cents</div>
        </div>
        <div className="p-5">
          <div className="text-xs font-medium text-[#6B7280]">Net balance</div>
          <div
            className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${
              summary.netCents >= 0 ? 'text-[#111827]' : 'text-[#B91C1C]'
            }`}
          >
            {formatCents(summary.netCents)}
          </div>
          <div className="mt-1 text-xs text-[#6B7280]">
            {summary.netCents >= 0 ? 'Positive net flow' : 'Net outflow'}
          </div>
        </div>
      </section>

      {/* Main Split: Query + Hygiene + Table | Config + Category Distribution */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left 8 cols */}
        <div className="space-y-6 lg:col-span-8">
          {/* Query & Input Hygiene Panel */}
          <section className="border border-[#E5E7EB] bg-white rounded-lg">
            <div className="p-5 space-y-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-base font-semibold text-[#111827]">Query filter & input hygiene</h2>
                <span className="text-xs text-[#6B7280] font-mono tabular-nums">
                  max.query.length = {config.maxQueryLength}
                </span>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row">
                <label htmlFor="category-query" className="sr-only">
                  Category filter query
                </label>
                <input
                  id="category-query"
                  type="text"
                  value={rawQuery}
                  onChange={(e) => onQueryChange(e.target.value)}
                  placeholder="Type a category (empty matches all records)"
                  className="flex-1 rounded-md border border-[#D1D5DB] bg-white px-3 py-2 text-sm text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 font-mono"
                />
                <button
                  type="button"
                  onClick={() => onQueryChange(HOSTILE_SAMPLE)}
                  className="whitespace-nowrap shrink-0 rounded-md border border-[#D1D5DB] bg-white px-4 py-2 text-sm font-medium text-[#111827] hover:bg-[#F3F4F6] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8]"
                >
                  Test hostile input
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {['', ...CATEGORIES, 'Unknown'].map((cat) => {
                  const label = cat === '' ? 'All categories' : cat;
                  const active = summary.sanitizedQuery.toLowerCase() === cat.toLowerCase() && rawQuery.trim() === cat;
                  return (
                    <button
                      key={label}
                      type="button"
                      onClick={() => onQueryChange(cat)}
                      className={`whitespace-nowrap shrink-0 rounded-md px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] ${
                        active
                          ? 'bg-[#1D4ED8] text-white'
                          : 'bg-[#F3F4F6] text-[#374151] hover:bg-[#E5E7EB]'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Sanitization Trace */}
            <div className="border-t border-[#E5E7EB] bg-[#F9FAFB] px-5 py-3.5 text-xs rounded-b-lg">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div className="min-w-0">
                  <span className="text-[#6B7280]">Raw input: </span>
                  <span className="font-mono text-[#374151] break-all">
                    {rawQuery === '' ? '<empty>' : `"${formatVisibleRaw(rawQuery)}"`}
                  </span>
                </div>
                <div className="min-w-0">
                  <span className="text-[#6B7280]">Sanitized: </span>
                  <span className="font-mono text-[#111827] font-medium break-all">
                    {summary.sanitizedQuery === '' ? '<ALL>' : `"${summary.sanitizedQuery}"`}
                  </span>
                </div>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[#4B5563] font-mono tabular-nums">
                <span>
                  Control chars removed:{' '}
                  <strong className={summary.controlCharsRemoved > 0 ? 'text-[#B45309]' : 'text-[#111827]'}>
                    {summary.controlCharsRemoved}
                  </strong>
                  {summary.removedCodes.length > 0 ? ` (${summary.removedCodes.join(', ')})` : ''}
                </span>
                <span aria-hidden="true" className="text-[#D1D5DB]">·</span>
                <span>Trimmed: {summary.queryTrimmed ? 'yes' : 'no'}</span>
                <span aria-hidden="true" className="text-[#D1D5DB]">·</span>
                <span>Truncated: {summary.queryTruncated ? 'yes' : 'no'}</span>
              </div>
            </div>
          </section>

          {/* Matching Ledger Rows */}
          <section className="border border-[#E5E7EB] bg-white rounded-lg overflow-hidden">
            <div className="flex items-baseline justify-between gap-2 px-5 py-4 border-b border-[#E5E7EB]">
              <h2 className="text-base font-semibold text-[#111827]">Matching ledger sample</h2>
              <span className="text-xs text-[#6B7280] tabular-nums">
                Showing {preview.length} of {summary.matchedRecords.toLocaleString('en-US')}
              </span>
            </div>

            {preview.length === 0 ? (
              <div className="px-5 py-10 text-center">
                <p className="text-sm font-medium text-[#111827]">No matching transactions</p>
                <p className="mt-1 text-xs text-[#6B7280]">
                  Try selecting a category above or clearing the filter to view all records.
                </p>
                <button
                  type="button"
                  onClick={() => onQueryChange(DEFAULT_CONFIG.defaultQueryCategory)}
                  className="mt-4 rounded-md bg-[#1D4ED8] px-4 py-2 text-xs font-medium text-white hover:bg-[#1E40AF] transition-colors"
                >
                  Reset to Groceries
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#E5E7EB] bg-[#F9FAFB] text-xs font-medium text-[#6B7280]">
                      <th className="px-5 py-2.5">ID</th>
                      <th className="px-3 py-2.5">Date</th>
                      <th className="px-3 py-2.5">Category</th>
                      <th className="px-3 py-2.5">Description</th>
                      <th className="px-3 py-2.5">Type</th>
                      <th className="px-5 py-2.5 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F3F4F6]">
                    {preview.map((row) => (
                      <tr key={row.id} className="hover:bg-[#F9FAFB] transition-colors">
                        <td className="px-5 py-2.5 font-mono text-xs text-[#6B7280] tabular-nums whitespace-nowrap">
                          #{String(row.id).padStart(5, '0')}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-xs text-[#374151] tabular-nums whitespace-nowrap">
                          {row.dateIso}
                        </td>
                        <td className="px-3 py-2.5 text-xs font-medium text-[#111827] whitespace-nowrap">
                          {row.category}
                        </td>
                        <td className="px-3 py-2.5 text-xs text-[#4B5563] max-w-[240px] truncate">
                          {row.description}
                        </td>
                        <td
                          className={`px-3 py-2.5 text-xs font-medium whitespace-nowrap ${
                            row.income ? 'text-[#15803D]' : 'text-[#6B7280]'
                          }`}
                        >
                          {row.income ? 'Income' : 'Expense'}
                        </td>
                        <td
                          className={`px-5 py-2.5 text-right font-mono text-xs font-medium tabular-nums whitespace-nowrap ${
                            row.income ? 'text-[#15803D]' : 'text-[#B91C1C]'
                          }`}
                        >
                          {formatSignedCents(row.amountCents, row.income)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Structured CLI Report Preview */}
          <section className="border border-[#E5E7EB] bg-[#0F172A] rounded-lg overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-slate-800 px-5 py-3">
              <span className="text-xs font-medium text-slate-300 font-mono">
                FinanceTrackerMain stdout
              </span>
              <button
                type="button"
                onClick={handleCopyReport}
                className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md border border-slate-700 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors"
              >
                {copiedReport ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedReport ? 'Copied' : 'Copy report'}
              </button>
            </div>
            <pre className="overflow-x-auto p-5 text-xs leading-relaxed text-slate-200 font-mono tabular-nums">
              {cliReport}
            </pre>
          </section>
        </div>

        {/* Right 4 cols */}
        <div className="space-y-6 lg:col-span-4">
          {/* Externalized Config Form */}
          <section className="border border-[#E5E7EB] bg-white rounded-lg p-5">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-base font-semibold text-[#111827]">Runtime configuration</h2>
              <span className="font-mono text-xs text-[#6B7280]">app.properties</span>
            </div>
            <p className="mt-1 text-xs text-[#6B7280]">
              Adjust values to re-seed the engine and verify bounds and timing budgets live.
            </p>

            <form onSubmit={handleApplyConfig} className="mt-4 space-y-3.5">
              <div>
                <label htmlFor="cfg-dataset" className="block text-xs font-medium text-[#374151] font-mono">
                  dataset.size
                </label>
                <input
                  id="cfg-dataset"
                  type="number"
                  min={CONFIG_BOUNDS.minDatasetSize}
                  max={CONFIG_BOUNDS.maxDatasetSize}
                  value={datasetInput}
                  onChange={(e) => setDatasetInput(e.target.value)}
                  className="mt-1 w-full rounded-md border border-[#D1D5DB] px-3 py-1.5 font-mono text-sm tabular-nums text-[#111827] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
                />
              </div>

              <div>
                <label htmlFor="cfg-maxlen" className="block text-xs font-medium text-[#374151] font-mono">
                  max.query.length
                </label>
                <input
                  id="cfg-maxlen"
                  type="number"
                  min={CONFIG_BOUNDS.minQueryLength}
                  max={CONFIG_BOUNDS.maxQueryLength}
                  value={maxLenInput}
                  onChange={(e) => setMaxLenInput(e.target.value)}
                  className="mt-1 w-full rounded-md border border-[#D1D5DB] px-3 py-1.5 font-mono text-sm tabular-nums text-[#111827] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="cfg-seed-budget" className="block text-xs font-medium text-[#374151] font-mono">
                    budget.seed.ms
                  </label>
                  <input
                    id="cfg-seed-budget"
                    type="number"
                    min={CONFIG_BOUNDS.minSeedBudgetMs}
                    max={CONFIG_BOUNDS.maxSeedBudgetMs}
                    value={seedBudgetInput}
                    onChange={(e) => setSeedBudgetInput(e.target.value)}
                    className="mt-1 w-full rounded-md border border-[#D1D5DB] px-3 py-1.5 font-mono text-sm tabular-nums text-[#111827] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
                  />
                </div>
                <div>
                  <label htmlFor="cfg-query-budget" className="block text-xs font-medium text-[#374151] font-mono">
                    budget.query.ms
                  </label>
                  <input
                    id="cfg-query-budget"
                    type="number"
                    min={CONFIG_BOUNDS.minQueryBudgetMs}
                    max={CONFIG_BOUNDS.maxQueryBudgetMs}
                    value={queryBudgetInput}
                    onChange={(e) => setQueryBudgetInput(e.target.value)}
                    className="mt-1 w-full rounded-md border border-[#D1D5DB] px-3 py-1.5 font-mono text-sm tabular-nums text-[#111827] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
                  />
                </div>
              </div>

              {configError && (
                <p role="alert" className="text-xs font-medium text-[#B91C1C]">
                  {configError}
                </p>
              )}

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="submit"
                  className="inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-md bg-[#1D4ED8] px-4 py-2 text-xs font-medium text-white hover:bg-[#1E40AF] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8]"
                >
                  <Play className="h-3.5 w-3.5" />
                  Apply & reseed
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center justify-center gap-1 whitespace-nowrap rounded-md border border-[#D1D5DB] bg-white px-3 py-2 text-xs font-medium text-[#374151] hover:bg-[#F3F4F6] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8]"
                  aria-label="Reset configuration to defaults"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset
                </button>
              </div>
            </form>
          </section>

          {/* Category Distribution */}
          <section className="border border-[#E5E7EB] bg-white rounded-lg p-5">
            <h2 className="text-base font-semibold text-[#111827]">Category distribution</h2>
            <p className="mt-1 text-xs text-[#6B7280]">
              Click any category to filter the ledger immediately.
            </p>

            <div className="mt-4 divide-y divide-[#F3F4F6]">
              {breakdown.map((item) => {
                const widthPct = Math.max(4, Math.round((item.count / maxCategoryCount) * 100));
                const isSelected = summary.sanitizedQuery.toLowerCase() === item.category.toLowerCase();
                return (
                  <button
                    key={item.category}
                    type="button"
                    onClick={() => onQueryChange(item.category)}
                    className={`w-full py-2.5 text-left transition-colors hover:bg-[#F9FAFB] rounded px-1 -mx-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] ${
                      isSelected ? 'bg-[#EFF6FF]' : ''
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <span className={`font-medium ${isSelected ? 'text-[#1D4ED8]' : 'text-[#111827]'}`}>
                        {item.category}
                      </span>
                      <span className="font-mono tabular-nums text-[#6B7280]">
                        {item.count.toLocaleString('en-US')} rows · {formatCents(item.netCents)}
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full rounded bg-[#F3F4F6] overflow-hidden">
                      <div
                        className={`h-full rounded ${isSelected ? 'bg-[#1D4ED8]' : 'bg-[#94A3B8]'}`}
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
