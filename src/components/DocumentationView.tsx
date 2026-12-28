import type { LedgerSummary } from '../lib/ledgerEngine';

interface DocumentationViewProps {
  latestSummary: LedgerSummary;
}

const SECURITY_CONTROLS = [
  {
    control: 'Path traversal prevention',
    detail:
      'AppConfig.loadFrom() canonicalizes paths with toAbsolutePath().normalize() and throws SecurityException if the target escapes allowedBaseDir. Control characters and non-regular files are rejected.',
  },
  {
    control: 'Input hygiene',
    detail:
      'LedgerEngine.sanitizeInput() strips all ISO control characters (Character.isISOControl), collapses repeated whitespace, trims leading/trailing spaces, and clamps strictly to max.query.length.',
  },
  {
    control: 'Strict bounds checks',
    detail:
      'Validates min/max bounds for dataset.size (1..5,000,000), max.query.length (1..256), budget.seed.ms (1..60,000), budget.query.ms (1..10,000), amountCents (0..100,000,000), and sampleMatches limit (0..500).',
  },
  {
    control: 'Integer overflow protection',
    detail:
      'Aggregations use Math.addExact() and Math.subtractExact() so overflow throws ArithmeticException instead of silently wrapping balances.',
  },
  {
    control: 'Zero hardcoded secrets',
    detail:
      'No credentials, API keys, tokens, or passwords appear in source, tests, config, or workflows. .gitignore excludes .env, *.local.properties, and config/local.properties.',
  },
  {
    control: 'Least-privilege CI',
    detail:
      '.github/workflows/ci.yml sets permissions: contents: read, pins action majors (@v4), and uses Temurin JDK 21 with Maven caching.',
  },
] as const;

const TRADEOFFS = [
  {
    area: 'Storage layout',
    chosen: 'Immutable ArrayList scanned linearly',
    alternative: 'Hash index grouped by category',
    note: 'Zero index-build overhead and simple memory footprint. Linear scanning comfortably meets the 250 ms budget at 65,000 rows; a Map index wins beyond ~5M rows or high-QPS traffic.',
  },
  {
    area: 'Money math',
    chosen: 'long integer cents',
    alternative: 'BigDecimal',
    note: 'Eliminates per-row heap allocations and IEEE-754 rounding drift. Multi-currency or sub-cent FX accounting would justify BigDecimal.',
  },
  {
    area: 'Config format',
    chosen: 'JDK java.util.Properties',
    alternative: 'YAML / JSON / HOCON',
    note: 'Zero extra runtime dependencies and instant parsing, trading away nested schemas.',
  },
  {
    area: 'Test dependencies',
    chosen: 'JUnit 5 only',
    alternative: 'JUnit + AssertJ + Mockito',
    note: 'Fast CI caching and minimal attack surface; slightly more verbose assertion syntax.',
  },
  {
    area: 'Compiler flags',
    chosen: '-Xlint:all -Werror',
    alternative: 'Default javac warnings',
    note: 'Prevents dead code and subtle type bugs from shipping, though future JDK upgrades may surface new lint warnings to resolve.',
  },
] as const;

