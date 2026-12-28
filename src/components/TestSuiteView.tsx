import { useState } from 'react';
import { Play } from 'lucide-react';
import {
  type AppConfigState,
  type MirrorTestResult,
  runMirrorTestSuite,
} from '../lib/ledgerEngine';

interface TestSuiteViewProps {
  config: AppConfigState;
}

export function TestSuiteView({ config }: TestSuiteViewProps) {
  const [results, setResults] = useState<MirrorTestResult[]>(() => runMirrorTestSuite(config));
  const [running, setRunning] = useState(false);

  const handleRunSuite = () => {
    setRunning(true);
    window.setTimeout(() => {
      setResults(runMirrorTestSuite(config));
      setRunning(false);
    }, 30);
  };

  const passedCount = results.filter((r) => r.passed).length;
  const failedCount = results.length - passedCount;
  const totalMs = results.reduce((acc, r) => acc + r.durationMs, 0);

  return (
    <div className="space-y-6">
      <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#111827] sm:text-3xl [text-wrap:balance]">
            JUnit 5 test suite mirror
          </h1>
          <p className="mt-1 text-sm text-[#4B5563]">
            Executes browser assertions mirroring every <span className="font-mono text-[#111827]">@Test</span> in{' '}
            <span className="font-mono text-[#111827]">LedgerEngineTest.java</span> against your active timing budgets.
          </p>
        </div>

        <button
          type="button"
          onClick={handleRunSuite}
          disabled={running}
          className="inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 rounded-md bg-[#1D4ED8] px-4 py-2 text-sm font-medium text-white hover:bg-[#1E40AF] disabled:opacity-60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8]"
        >
          <Play className="h-4 w-4" />
          {running ? 'Running tests…' : 'Run test suite'}
        </button>
      </section>

      <section className="grid grid-cols-1 divide-y divide-[#E5E7EB] border border-[#E5E7EB] bg-white rounded-lg sm:grid-cols-3 sm:divide-y-0 sm:divide-x">
        <div className="p-5">
          <div className="text-xs font-medium text-[#6B7280]">Passed</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-[#15803D]">
            {passedCount} / {results.length}
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs font-medium text-[#6B7280]">Failed</div>
          <div
            className={`mt-1.5 font-mono text-2xl font-semibold tabular-nums ${
              failedCount > 0 ? 'text-[#B91C1C]' : 'text-[#111827]'
            }`}
          >
            {failedCount}
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs font-medium text-[#6B7280]">Total suite duration</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-[#111827]">
            {totalMs.toFixed(2)} ms
          </div>
        </div>
      </section>

      <section className="border border-[#E5E7EB] bg-white rounded-lg overflow-hidden">
        <div className="border-b border-[#E5E7EB] px-5 py-3.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#6B7280]">
          <span className="font-mono text-[#111827] font-medium">
            com.fintrack.level25.LedgerEngineTest
          </span>
          <span>Wired in .github/workflows/ci.yml on every push</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#E5E7EB] bg-[#F9FAFB] text-xs font-medium text-[#6B7280]">
                <th className="px-5 py-2.5">Result</th>
                <th className="px-3 py-2.5">Group</th>
                <th className="px-3 py-2.5">Test method</th>
                <th className="px-3 py-2.5">Verification detail</th>
                <th className="px-5 py-2.5 text-right">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3F4F6]">
              {results.map((r) => (
                <tr key={r.id} className="hover:bg-[#F9FAFB] transition-colors">
                  <td
                    className={`px-5 py-3 font-mono text-xs font-semibold whitespace-nowrap ${
                      r.passed ? 'text-[#15803D]' : 'text-[#B91C1C]'
                    }`}
                  >
                    {r.passed ? 'PASS' : 'FAIL'}
                  </td>
                  <td className="px-3 py-3 text-xs text-[#4B5563] whitespace-nowrap">{r.group}</td>
                  <td className="px-3 py-3">
                    <div className="font-mono text-xs font-medium text-[#111827]">{r.javaMethod}</div>
                    <div className="text-xs text-[#6B7280]">{r.displayName}</div>
                  </td>
                  <td className="px-3 py-3 font-mono text-xs text-[#374151]">{r.detail}</td>
                  <td className="px-5 py-3 text-right font-mono text-xs text-[#6B7280] tabular-nums whitespace-nowrap">
                    {r.durationMs.toFixed(2)} ms
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="border border-[#E5E7EB] bg-white rounded-lg p-5">
        <h2 className="text-sm font-semibold text-[#111827]">Run the real JUnit 5 suite locally</h2>
        <p className="mt-1 text-xs text-[#6B7280]">
          After downloading the project ZIP (or opening <span className="font-mono text-[#111827]">java-project/</span>), run:
        </p>
        <pre className="mt-3 rounded-md bg-[#0F172A] px-4 py-3 text-xs text-slate-100 font-mono overflow-x-auto">
{`chmod +x run.sh
./run.sh

# Or run Maven directly:
mvn -B --no-transfer-progress clean test
mvn -B --no-transfer-progress exec:java -Dexec.args="config/app.properties Groceries"`}
        </pre>
      </section>
    </div>
  );
}
