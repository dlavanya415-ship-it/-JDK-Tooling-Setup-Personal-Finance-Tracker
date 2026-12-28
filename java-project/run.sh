#!/usr/bin/env bash
set -euo pipefail

# One-command build, test, and run script for FinTrack Level 25.
# Usage:
#   ./run.sh                    # Uses defaults from config/app.properties
#   ./run.sh "Housing"          # Overrides the query category
#   ./run.sh "Groceries" --strict-budget

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

CONFIG_PATH="config/app.properties"
QUERY_ARG="${1:-}"
STRICT_FLAG="${2:-}"

require_command() {
  if ! command -v "$1" >/dev/null 2>&1; then
    echo "Error: Required tool '$1' was not found on PATH." >&2
    exit 1
  fi
}

require_command java
require_command mvn

JAVA_MAJOR="$(java -version 2>&1 | awk -F'[\".]' '/version/ {print ($2 == "1" ? $3 : $2); exit}')"
if [[ -z "$JAVA_MAJOR" || "$JAVA_MAJOR" -lt 21 ]]; then
  echo "Error: JDK 21 or higher is required (detected major version: ${JAVA_MAJOR:-unknown})." >&2
  exit 1
fi

echo "==> Toolchain verified: Java ${JAVA_MAJOR}"
java -version 2>&1 | head -n 1
mvn -version | head -n 1

echo
echo "==> Running JUnit 5 unit, edge-case, and timing-budget tests..."
mvn -B --no-transfer-progress clean test

echo
echo "==> Launching com.fintrack.level25.FinanceTrackerMain..."
if [[ -n "$QUERY_ARG" && -n "$STRICT_FLAG" ]]; then
  mvn -B --no-transfer-progress exec:java -Dexec.args="${CONFIG_PATH} ${QUERY_ARG} ${STRICT_FLAG}"
elif [[ -n "$QUERY_ARG" ]]; then
  mvn -B --no-transfer-progress exec:java -Dexec.args="${CONFIG_PATH} ${QUERY_ARG}"
else
  mvn -B --no-transfer-progress exec:java -Dexec.args="${CONFIG_PATH}"
fi
