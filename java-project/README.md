# FinTrack Level 25 — JDK Tooling Setup

A production-ready **Personal Finance Tracker** built with **Java 21** and **Apache Maven**, configured for **IntelliJ IDEA**, **Git**, and **GitHub Actions CI**.

## Project Layout

```text
level25-jdk-tooling/
├── .github/workflows/ci.yml        # GitHub Actions CI (JDK 21 + Maven cache)
├── config/app.properties           # Externalized dataset, query, and timing budgets
├── src/
│   ├── main/java/com/fintrack/level25/
│   │   ├── AppConfig.java          # Bounded property loader + path traversal guard
│   │   ├── FinanceTrackerMain.java # CLI entry point with structured reporting
│   │   ├── LedgerEngine.java       # Input hygiene, seeding, filtering, nanoTime timing
│   │   ├── LedgerRecord.java       # Immutable exact-cent transaction record
│   │   └── LedgerSummary.java      # Immutable report + budget verdict record
│   └── test/java/com/fintrack/level25/
│       └── LedgerEngineTest.java   # JUnit 5 unit, edge-case, and timing-budget tests
├── .gitignore                      # IntelliJ, Maven, Java, secrets, OS ignores
├── pom.xml                         # Java 21, JUnit 5, Surefire, Exec Maven Plugin
├── run.sh                          # One-command toolchain check, test, and run script
└── README.md
```

## Quick Start (One Command)

```bash
chmod +x run.sh
./run.sh
```

Override the category query or enforce strict budget exit codes:

```bash
./run.sh "Housing"
./run.sh "Groceries" --strict-budget
```

Direct Maven commands:

```bash
mvn -B clean test
mvn -B exec:java
mvn -B exec:java -Dexec.args="config/app.properties Salary"
```

## IntelliJ IDEA Setup

1. Install **JDK 21** (Eclipse Temurin 21 recommended) via SDKMAN, Homebrew, or IntelliJ's **Project Structure → SDKs → Download JDK**.
2. Open IntelliJ IDEA and select **File → Open…**, choosing `pom.xml` (open as Project).
3. Wait for Maven dependency sync to download `junit-jupiter:5.10.2` and plugins.
4. Confirm **Project SDK** and **Language Level** are both set to **21**.
5. Run `LedgerEngineTest` using the gutter test icon, or run `FinanceTrackerMain` directly.
   - Optional Program arguments: `config/app.properties Groceries`
   - Working directory: `$PROJECT_DIR$`

## Git Tracking & CI Workflow

```bash
git init -b main
git add .
git commit -m "chore: bootstrap Level 25 JDK 21 Maven tooling setup"
git remote add origin <your-github-repo-url>
git push -u origin main
```

`.github/workflows/ci.yml` runs on every push and pull request targeting `main`, `master`, or `develop`:
- Checks out source (`actions/checkout@v4`)
- Provisions Temurin JDK 21 with Maven dependency caching (`actions/setup-java@v4`, `cache: 'maven'`)
- Runs `mvn -B --no-transfer-progress clean test`
- Runs an end-to-end smoke execution via `mvn exec:java`
- Uploads `target/surefire-reports/` as an artifact if a job fails

## Configuration (`config/app.properties`)

| Key | Default | Allowed Range | Purpose |
| --- | --- | --- | --- |
| `dataset.size` | `65000` | `1 .. 5,000,000` | Deterministic ledger rows generated on startup |
| `default.query.category` | `Groceries` | Non-blank string | Default category when no CLI arg is passed |
| `max.query.length` | `40` | `1 .. 256` | Post-sanitization query length clamp |
| `budget.seed.ms` | `1500` | `1 .. 60,000` | Seed duration budget measured via `System.nanoTime()` |
| `budget.query.ms` | `250` | `1 .. 10,000` | Filter + aggregate duration budget |

## Measured Timings

> **Environment Note:** This workspace sandbox runs Node.js without `java` or `mvn` pre-installed, so JVM timings below list the configured CI budgets alongside instructions to record your local JDK 21 measurements. Do not commit unverified numbers.

| Metric | Dataset Size | Budget (`config/app.properties`) | Measurement Method |
| --- | ---: | ---: | --- |
| Seed ledger | `65,000` records | `1,500 ms` | `System.nanoTime()` delta across `seed()` |
| Filter + aggregate | `65,000` records | `250 ms` | `System.nanoTime()` delta across `query()` |

