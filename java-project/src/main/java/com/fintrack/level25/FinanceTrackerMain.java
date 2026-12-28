package com.fintrack.level25;

import java.nio.file.Path;
import java.util.List;

/**
 * CLI entry point for FinTrack Level 25 — JDK Tooling Setup.
 *
 * <p>Arguments (all optional):
 * <ol>
 *   <li>{@code args[0]} — path to properties file (default: {@code config/app.properties})</li>
 *   <li>{@code args[1]} — category query filter (default: {@code default.query.category})</li>
 *   <li>{@code args[2]} — pass {@code --strict-budget} to exit with code 2 on budget violation</li>
 * </ol>
 */
public final class FinanceTrackerMain {

    private static final int EXIT_OK = 0;
    private static final int EXIT_CONFIG_OR_INPUT_ERROR = 1;
    private static final int EXIT_BUDGET_EXCEEDED = 2;

    private FinanceTrackerMain() {
    }

    public static void main(String[] args) {
        int exitCode = run(args);
        if (exitCode != EXIT_OK) {
            System.exit(exitCode);
        }
    }

    /**
     * Testable execution entry point returning a POSIX exit code instead of invoking {@link System#exit(int)}.
     */
    static int run(String[] args) {
        try {
            Path configPath = (args.length >= 1 && !args[0].isBlank())
                    ? Path.of(args[0])
                    : AppConfig.DEFAULT_CONFIG_PATH;

            AppConfig config = AppConfig.loadFrom(configPath, Path.of("").toAbsolutePath().normalize());

            String requestedCategory = (args.length >= 2 && args[1] != null && !args[1].isEmpty())
                    ? args[1]
                    : config.defaultQueryCategory();

            boolean strictBudget = args.length >= 3 && "--strict-budget".equals(args[2]);

            LedgerEngine engine = new LedgerEngine();
            engine.seed(config.datasetSize());

            LedgerSummary summary = engine.query(requestedCategory, config);
            String sourceLabel = (config.sourcePath() != null)
                    ? config.sourcePath().getFileName().toString()
                    : AppConfig.DEFAULT_CONFIG_PATH.toString();

            System.out.println(summary.formattedReport(sourceLabel));

            List<LedgerRecord> preview = engine.sampleMatches(requestedCategory, config.maxQueryLength(), 5);
            if (!preview.isEmpty()) {
                System.out.println(" Sample matching entries (up to 5):");
                for (LedgerRecord record : preview) {
                    System.out.printf(
                            "   #%05d  %s  %-12s  %-28s  %12s%n",
                            record.id(),
                            record.date(),
                            record.category(),
                            truncate(record.description(), 28),
                            record.formattedSignedAmount()
                    );
                }
            } else {
                System.out.println(" No entries matched the requested category.");
            }

            if (strictBudget && !summary.withinAllBudgets()) {
                System.err.println("ERROR: One or more timing budgets were exceeded (--strict-budget enabled).");
                return EXIT_BUDGET_EXCEEDED;
            }

            return EXIT_OK;
        } catch (SecurityException ex) {
            System.err.println("Security error: " + ex.getMessage());
            return EXIT_CONFIG_OR_INPUT_ERROR;
        } catch (IllegalArgumentException | IllegalStateException ex) {
            System.err.println("Configuration or input error: " + ex.getMessage());
            return EXIT_CONFIG_OR_INPUT_ERROR;
        }
    }

    private static String truncate(String text, int maxLen) {
        if (text.length() <= maxLen) {
            return text;
        }
        return text.substring(0, maxLen - 3) + "...";
    }
}
