/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useMemo, useRef, useState } from 'react';
import { Download } from 'lucide-react';
import {
  type AppConfigState,
  BrowserLedgerEngine,
  DEFAULT_CONFIG,
} from './lib/ledgerEngine';
import { downloadProjectZip } from './lib/projectFiles';
import { LedgerWorkbenchView } from './components/LedgerWorkbenchView';
import { ProjectFilesView } from './components/ProjectFilesView';
import { TestSuiteView } from './components/TestSuiteView';
import { DocumentationView } from './components/DocumentationView';

type TabId = 'ledger' | 'files' | 'tests' | 'docs';

const NAV_ITEMS: readonly { id: TabId; label: string }[] = [
  { id: 'ledger', label: 'Ledger Engine' },
  { id: 'files', label: 'Project Files' },
  { id: 'tests', label: 'Test Suite' },
  { id: 'docs', label: 'Documentation' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('ledger');
  const [config, setConfig] = useState<AppConfigState>(DEFAULT_CONFIG);
  const [rawQuery, setRawQuery] = useState<string>(DEFAULT_CONFIG.defaultQueryCategory);
  const [seedRevision, setSeedRevision] = useState<number>(0);
  const [downloading, setDownloading] = useState<boolean>(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const engineRef = useRef<BrowserLedgerEngine | null>(null);
  if (engineRef.current === null) {
    const engine = new BrowserLedgerEngine();
    engine.seed(DEFAULT_CONFIG.datasetSize);
    engineRef.current = engine;
  }

  const breakdown = useMemo(() => {
    void seedRevision;
    return engineRef.current!.categoryBreakdown();
  }, [seedRevision]);

  const summary = useMemo(() => {
    void seedRevision;
    return engineRef.current!.query(rawQuery, config);
  }, [rawQuery, config, seedRevision]);

  const preview = useMemo(() => {
    void seedRevision;
    return engineRef.current!.sampleMatches(rawQuery, config.maxQueryLength, 12);
  }, [rawQuery, config.maxQueryLength, seedRevision]);

  const handleApplyConfig = (next: AppConfigState): { error?: string } => {
    try {
      engineRef.current!.seed(next.datasetSize);
      setConfig(next);
      setSeedRevision((v) => v + 1);
      return {};
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Failed to apply configuration.' };
    }
  };

  const handleResetDefaults = () => {
    engineRef.current!.seed(DEFAULT_CONFIG.datasetSize);
    setConfig(DEFAULT_CONFIG);
    setRawQuery(DEFAULT_CONFIG.defaultQueryCategory);
    setSeedRevision((v) => v + 1);
  };

  const handleDownloadZip = async () => {
    setDownloading(true);
    setDownloadError(null);
    try {
      await downloadProjectZip();
    } catch (err) {
      setDownloadError(err instanceof Error ? err.message : 'Could not create ZIP archive.');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F8FA] text-[#111827]">
      {/* 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-20 border-b border-[#E5E7EB] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-8 px-6 py-3.5">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('ledger');
            }}
            className="text-base font-bold tracking-tight text-[#111827] whitespace-nowrap shrink-0"
          >
            FinTrack Level 25
          </a>

          <nav
            aria-label="Primary"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-[#4B5563]"
          >
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] rounded-sm ${
                    active
                      ? 'border-[#1D4ED8] text-[#111827]'
                      : 'border-transparent text-[#4B5563] hover:text-[#111827]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleDownloadZip}
              disabled={downloading}
              className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-md bg-[#1D4ED8] px-4 py-2 text-xs font-medium text-white hover:bg-[#1E40AF] disabled:opacity-60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8]"
            >
              <Download className="h-3.5 w-3.5" />
              {downloading ? 'Packaging…' : 'Download ZIP'}
            </button>
          </div>
        </div>

        {/* Mobile navigation row */}
        <nav
          aria-label="Mobile navigation"
          className="flex md:hidden items-center gap-4 overflow-x-auto border-t border-[#F3F4F6] px-6 py-2 text-xs font-medium"
        >
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`whitespace-nowrap shrink-0 py-1 transition-colors ${
                  active ? 'text-[#1D4ED8] font-semibold' : 'text-[#4B5563]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>

      <main id="top" className="mx-auto w-full max-w-[1280px] flex-1 px-6 py-8">
        {downloadError && (
          <div
            role="alert"
            className="mb-6 rounded-md border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs font-medium text-[#991B1B]"
          >
            {downloadError}
          </div>
        )}

        {activeTab === 'ledger' && (
          <LedgerWorkbenchView
            config={config}
            rawQuery={rawQuery}
            summary={summary}
            preview={preview}
            breakdown={breakdown}
            onQueryChange={setRawQuery}
            onApplyConfig={handleApplyConfig}
            onResetDefaults={handleResetDefaults}
          />
        )}

        {activeTab === 'files' && <ProjectFilesView />}

        {activeTab === 'tests' && <TestSuiteView config={config} />}

        {activeTab === 'docs' && <DocumentationView latestSummary={summary} />}
      </main>

      <footer className="border-t border-[#E5E7EB] bg-white">
        <div className="mx-auto flex max-w-[1280px] flex-col gap-2 px-6 py-4 text-xs text-[#6B7280] sm:flex-row sm:items-center sm:justify-between">
          <span>com.fintrack.level25 · Java 21 · Apache Maven · JUnit 5</span>
          <span>Zero external image calls · Zero hardcoded secrets · Local execution only</span>
        </div>
      </footer>
    </div>
  );
}
