import { useMemo, useState } from 'react';
import { Copy, Check, Download, FileCode2 } from 'lucide-react';
import { PROJECT_FILES, type ProjectFileEntry, downloadSingleFile } from '../lib/projectFiles';

const GROUP_ORDER: readonly ProjectFileEntry['group'][] = [
  'Build & Tooling',
  'Configuration',
  'Java Source',
  'JUnit 5 Tests',
  'CI & Docs',
];

export function ProjectFilesView() {
  const [selectedPath, setSelectedPath] = useState<string>('pom.xml');
  const [copied, setCopied] = useState(false);

  const selectedFile = useMemo(
    () => PROJECT_FILES.find((f) => f.path === selectedPath) ?? PROJECT_FILES[0],
    [selectedPath]
  );

  const lines = useMemo(() => selectedFile.content.replace(/\n$/, '').split('\n'), [selectedFile]);

  const groupedFiles = useMemo(
    () =>
      GROUP_ORDER.map((group) => ({
        group,
        files: PROJECT_FILES.filter((f) => f.group === group),
      })),
    []
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(selectedFile.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="space-y-6">
      <section>
        <h1 className="text-2xl font-semibold tracking-tight text-[#111827] sm:text-3xl [text-wrap:balance]">
          Java 21 & Maven project files
        </h1>
        <p className="mt-1 text-sm text-[#4B5563]">
          All {PROJECT_FILES.length} files stored in <span className="font-mono text-[#111827]">java-project/</span> — identical to the downloadable ZIP archive.
        </p>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* File Tree */}
        <aside className="border border-[#E5E7EB] bg-white rounded-lg p-4 lg:col-span-4 space-y-5">
          {groupedFiles.map(({ group, files }) => (
            <div key={group}>
              <div className="px-2 pb-1.5 text-xs font-semibold text-[#6B7280]">{group}</div>
              <div className="space-y-0.5">
                {files.map((file) => {
                  const active = file.path === selectedFile.path;
                  const lineCount = file.content.replace(/\n$/, '').split('\n').length;
                  return (
                    <button
                      key={file.path}
                      type="button"
                      onClick={() => {
                        setSelectedPath(file.path);
                        setCopied(false);
                      }}
                      className={`w-full flex items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] ${
                        active
                          ? 'bg-[#EFF6FF] text-[#1D4ED8] font-medium'
                          : 'text-[#374151] hover:bg-[#F3F4F6]'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <FileCode2 className="h-3.5 w-3.5 shrink-0 opacity-75" />
                        <span className="truncate font-mono">{file.name}</span>
                      </span>
                      <span className="shrink-0 font-mono tabular-nums text-[11px] text-[#6B7280]">
                        {lineCount}L
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </aside>

        {/* Code Viewer */}
        <section className="border border-[#E5E7EB] bg-white rounded-lg overflow-hidden lg:col-span-8">
          <div className="flex flex-col gap-3 border-b border-[#E5E7EB] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <div className="font-mono text-sm font-semibold text-[#111827] truncate">
                {selectedFile.path}
              </div>
              <div className="mt-0.5 text-xs text-[#6B7280]">{selectedFile.description}</div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-[#D1D5DB] bg-white px-3 py-1.5 text-xs font-medium text-[#111827] hover:bg-[#F3F4F6] transition-colors"
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
              <button
                type="button"
                onClick={() => downloadSingleFile(selectedFile)}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-[#D1D5DB] bg-white px-3 py-1.5 text-xs font-medium text-[#111827] hover:bg-[#F3F4F6] transition-colors"
              >
                <Download className="h-3.5 w-3.5" />
                Save file
              </button>
            </div>
          </div>

          <div className="bg-[#0F172A] overflow-x-auto max-h-[680px]">
            <table className="w-full border-collapse font-mono text-xs leading-5">
              <tbody>
                {lines.map((line, index) => (
                  <tr key={index} className="hover:bg-slate-800/50">
                    <td className="select-none w-12 px-3 py-0.5 text-right text-slate-500 tabular-nums align-top">
                      {index + 1}
                    </td>
                    <td className="px-3 py-0.5 text-slate-100 whitespace-pre">{line || ' '}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
