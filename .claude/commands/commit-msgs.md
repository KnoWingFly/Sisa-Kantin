---
description: Print grouped Conventional Commit messages (never commits)
argument-hint: <phase number>
allowed-tools: Bash(git status*), Bash(git diff*), Bash(git log*)
---
Inspect `git status` and `git diff --stat`. Group the changes into logical commits following the commit format in CLAUDE.md. For each commit print: (1) the exact `git add <paths>` line, (2) the full message in a code block with a detailed bullet body and `Refs: phase-$ARGUMENTS`. Do NOT run git commit or git add. Order them so each commit leaves the repo in a working state.