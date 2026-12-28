package com.fintrack.level25;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.util.List;
import java.util.Properties;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class LedgerEngineTest {

    @Test
    @DisplayName("Loads externalized defaults from config/app.properties within bounds")
    void loadsDefaultConfig() {
        AppConfig config = AppConfig.loadDefault();

        assertEquals(65_000, config.datasetSize());
        assertEquals("Groceries", config.defaultQueryCategory());
        assertEquals(40, config.maxQueryLength());
        assertEquals(1_500L, config.seedBudgetMs());
        assertEquals(250L, config.queryBudgetMs());
    }

    @Test
    @DisplayName("Rejects path traversal outside allowed base directory")
    void rejectsPathTraversal(@TempDir Path baseDir) {
        Path escape = Path.of("..", "etc", "passwd");
        assertThrows(SecurityException.class, () -> AppConfig.loadFrom(escape, baseDir));
    }

    @Test
    @DisplayName("Rejects out-of-bounds properties in AppConfig")
    void rejectsInvalidConfigBounds(@TempDir Path tempDir) throws IOException {
        Path badConfig = tempDir.resolve("bad.properties");
        Files.writeString(
                badConfig,
                """
                dataset.size=0
                default.query.category=Groceries
                max.query.length=40
                budget.seed.ms=1500
                budget.query.ms=250
                """,
                StandardCharsets.UTF_8
        );
        assertThrows(IllegalArgumentException.class, () -> AppConfig.loadFrom(badConfig, tempDir));
    }

    @Test
    @DisplayName("Strips control characters, trims whitespace, and clamps length")
    void sanitizesControlCharsWhitespaceAndLength() {
        String hostile = "  \u0000Gro\rceries\n\t   ExtraTrailingPaddingBeyondAllowedLimit12345  ";
        LedgerEngine.SanitizedInput result = LedgerEngine.sanitizeInput(hostile, 24);

        assertEquals(4, result.controlCharsRemoved());
        assertTrue(result.trimmed());
        assertTrue(result.truncated());
        assertTrue(result.value().length() <= 24);
        assertEquals("Groceries ExtraTrailingP", result.value());
    }

    @Test
    @DisplayName("Treats null and blank query inputs safely")
    void handlesNullAndBlankInputs() {
        LedgerEngine.SanitizedInput nullResult = LedgerEngine.sanitizeInput(null, 40);
        assertEquals("", nullResult.value());
        assertEquals(0, nullResult.controlCharsRemoved());
        assertFalse(nullResult.truncated());

        LedgerEngine.SanitizedInput blankResult = LedgerEngine.sanitizeInput("  \t\r\n  ", 40);
        assertEquals("", blankResult.value());
        assertEquals(3, blankResult.controlCharsRemoved());
    }

    @Test
    @DisplayName("Enforces bounds checks on dataset size, query length, and sample limit")
    void enforcesBoundsChecks() {
        LedgerEngine engine = new LedgerEngine();

        assertThrows(IllegalArgumentException.class, () -> engine.seed(0));
        assertThrows(IllegalArgumentException.class, () -> engine.seed(-10));
        assertThrows(IllegalArgumentException.class, () -> engine.seed(AppConfig.MAX_DATASET_SIZE + 1));
        assertThrows(IllegalArgumentException.class, () -> LedgerEngine.sanitizeInput("Groceries", 0));
        assertThrows(IllegalArgumentException.class, () -> LedgerEngine.sanitizeInput("Groceries", 500));
        assertThrows(IllegalArgumentException.class, () -> engine.sampleMatches("Groceries", 40, -1));
        assertThrows(IllegalArgumentException.class, () -> engine.sampleMatches("Groceries", 40, 501));
    }

    @Test
    @DisplayName("Aggregates exact-cent income, expense, and net totals accurately")
    void aggregatesExactCentsAccurately() {
        LedgerEngine engine = new LedgerEngine();
        LocalDate day = LocalDate.of(2026, 4, 12);

        engine.loadRecords(List.of(
                new LedgerRecord(1, "Groceries", "Market A", 4_525, false, day),
                new LedgerRecord(2, "Groceries", "Market B", 1_975, false, day),
                new LedgerRecord(3, "Groceries", "Refund", 1_000, true, day),
                new LedgerRecord(4, "Salary", "Payroll", 350_000, true, day)
        ));

        LedgerSummary groceries = engine.query("  groceries\n ", 40, 1_500, 250);
        assertEquals(4, groceries.totalRecords());
        assertEquals(3, groceries.matchedRecords());
        assertEquals(1_000L, groceries.incomeCents());
        assertEquals(6_500L, groceries.expenseCents());
        assertEquals(-5_500L, groceries.netCents());
        assertEquals(1, groceries.controlCharsRemoved());

        LedgerSummary missing = engine.query("NonExistent", 40, 1_500, 250);
        assertEquals(0, missing.matchedRecords());
        assertEquals(0L, missing.incomeCents());
        assertEquals(0L, missing.expenseCents());
        assertEquals(0L, missing.netCents());

        LedgerSummary all = engine.query("", 40, 1_500, 250);
        assertEquals(4, all.matchedRecords());
        assertEquals(351_000L, all.incomeCents());
        assertEquals(6_500L, all.expenseCents());
        assertEquals(344_500L, all.netCents());
    }

    @Test
    @DisplayName("Seeds 65,000 records and executes filtered query within configured timing budgets")
    void meetsConfiguredTimingBudgets() {
        AppConfig config = AppConfig.loadDefault();
        LedgerEngine engine = new LedgerEngine();

        double seedMs = engine.seed(config.datasetSize());
        assertEquals(config.datasetSize(), engine.size());
        assertTrue(seedMs >= 0.0);

        LedgerSummary summary = engine.query(config.defaultQueryCategory(), config);
        assertEquals(config.datasetSize(), summary.totalRecords());
        assertTrue(summary.matchedRecords() > 0);
        assertEquals(summary.incomeCents() - summary.expenseCents(), summary.netCents());
        assertTrue(
                summary.withinSeedBudget(),
                () -> "Seed exceeded budget: " + summary.seedMs() + " ms > " + config.seedBudgetMs() + " ms"
        );
        assertTrue(
                summary.withinQueryBudget(),
                () -> "Query exceeded budget: " + summary.queryMs() + " ms > " + config.queryBudgetMs() + " ms"
        );
    }

    @Test
    @DisplayName("Formats structured report containing all required metrics and hygiene fields")
    void formatsStructuredReport() {
        Properties props = new Properties();
        props.setProperty("dataset.size", "100");
        props.setProperty("default.query.category", "Dining");
        props.setProperty("max.query.length", "40");
        props.setProperty("budget.seed.ms", "1500");
        props.setProperty("budget.query.ms", "250");
        AppConfig config = AppConfig.fromProperties(props, Path.of("config/app.properties"));

        LedgerEngine engine = new LedgerEngine();
        engine.seed(config.datasetSize());
        LedgerSummary summary = engine.query("Dining", config);
        String report = summary.formattedReport("config/app.properties");

        assertTrue(report.contains("FinTrack Level 25"));
        assertTrue(report.contains("Dining"));
        assertTrue(report.contains("Seed timing"));
        assertTrue(report.contains("Query timing"));
        assertTrue(report.contains("Net balance"));
    }

    @Test
    @DisplayName("Rejects invalid LedgerRecord amounts and blank categories")
    void validatesLedgerRecordInvariants() {
        LocalDate day = LocalDate.of(2026, 5, 1);
        assertThrows(IllegalArgumentException.class, () -> new LedgerRecord(0, "Food", "Bad id", 100, false, day));
        assertThrows(IllegalArgumentException.class, () -> new LedgerRecord(1, "   ", "Blank cat", 100, false, day));
        assertThrows(IllegalArgumentException.class, () -> new LedgerRecord(1, "Food", "Negative", -1, false, day));
        assertThrows(
                IllegalArgumentException.class,
                () -> new LedgerRecord(1, "Food", "Over cap", LedgerRecord.MAX_AMOUNT_CENTS + 1, false, day)
        );
    }
}
