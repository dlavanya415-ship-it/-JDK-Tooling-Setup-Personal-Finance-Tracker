package com.fintrack.level25;

import java.time.LocalDate;
import java.util.Locale;

/**
 * Immutable financial transaction record stored in integer cents to prevent
 * IEEE-754 floating-point rounding drift during aggregation.
 */
public record LedgerRecord(
        long id,
        String category,
        String description,
        long amountCents,
        boolean income,
        LocalDate date
) {
    public static final int MAX_CATEGORY_LENGTH = 40;
    public static final int MAX_DESCRIPTION_LENGTH = 80;
    public static final long MAX_AMOUNT_CENTS = 100_000_000L; // $1,000,000.00 safety ceiling per entry

    public LedgerRecord {
        if (id < 1L) {
            throw new IllegalArgumentException("Record id must be positive: " + id);
        }
        if (amountCents < 0L || amountCents > MAX_AMOUNT_CENTS) {
            throw new IllegalArgumentException(
                    "amountCents out of bounds [0, " + MAX_AMOUNT_CENTS + "]: " + amountCents
            );
        }
        if (date == null) {
            throw new IllegalArgumentException("Record date must not be null");
        }

        category = LedgerEngine.sanitizeInput(category, MAX_CATEGORY_LENGTH).value();
        if (category.isEmpty()) {
            throw new IllegalArgumentException("Record category must not be blank");
        }

        description = LedgerEngine.sanitizeInput(description, MAX_DESCRIPTION_LENGTH).value();
        if (description.isEmpty()) {
            description = "Unlabeled entry";
        }
    }

    /**
     * Signed amount in cents: positive for income, negative for expense.
     */
    public long signedAmountCents() {
        return income ? amountCents : -amountCents;
    }

    /**
     * Human-readable currency string (e.g. {@code +$4,250.00} or {@code -$84.19}).
     */
    public String formattedSignedAmount() {
        long abs = Math.abs(amountCents);
        long dollars = abs / 100L;
        long cents = abs % 100L;
        String sign = income ? "+" : "-";
        return String.format(Locale.ROOT, "%s$%,d.%02d", sign, dollars, cents);
    }
}