export function DocumentationView({ latestSummary }: DocumentationViewProps) {
  return (
    <div className="space-y-8">
      <section>
        <h1 className="text-2xl font-semibold tracking-tight text-[#111827] sm:text-3xl [text-wrap:balance]">
          Setup, security & trade-offs report
        </h1>
        <p className="mt-1 text-sm text-[#4B5563]">
          Complete engineering documentation bundled in <span className="font-mono text-[#111827]">README.md</span>.
        </p>
      </section>

      {/* Measured Timings */}
      <section className="border border-[#E5E7EB] bg-white rounded-lg p-6 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-[#111827]">Measured timings & budget status</h2>
          <p className="mt-1 text-xs text-[#6B7280]">
            Note: Java and Maven are not pre-installed inside this web preview container. Live numbers below reflect this browser&apos;s TypeScript mirror over{' '}
            <span className="font-mono tabular-nums">{latestSummary.totalRecords.toLocaleString('en-US')}</span> records; record your local Temurin 21 numbers after running <span className="font-mono">./run.sh</span>.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#E5E7EB] text-[#6B7280] font-medium">
                <th className="py-2 pr-4">Operation</th>
                <th className="py-2 px-4 text-right">Dataset</th>
                <th className="py-2 px-4 text-right">Configured budget</th>
                <th className="py-2 px-4 text-right">Live browser mirror</th>
                <th className="py-2 pl-4">Verdict</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3F4F6] font-mono tabular-nums">
              <tr>
                <td className="py-2.5 pr-4 font-sans text-[#111827] font-medium">Seed ledger</td>
                <td className="py-2.5 px-4 text-right text-[#374151]">
                  {latestSummary.totalRecords.toLocaleString('en-US')}
                </td>
                <td className="py-2.5 px-4 text-right text-[#374151]">
                  {latestSummary.seedBudgetMs.toLocaleString('en-US')} ms
                </td>
                <td className="py-2.5 px-4 text-right text-[#111827]">
                  {latestSummary.seedMs.toFixed(2)} ms
                </td>
                <td
                  className={`py-2.5 pl-4 font-semibold ${
                    latestSummary.withinSeedBudget ? 'text-[#15803D]' : 'text-[#B91C1C]'
                  }`}
                >
                  {latestSummary.withinSeedBudget ? 'PASS' : 'EXCEEDED'}
                </td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-sans text-[#111827] font-medium">Filter & aggregate</td>
                <td className="py-2.5 px-4 text-right text-[#374151]">
                  {latestSummary.totalRecords.toLocaleString('en-US')}
                </td>
                <td className="py-2.5 px-4 text-right text-[#374151]">
                  {latestSummary.queryBudgetMs.toLocaleString('en-US')} ms
                </td>
                <td className="py-2.5 px-4 text-right text-[#111827]">
                  {latestSummary.queryMs.toFixed(2)} ms
                </td>
                <td
                  className={`py-2.5 pl-4 font-semibold ${
                    latestSummary.withinQueryBudget ? 'text-[#15803D]' : 'text-[#B91C1C]'
                  }`}
                >
                  {latestSummary.withinQueryBudget ? 'PASS' : 'EXCEEDED'}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* IntelliJ & Git Setup */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="border border-[#E5E7EB] bg-white rounded-lg p-6 space-y-3">
          <h2 className="text-base font-semibold text-[#111827]">IntelliJ IDEA setup</h2>
          <ol className="list-decimal list-inside space-y-2 text-sm text-[#374151]">
            <li>Install Eclipse Temurin JDK 21 (SDKMAN, Homebrew, or IntelliJ SDK downloader).</li>
            <li>Unzip the downloaded bundle and open <span className="font-mono text-xs text-[#111827]">pom.xml</span> as a Maven project.</li>
            <li>Allow Maven to sync <span className="font-mono text-xs text-[#111827]">junit-jupiter:5.10.2</span> and plugins.</li>
            <li>Verify both Project SDK and Language Level are set to <span className="font-mono text-xs text-[#111827]">21</span>.</li>
            <li>Run <span className="font-mono text-xs text-[#111827]">LedgerEngineTest</span> or <span className="font-mono text-xs text-[#111827]">FinanceTrackerMain</span> from the editor gutter.</li>
          </ol>
        </section>

        <section className="border border-[#E5E7EB] bg-white rounded-lg p-6 space-y-3">
          <h2 className="text-base font-semibold text-[#111827]">Git tracking & GitHub Actions</h2>
          <pre className="rounded-md bg-[#0F172A] px-4 py-3 text-xs leading-relaxed text-slate-100 font-mono overflow-x-auto">
{`git init -b main
git add .
git commit -m "chore: bootstrap Level 25 JDK 21 Maven setup"
git remote add origin <your-repo-url>
git push -u origin main`}
          </pre>
          <p className="text-xs text-[#6B7280]">
            Every push triggers <span className="font-mono text-[#111827]">.github/workflows/ci.yml</span> on{' '}
            <span className="font-mono">ubuntu-latest</span> with Temurin 21, Maven cache, <span className="font-mono">mvn clean test</span>, and a CLI smoke execution.
          </p>
        </section>
      </div>

      {/* Security Check */}
      <section className="border border-[#E5E7EB] bg-white rounded-lg overflow-hidden">
        <div className="border-b border-[#E5E7EB] px-6 py-4">
          <h2 className="text-base font-semibold text-[#111827]">Security check</h2>
        </div>
        <div className="divide-y divide-[#F3F4F6]">
          {SECURITY_CONTROLS.map((row) => (
            <div key={row.control} className="grid grid-cols-1 gap-1 px-6 py-3.5 sm:grid-cols-12 sm:gap-4">
              <div className="text-sm font-medium text-[#111827] sm:col-span-4">{row.control}</div>
              <div className="text-sm text-[#4B5563] sm:col-span-8">{row.detail}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Trade-offs */}
      <section className="border border-[#E5E7EB] bg-white rounded-lg overflow-hidden">
        <div className="border-b border-[#E5E7EB] px-6 py-4">
          <h2 className="text-base font-semibold text-[#111827]">Engineering trade-offs report</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#E5E7EB] bg-[#F9FAFB] text-xs font-medium text-[#6B7280]">
                <th className="px-6 py-2.5">Area</th>
                <th className="px-3 py-2.5">Chosen</th>
                <th className="px-3 py-2.5">Alternative</th>
                <th className="px-6 py-2.5">Rationale</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3F4F6]">
              {TRADEOFFS.map((item) => (
                <tr key={item.area} className="align-top">
                  <td className="px-6 py-3 font-medium text-[#111827] whitespace-nowrap">{item.area}</td>
                  <td className="px-3 py-3 text-xs font-mono text-[#1D4ED8] whitespace-nowrap">{item.chosen}</td>
                  <td className="px-3 py-3 text-xs text-[#6B7280] whitespace-nowrap">{item.alternative}</td>
                  <td className="px-6 py-3 text-xs text-[#4B5563] leading-relaxed">{item.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
