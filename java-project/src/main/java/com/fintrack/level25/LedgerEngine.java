package com.fintrack.level25;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import java.util.Random;

/**
 * Deterministic in-memory Personal Finance ledger engine.
 *
 * <p>Provides strict input hygiene, bounded dataset generation, real-time filtering,
 * overflow-checked integer-cent aggregation, and monotonic {@link System#nanoTime()}
 * measurements for both seeding and query execution.
 */
public final class LedgerEngine {

    private static final long DEFAULT_RNG_SEED = 2026_025L;
    private static final double NANOS_PER_MS = 1_000_000.0;
    private static final LocalDate BASE_DATE = LocalDate.of(2026, 1, 1);

    private static final List<String> CATEGORIES = List.of(
            "Groceries",
            "Salary",
            "Housing",
            "Utilities",
            "Transit",
            "Healthcare",
            "Dining",
            "Investments"
    );

    private static final String[][] DESCRIPTIONS = {
            {"Neighborhood Market", "Organic Produce Co-op", "Fresh Pantry Grocery", "Warehouse Bulk Store"},
            {"Biweekly Payroll Deposit", "Quarterly Performance Bonus", "Engineering Consulting Retainer"},
            {"Monthly Apartment Rent", "Homeowners Insurance", "Maintenance Reserve"},
            {"Municipal Electric Bill", "Fiber Internet Service", "Water & Sanitation"},
            {"Metro Rail Pass", "EV Fast Charging", "City Bike Share"},
            {"Dental Preventive Visit", "Pharmacy Prescription", "Optical Checkup"},
            {"Corner Bakery Lunch", "Ramen House Dinner", "Coffee Roasters"},
            {"Index Fund Contribution", "Treasury Bill Roll", "Dividend Reinvestment"}
    };

    private List<LedgerRecord> records = List.of();
    private double lastSeedMs = 0.0;

    /**
     * Result of running strict hygiene rules on an untrusted string input.
     */
    public record SanitizedInput(
            String raw,
            String value,
            int controlCharsRemoved,
            boolean trimmed,
            boolean truncated
    ) {}

    /**
     * Returns the immutable list of supported ledger categories.
     */
    public static List<String> getCategories() {
        return CATEGORIES;
    }

    /**
     * Strips ISO control characters, collapses repeated internal whitespace, trims ends,
     * and clamps the result to {@code maxLength}.
     */
    public static SanitizedInput sanitizeInput(String raw, int maxLength) {
        if (maxLength < AppConfig.MIN_QUERY_LENGTH || maxLength > AppConfig.MAX_QUERY_LENGTH) {
            throw new IllegalArgumentException(
                    "maxLength out of bounds [" + AppConfig.MIN_QUERY_LENGTH
                            + ", " + AppConfig.MAX_QUERY_LENGTH + "]: " + maxLength
            );
        }

        if (raw == null) {
            return new SanitizedInput("", "", 0, false, false);
        }

        StringBuilder cleaned = new StringBuilder(raw.length());
        int removed = 0;

        for (int i = 0; i < raw.length(); i++) {
            char ch = raw.charAt(i);
            if (Character.isISOControl(ch)) {
                removed++;
                continue;
            }
            cleaned.append(ch);
        }

        String withoutControls = cleaned.toString();
        String trimmed = withoutControls.trim();
        boolean wasTrimmed = trimmed.length() != withoutControls.length();

        String normalized = collapseSpaces(trimmed);
        boolean wasTruncated = normalized.length() > maxLength;
        String finalValue = wasTruncated ? normalized.substring(0, maxLength).trim() : normalized;

        return new SanitizedInput(raw, finalValue, removed, wasTrimmed, wasTruncated);
    }

    private static String collapseSpaces(String input) {
        StringBuilder out = new StringBuilder(input.length());
        boolean prevSpace = false;
        for (int i = 0; i < input.length(); i++) {
            char ch = input.charAt(i);
            if (Character.isWhitespace(ch)) {
                if (!prevSpace) {
                    out.append(' ');
                    prevSpace = true;
                }
            } else {
                out.append(ch);
                prevSpace = false;
            }
        }
        return out.toString();
    }

