---
description: Run design checks and screenshot review
allowed-tools: Bash, Read, Grep, Glob
---
1. Run `npm run typecheck`, `npm run lint`, `npm test` (includes the theme contrast and no-raw-hex tests).
2. Run `npm run web:build`, then `npm run shots` to capture screenshots into design-shots/ (390x844 and 1280x800, light and dark).
3. Use the design-reviewer subagent. Fix every high and medium finding at the root (adjust the component or token, not the test). Re-run until clean or until 3 honest attempts fail, then stop and report.
4. Summarize what changed and what remains.