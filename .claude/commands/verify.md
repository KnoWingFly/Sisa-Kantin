---
description: Run all quality gates and report real results
allowed-tools: Bash, Read, Grep, Glob
---
Use the qa-verifier subagent to run every gate (typecheck, lint, unit, DB, integration, web build). Show the results table. If any gate fails, fix the root cause (never weaken tests or lint), then re-run until green or until 3 honest attempts fail, then stop and report.