    /**
     * Populates the engine with {@code datasetSize} deterministic finance records.
     *
     * @return measured seeding duration in milliseconds ({@code System.nanoTime()})
     */
    public double seed(int datasetSize) {
        return seed(datasetSize, DEFAULT_RNG_SEED);
    }

    /**
     * Populates the engine with {@code datasetSize} deterministic records using a caller-supplied seed.
     *
     * @return measured seeding duration in milliseconds
     */
    public double seed(int datasetSize, long rngSeed) {
        if (datasetSize < AppConfig.MIN_DATASET_SIZE || datasetSize > AppConfig.MAX_DATASET_SIZE) {
            throw new IllegalArgumentException(
                    "datasetSize out of bounds [" + AppConfig.MIN_DATASET_SIZE
                            + ", " + AppConfig.MAX_DATASET_SIZE + "]: " + datasetSize
            );
        }

        long startNanos = System.nanoTime();
        Random rng = new Random(rngSeed);
        List<LedgerRecord> generated = new ArrayList<>(datasetSize);

        for (int i = 0; i < datasetSize; i++) {
            int categoryIndex = pickCategoryIndex(rng, i);
            String category = CATEGORIES.get(categoryIndex);
            String[] pool = DESCRIPTIONS[categoryIndex];
            String description = pool[rng.nextInt(pool.length)];

            boolean income = switch (categoryIndex) {
                case 1 -> true;                       // Salary is always income
                case 7 -> rng.nextInt(10) < 6;        // Investments produce dividends/sales 60% of the time
                case 0, 5 -> rng.nextInt(100) < 4;    // Occasional refunds/reimbursements
                default -> false;
            };

            long amountCents = generateAmountCents(rng, categoryIndex, income);
            LocalDate date = BASE_DATE.plusDays(rng.nextInt(365));

            generated.add(new LedgerRecord(i + 1L, category, description, amountCents, income, date));
        }

        this.records = Collections.unmodifiableList(generated);
        this.lastSeedMs = (System.nanoTime() - startNanos) / NANOS_PER_MS;
        return this.lastSeedMs;
    }

    /**
     * Loads a caller-provided list of records (useful for deterministic unit tests).
     */
    public double loadRecords(List<LedgerRecord> customRecords) {
        if (customRecords == null) {
            throw new IllegalArgumentException("customRecords must not be null");
        }
        long startNanos = System.nanoTime();
        this.records = List.copyOf(customRecords);
        this.lastSeedMs = (System.nanoTime() - startNanos) / NANOS_PER_MS;
        return this.lastSeedMs;
    }

    /**
     * Executes a sanitized, case-insensitive filter and exact-cent aggregation using {@link AppConfig}.
     */
    public LedgerSummary query(String rawCategory, AppConfig config) {
        if (config == null) {
            throw new IllegalArgumentException("AppConfig must not be null");
        }
        return query(rawCategory, config.maxQueryLength(), config.seedBudgetMs(), config.queryBudgetMs());
    }

