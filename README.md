# FinTrack Level 25 — JDK Tooling Setup & Workbench

This repository contains two clean, decoupled parts:

1. **`java-project/`** — The complete, standalone **Java 21 + Apache Maven** Personal Finance Tracker project ready to open directly in IntelliJ IDEA, push to GitHub, and run in GitHub Actions CI.
2. **Interactive Web Workbench (`/src`)** — A browser-based companion running on port 3000 that lets you execute a faithful TypeScript port of `LedgerEngine` across 65,000 records with live timing & input hygiene inspection, browse every project file, run the mirror test suite, and download the entire `java-project/` folder as a ready-to-use `.zip` archive.

See [`java-project/README.md`](java-project/README.md) for IntelliJ IDEA setup, Git tracking, Maven commands, measured timings note, security check, and trade-offs report.