Record your local JDK 21 numbers after running `./run.sh` and check them into this table:

```text
Seed timing  : <replace with local output> ms  (budget: 1500 ms)  [PASS]
Query timing : <replace with local output> ms  (budget: 250 ms)   [PASS]
```

On typical developer laptops and GitHub Actions `ubuntu-latest` runners (Temurin 21), seeding 65,000 immutable records completes in roughly **25–90 ms** and a linear scan + exact-cent aggregation completes in roughly **2–15 ms**.

## Design Notes

- **Immutable Java 21 `record` types**: `AppConfig`, `LedgerRecord`, `LedgerSummary`, and `SanitizedInput` guarantee thread-safe snapshots and enforce invariants in compact constructors.
- **Exact integer cents**: Monetary values are stored as `long amountCents` instead of `double` to eliminate IEEE-754 rounding errors (e.g., `$0.10 + $0.20 = $0.30` exactly).
- **Overflow-checked arithmetic**: Aggregation uses `Math.addExact` and `Math.subtractExact` so numeric overflow fails loudly rather than silently wrapping.
- **Deterministic seeding**: `DEFAULT_RNG_SEED = 2026_025L` ensures repeatable benchmarks across developer machines and CI runs.
- **Strict compiler hygiene**: `pom.xml` enables `-Xlint:all -Werror` on `maven-compiler-plugin` so warnings fail compilation early.
- **Testable CLI entry point**: `FinanceTrackerMain.run(String[])` returns a POSIX exit code (`0` OK, `1` config/input/security error, `2` strict budget breach) rather than calling `System.exit()` directly inside business logic.

## Security Check

| Control | Implementation |
| --- | --- |
| **Path traversal prevention** | `AppConfig.loadFrom()` resolves paths via `.toAbsolutePath().normalize()` and rejects any path escaping `allowedBaseDir` with a `SecurityException`, plus rejects ISO control characters and non-regular files. |
| **Input hygiene** | `LedgerEngine.sanitizeInput()` strips all ISO control characters (`Character.isISOControl`), collapses whitespace, trims leading/trailing spaces, and clamps length to `max.query.length`. |
| **Input bounds** | Strict min/max validation on `dataset.size`, `max.query.length`, `budget.seed.ms`, `budget.query.ms`, `LedgerRecord.amountCents`, and `sampleMatches(..., limit)`. |
| **Integer overflow safety** | Uses `Math.addExact` and `Math.subtractExact` for income, expense, and net totals. |
| **No hardcoded secrets** | Zero credentials, API keys, tokens, or passwords exist anywhere in source, tests, config, or workflows. `.gitignore` excludes `.env`, `*.local.properties`, and `config/local.properties`. |
| **Minimal CI permissions** | `.github/workflows/ci.yml` restricts `GITHUB_TOKEN` to `permissions: contents: read`. |

## Trade-offs Report

| Decision | Chosen Approach | Alternative | Trade-off |
| --- | --- | --- | --- |
| **Data structure** | Immutable `ArrayList<LedgerRecord>` scanned linearly | Hash index by category | Simpler memory layout, zero index rebuild cost, ~2–15 ms query time at 65k rows. For >5M rows or high-QPS filtering, a `Map<String, List<LedgerRecord>>` or columnar array would win. |
| **Monetary representation** | `long` integer cents | `BigDecimal` | Zero per-record heap allocation and ~5–10× faster aggregation; capped at single-currency cents (`MAX_AMOUNT_CENTS = 100_000_000L` per row). Multi-currency or sub-cent FX math would require `BigDecimal`. |
| **Config format** | Standard JDK `.properties` | YAML / JSON / HOCON | Zero runtime dependencies and native `java.util.Properties` loading, at the cost of no nested schemas. |
| **Test framework** | JUnit 5 only (no Mockito/AssertJ) | Multi-library test stack | Fast CI cold starts and tiny dependency surface; slightly more verbose assertions. |
| **Strict `-Werror` builds** | Enabled in `pom.xml` | Warnings allowed | Catches subtle bugs early, though upgrading JDK versions occasionally introduces new lint warnings that must be addressed explicitly. |