    /**
     * Executes a sanitized, case-insensitive filter and aggregation with explicit limits and budgets.
     */
    public LedgerSummary query(String rawCategory, int maxQueryLength, long seedBudgetMs, long queryBudgetMs) {
        if (seedBudgetMs < AppConfig.MIN_SEED_BUDGET_MS || seedBudgetMs > AppConfig.MAX_SEED_BUDGET_MS) {
            throw new IllegalArgumentException("seedBudgetMs out of bounds: " + seedBudgetMs);
        }
        if (queryBudgetMs < AppConfig.MIN_QUERY_BUDGET_MS || queryBudgetMs > AppConfig.MAX_QUERY_BUDGET_MS) {
            throw new IllegalArgumentException("queryBudgetMs out of bounds: " + queryBudgetMs);
        }

        long startNanos = System.nanoTime();
        SanitizedInput sanitized = sanitizeInput(rawCategory, maxQueryLength);
        String needle = sanitized.value().toLowerCase(Locale.ROOT);
        boolean matchAll = needle.isEmpty();

        int matched = 0;
        long incomeCents = 0L;
        long expenseCents = 0L;

        List<LedgerRecord> snapshot = this.records;
        for (int i = 0; i < snapshot.size(); i++) {
            LedgerRecord record = snapshot.get(i);
            if (!matchAll && !record.category().toLowerCase(Locale.ROOT).equals(needle)) {
                continue;
            }
            matched++;
            if (record.income()) {
                incomeCents = Math.addExact(incomeCents, record.amountCents());
            } else {
                expenseCents = Math.addExact(expenseCents, record.amountCents());
            }
        }

        long netCents = Math.subtractExact(incomeCents, expenseCents);
        double queryMs = (System.nanoTime() - startNanos) / NANOS_PER_MS;

        return new LedgerSummary(
                sanitized.raw(),
                sanitized.value(),
                sanitized.controlCharsRemoved(),
                sanitized.trimmed(),
                sanitized.truncated(),
                snapshot.size(),
                matched,
                incomeCents,
                expenseCents,
                netCents,
                lastSeedMs,
                queryMs,
                seedBudgetMs,
                queryBudgetMs,
                lastSeedMs <= seedBudgetMs,
                queryMs <= queryBudgetMs
        );
    }

    /**
     * Returns up to {@code limit} records matching the sanitized category filter.
     */
    public List<LedgerRecord> sampleMatches(String rawCategory, int maxQueryLength, int limit) {
        if (limit < 0 || limit > 500) {
            throw new IllegalArgumentException("limit out of bounds [0, 500]: " + limit);
        }
        if (limit == 0) {
            return List.of();
        }
        SanitizedInput sanitized = sanitizeInput(rawCategory, maxQueryLength);
        String needle = sanitized.value().toLowerCase(Locale.ROOT);
        boolean matchAll = needle.isEmpty();

        List<LedgerRecord> out = new ArrayList<>(Math.min(limit, 32));
        List<LedgerRecord> snapshot = this.records;
        for (int i = 0; i < snapshot.size() && out.size() < limit; i++) {
            LedgerRecord record = snapshot.get(i);
            if (matchAll || record.category().toLowerCase(Locale.ROOT).equals(needle)) {
                out.add(record);
            }
        }
        return Collections.unmodifiableList(out);
    }

    public int size() {
        return records.size();
    }

    public double lastSeedMs() {
        return lastSeedMs;
    }

    private static int pickCategoryIndex(Random rng, int index) {
        // Ensure realistic distribution with frequent Groceries and Dining entries
        if (index % 17 == 0) {
            return 1; // Salary
        }
        int roll = rng.nextInt(100);
        if (roll < 24) return 0; // Groceries
        if (roll < 34) return 2; // Housing
        if (roll < 46) return 3; // Utilities
        if (roll < 58) return 4; // Transit
        if (roll < 66) return 5; // Healthcare
        if (roll < 86) return 6; // Dining
        return 7;                // Investments
    }

    private static long generateAmountCents(Random rng, int categoryIndex, boolean income) {
        if (income && categoryIndex == 1) {
            return 220_000L + rng.nextInt(260_000); // $2,200 - $4,800
        }
        if (income && categoryIndex == 7) {
            return 8_500L + rng.nextInt(140_000);   // $85 - $1,485
        }
        if (income) {
            return 1_200L + rng.nextInt(14_000);    // $12 - $152 refund
        }

        return switch (categoryIndex) {
            case 0 -> 1_400L + rng.nextInt(19_500);   // Groceries: $14 - $209
            case 2 -> 95_000L + rng.nextInt(145_000); // Housing: $950 - $2,400
            case 3 -> 4_500L + rng.nextInt(18_500);   // Utilities: $45 - $230
            case 4 -> 300L + rng.nextInt(8_500);      // Transit: $3 - $88
            case 5 -> 2_500L + rng.nextInt(42_000);   // Healthcare: $25 - $445
            case 6 -> 900L + rng.nextInt(9_500);      // Dining: $9 - $104
            default -> 15_000L + rng.nextInt(85_000); // Investments: $150 - $1,000
        };
    }
}
