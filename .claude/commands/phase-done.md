---
description: Close a phase (usage: /phase-done 3)
argument-hint: <phase number>
allowed-tools: Bash, Read, Edit, Write, Grep, Glob
---
Close phase $ARGUMENTS: (1) run /verify, /security-review and /i18n-check; (2) run the spec-guardian subagent and resolve gaps; (3) update docs/PROGRESS.md with what was built, what was verified (with commands), known limitations, and manual steps for the user; (4) run /commit-msgs $ARGUMENTS; (5) finish with a 5-line summary, then STOP and wait for me to say "continue".