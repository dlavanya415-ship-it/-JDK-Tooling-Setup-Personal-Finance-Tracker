package com.fintrack.level25;

import java.util.Locale;

/**
 * Immutable summary returned by {@link LedgerEngine#query(String, AppConfig)}.
 * Captures exact-cent aggregates, sanitization flags, and measured timing budgets.
 */
public record LedgerSummary(
        String rawQuery,
        String sanitizedQuery,
        int controlCharsRemoved,
        boolean queryTrimmed,
        boolean queryTruncated,
        int totalRecords,
        int matchedRecords,
        long incomeCents,
        long expenseCents,
        long netCents,
        double seedMs,
        double queryMs,
        long seedBudgetMs,
        long queryBudgetMs,
        boolean withinSeedBudget,
        boolean withinQueryBudget
) {
    /**
     * Returns true if both seeding and query execution completed within configured budgets.
     */
    public boolean withinAllBudgets() {
        return withinSeedBudget && withinQueryBudget;
    }

    /**
     * Formats a monetary amount stored in cents with US-style grouping and two decimals.
     */
    public static String formatCents(long amountCents) {
        boolean negative = amountCents < 0L;
        long abs = negative ? Math.abs(amountCents) : amountCents;
        long dollars = abs / 100L;
        long cents = abs % 100L;
        return String.format(Locale.ROOT, "%s$%,d.%02d", negative ? "-" : "", dollars, cents);
    }

    /**
     * Renders a structured, deterministic CLI report suitable for logs and CI smoke checks.
     */
    public String formattedReport(String configSource) {
        String displayQuery = sanitizedQuery.isEmpty() ? "<ALL>" : sanitizedQuery;
        String hygieneSummary = String.format(
                Locale.ROOT,
                "controlCharsRemoved=%d, trimmed=%s, truncated=%s",
                controlCharsRemoved,
                queryTrimmed,
                queryTruncated
        );

        return String.join(
                System.lineSeparator(),
                "============================================================",
                " FinTrack Level 25 — Personal Finance Ledger Report",
                "============================================================",
                String.format(Locale.ROOT, " Config source   : %s", configSource),
                String.format(Locale.ROOT, " Active query    : %s", displayQuery),
                String.format(Locale.ROOT, " Input hygiene   : %s", hygieneSummary),
                "------------------------------------------------------------",
                String.format(Locale.ROOT, " Total records   : %,d", totalRecords),
                String.format(Locale.ROOT, " Matched records : %,d", matchedRecords),
                String.format(Locale.ROOT, " Total income    : %s", formatCents(incomeCents)),
                String.format(Locale.ROOT, " Total expense   : %s", formatCents(expenseCents)),
                String.format(Locale.ROOT, " Net balance     : %s", formatCents(netCents)),
                "------------------------------------------------------------",
                String.format(
                        Locale.ROOT,
                        " Seed timing     : %.2f ms  (budget: %d ms)  [%s]",
                        seedMs,
                        seedBudgetMs,
                        withinSeedBudget ? "PASS" : "EXCEEDED"
                ),
                String.format(
                        Locale.ROOT,
                        " Query timing    : %.2f ms  (budget: %d ms)  [%s]",
                        queryMs,
                        queryBudgetMs,
                        withinQueryBudget ? "PASS" : "EXCEEDED"
                ),
                "============================================================"
        );
    }
}
