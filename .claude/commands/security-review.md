---
description: Security review of the current changes
allowed-tools: Bash, Read, Grep, Glob
---
1. Use the db-security-reviewer subagent on everything under supabase/ and on auth/role code.
2. Grep the whole repo (and dist/ if it exists) for: EXPO_PUBLIC_ variables that look secret, SUPABASE_SERVICE_ROLE_KEY or service_role outside supabase/, tests/, scripts/, OPENROUTER outside supabase/functions, string-built SQL, dangerouslySetInnerHTML, eval(, console.log of tokens or emails.
3. Fix every FAIL. Re-run until clean. Summarize findings and fixes.