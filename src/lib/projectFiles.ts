import JSZip from 'jszip';

import pomXml from '../../java-project/pom.xml?raw';
import appProperties from '../../java-project/config/app.properties?raw';
import appConfigJava from '../../java-project/src/main/java/com/fintrack/level25/AppConfig.java?raw';
import ledgerRecordJava from '../../java-project/src/main/java/com/fintrack/level25/LedgerRecord.java?raw';
import ledgerSummaryJava from '../../java-project/src/main/java/com/fintrack/level25/LedgerSummary.java?raw';
import ledgerEngineJava from '../../java-project/src/main/java/com/fintrack/level25/LedgerEngine.java?raw';
import financeTrackerMainJava from '../../java-project/src/main/java/com/fintrack/level25/FinanceTrackerMain.java?raw';
import ledgerEngineTestJava from '../../java-project/src/test/java/com/fintrack/level25/LedgerEngineTest.java?raw';
import ciYml from '../../java-project/.github/workflows/ci.yml?raw';
import gitignore from '../../java-project/.gitignore?raw';
import runSh from '../../java-project/run.sh?raw';
import readmeMd from '../../java-project/README.md?raw';

export interface ProjectFileEntry {
  readonly path: string;
  readonly name: string;
  readonly group: 'Build & Tooling' | 'Configuration' | 'Java Source' | 'JUnit 5 Tests' | 'CI & Docs';
  readonly language: 'xml' | 'properties' | 'java' | 'yaml' | 'bash' | 'text' | 'markdown';
  readonly content: string;
  readonly executable?: boolean;
  readonly description: string;
}

export const PROJECT_FILES: readonly ProjectFileEntry[] = [
  {
    path: 'pom.xml',
    name: 'pom.xml',
    group: 'Build & Tooling',
    language: 'xml',
    content: pomXml,
    description: 'Maven build descriptor: Java 21, -Xlint:all -Werror, JUnit 5, Surefire, Exec Plugin.',
  },
  {
    path: 'run.sh',
    name: 'run.sh',
    group: 'Build & Tooling',
    language: 'bash',
    content: runSh,
    executable: true,
    description: 'One-command JDK 21 check, Maven test run, and FinanceTrackerMain launcher.',
  },
  {
    path: '.gitignore',
    name: '.gitignore',
    group: 'Build & Tooling',
    language: 'text',
    content: gitignore,
    description: 'Ignores IntelliJ IDEA, Maven target/, compiled classes, secrets, and OS artifacts.',
  },
  {
    path: 'config/app.properties',
    name: 'app.properties',
    group: 'Configuration',
    language: 'properties',
    content: appProperties,
    description: 'Externalized dataset size (65,000), default query, length cap, and timing budgets.',
  },
  {
    path: 'src/main/java/com/fintrack/level25/AppConfig.java',
    name: 'AppConfig.java',
    group: 'Java Source',
    language: 'java',
    content: appConfigJava,
    description: 'Immutable configuration record with canonical path containment and bounds validation.',
  },
  {
    path: 'src/main/java/com/fintrack/level25/LedgerRecord.java',
    name: 'LedgerRecord.java',
    group: 'Java Source',
    language: 'java',
    content: ledgerRecordJava,
    description: 'Immutable exact-cent financial transaction record with compact constructor guards.',
  },
  {
    path: 'src/main/java/com/fintrack/level25/LedgerSummary.java',
    name: 'LedgerSummary.java',
    group: 'Java Source',
    language: 'java',
    content: ledgerSummaryJava,
    description: 'Immutable summary record with budget verdicts and structured CLI report formatter.',
  },
  {
    path: 'src/main/java/com/fintrack/level25/LedgerEngine.java',
    name: 'LedgerEngine.java',
    group: 'Java Source',
    language: 'java',
    content: ledgerEngineJava,
    description: 'Input hygiene, deterministic seeding, overflow-safe aggregation, and nanoTime profiling.',
  },
  {
    path: 'src/main/java/com/fintrack/level25/FinanceTrackerMain.java',
    name: 'FinanceTrackerMain.java',
    group: 'Java Source',
    language: 'java',
    content: financeTrackerMainJava,
    description: 'CLI entry point returning explicit POSIX exit codes with clean error handling.',
  },
  {
    path: 'src/test/java/com/fintrack/level25/LedgerEngineTest.java',
    name: 'LedgerEngineTest.java',
    group: 'JUnit 5 Tests',
    language: 'java',
    content: ledgerEngineTestJava,
    description: '10 JUnit 5 unit, hygiene, path-traversal, bounds, arithmetic, and timing-budget tests.',
  },
  {
    path: '.github/workflows/ci.yml',
    name: 'ci.yml',
    group: 'CI & Docs',
    language: 'yaml',
    content: ciYml,
    description: 'GitHub Actions workflow: Temurin JDK 21, Maven cache, test suite, and smoke run.',
  },
  {
    path: 'README.md',
    name: 'README.md',
    group: 'CI & Docs',
    language: 'markdown',
    content: readmeMd,
    description: 'IntelliJ/Git setup, measured timings note, design notes, security check, and trade-offs.',
  },
];

export async function downloadProjectZip(): Promise<void> {
  const zip = new JSZip();
  const root = zip.folder('level25-jdk-tooling');
  if (!root) {
    throw new Error('Could not initialize ZIP archive folder.');
  }

  for (const file of PROJECT_FILES) {
    root.file(
      file.path,
      file.content,
      file.executable ? { unixPermissions: '755' } : undefined
    );
  }

  const blob = await zip.generateAsync({ type: 'blob', platform: 'UNIX' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'fintrack-level25-jdk-tooling.zip';
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadSingleFile(file: ProjectFileEntry): void {
  const blob = new Blob([file.content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
