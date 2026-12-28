package com.fintrack.level25;

import java.io.IOException;
import java.io.Reader;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Properties;

/**
 * Immutable runtime configuration loaded from {@code config/app.properties}.
 *
 * <p>Enforces canonical path containment within the working directory (when loading
 * relative paths), strict numeric bounds, and input hygiene on string properties.
 */
public record AppConfig(
        int datasetSize,
        String defaultQueryCategory,
        int maxQueryLength,
        long seedBudgetMs,
        long queryBudgetMs,
        Path sourcePath
) {
    public static final Path DEFAULT_CONFIG_PATH = Path.of("config", "app.properties");

    public static final int MIN_DATASET_SIZE = 1;
    public static final int MAX_DATASET_SIZE = 5_000_000;

    public static final int MIN_QUERY_LENGTH = 1;
    public static final int MAX_QUERY_LENGTH = 256;

    public static final long MIN_SEED_BUDGET_MS = 1L;
    public static final long MAX_SEED_BUDGET_MS = 60_000L;

    public static final long MIN_QUERY_BUDGET_MS = 1L;
    public static final long MAX_QUERY_BUDGET_MS = 10_000L;

    public AppConfig {
        validateInt("dataset.size", datasetSize, MIN_DATASET_SIZE, MAX_DATASET_SIZE);
        validateInt("max.query.length", maxQueryLength, MIN_QUERY_LENGTH, MAX_QUERY_LENGTH);
        validateLong("budget.seed.ms", seedBudgetMs, MIN_SEED_BUDGET_MS, MAX_SEED_BUDGET_MS);
        validateLong("budget.query.ms", queryBudgetMs, MIN_QUERY_BUDGET_MS, MAX_QUERY_BUDGET_MS);

        if (defaultQueryCategory == null) {
            throw new IllegalArgumentException("default.query.category must not be null");
        }
        String sanitizedCategory = LedgerEngine.sanitizeInput(defaultQueryCategory, maxQueryLength).value();
        if (sanitizedCategory.isEmpty()) {
            throw new IllegalArgumentException("default.query.category must not be blank");
        }
        defaultQueryCategory = sanitizedCategory;

        if (sourcePath != null) {
            sourcePath = sourcePath.toAbsolutePath().normalize();
        }
    }

    /**
     * Loads configuration from {@code config/app.properties} relative to the current directory.
     */
    public static AppConfig loadDefault() {
        return loadFrom(DEFAULT_CONFIG_PATH, Path.of("").toAbsolutePath().normalize());
    }

    /**
     * Loads configuration from the supplied path, ensuring it resolves inside {@code allowedBaseDir}.
     *
     * @param configPath     path to the {@code .properties} file (absolute or relative)
     * @param allowedBaseDir root directory that {@code configPath} must reside within
     */
    public static AppConfig loadFrom(Path configPath, Path allowedBaseDir) {
        if (configPath == null) {
            throw new IllegalArgumentException("Configuration path must not be null");
        }
        if (allowedBaseDir == null) {
            throw new IllegalArgumentException("Allowed base directory must not be null");
        }

        String rawPathText = configPath.toString();
        for (int i = 0; i < rawPathText.length(); i++) {
            if (Character.isISOControl(rawPathText.charAt(i))) {
                throw new IllegalArgumentException("Configuration path contains illegal control characters");
            }
        }

        Path base = allowedBaseDir.toAbsolutePath().normalize();
        Path resolved = base.resolve(configPath).toAbsolutePath().normalize();

        if (!resolved.startsWith(base)) {
            throw new SecurityException(
                    "Configuration path escapes allowed base directory: " + configPath
            );
        }
        if (!Files.exists(resolved)) {
            throw new IllegalArgumentException("Configuration file not found: " + resolved);
        }
        if (!Files.isRegularFile(resolved)) {
            throw new IllegalArgumentException("Configuration path is not a regular file: " + resolved);
        }
        if (!Files.isReadable(resolved)) {
            throw new IllegalArgumentException("Configuration file is not readable: " + resolved);
        }

        Properties properties = new Properties();
        try (Reader reader = Files.newBufferedReader(resolved, StandardCharsets.UTF_8)) {
            properties.load(reader);
        } catch (IOException ex) {
            throw new IllegalStateException("Failed to read configuration file: " + resolved, ex);
        }

        return fromProperties(properties, resolved);
    }

    /**
     * Parses and validates an {@link AppConfig} from an already-loaded {@link Properties} instance.
     */
    public static AppConfig fromProperties(Properties properties, Path sourcePath) {
        if (properties == null) {
            throw new IllegalArgumentException("Properties must not be null");
        }

        int datasetSize = parseRequiredInt(properties, "dataset.size", MIN_DATASET_SIZE, MAX_DATASET_SIZE);
        int maxQueryLength = parseRequiredInt(properties, "max.query.length", MIN_QUERY_LENGTH, MAX_QUERY_LENGTH);
        long seedBudgetMs = parseRequiredLong(properties, "budget.seed.ms", MIN_SEED_BUDGET_MS, MAX_SEED_BUDGET_MS);
        long queryBudgetMs = parseRequiredLong(properties, "budget.query.ms", MIN_QUERY_BUDGET_MS, MAX_QUERY_BUDGET_MS);

        String rawCategory = requireProperty(properties, "default.query.category");
        String sanitizedCategory = LedgerEngine.sanitizeInput(rawCategory, maxQueryLength).value();
        if (sanitizedCategory.isEmpty()) {
            throw new IllegalArgumentException("Property 'default.query.category' must not be blank");
        }

        return new AppConfig(
                datasetSize,
                sanitizedCategory,
                maxQueryLength,
                seedBudgetMs,
                queryBudgetMs,
                sourcePath
        );
    }

    private static String requireProperty(Properties properties, String key) {
        String value = properties.getProperty(key);
        if (value == null) {
            throw new IllegalArgumentException("Missing required property: " + key);
        }
        return value;
    }

    private static int parseRequiredInt(Properties properties, String key, int min, int max) {
        String raw = LedgerEngine.sanitizeInput(requireProperty(properties, key), 32).value();
        int parsed;
        try {
            parsed = Integer.parseInt(raw);
        } catch (NumberFormatException ex) {
            throw new IllegalArgumentException("Property '" + key + "' must be a valid integer: '" + raw + "'", ex);
        }
        validateInt(key, parsed, min, max);
        return parsed;
    }

    private static long parseRequiredLong(Properties properties, String key, long min, long max) {
        String raw = LedgerEngine.sanitizeInput(requireProperty(properties, key), 32).value();
        long parsed;
        try {
            parsed = Long.parseLong(raw);
        } catch (NumberFormatException ex) {
            throw new IllegalArgumentException("Property '" + key + "' must be a valid long integer: '" + raw + "'", ex);
        }
        validateLong(key, parsed, min, max);
        return parsed;
    }

    private static void validateInt(String key, int value, int min, int max) {
        if (value < min || value > max) {
            throw new IllegalArgumentException(
                    "Property '" + key + "' out of bounds [" + min + ", " + max + "]: " + value
            );
        }
    }

    private static void validateLong(String key, long value, long min, long max) {
        if (value < min || value > max) {
            throw new IllegalArgumentException(
                    "Property '" + key + "' out of bounds [" + min + ", " + max + "]: " + value
            );
        }
    }
}
