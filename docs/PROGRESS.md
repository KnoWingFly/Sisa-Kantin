# Progress

Legend: [ ] not started, [~] in progress, [x] done and verified.

- [x] Phase 1: Foundation (scaffold, web build, auth, roles, schema, RLS, i18n, test harness)
- [ ] Phase 2: Listings, reservations, pickup code, atomic stock, expiry
- [ ] Phase 3: Canteen tools (menu, daily log, listings with image upload, confirm pickup, dashboard)
- [ ] Phase 4: Surplus Predictor (baseline) and predictions screen
- [ ] Phase 5: Photo-to-listing AI, impact dashboards, feature freeze
- [ ] Phase 6: Hardening, E2E, UAT prep, optional model comparison
- [ ] Phase 7: Deploy readiness, demo, report, ethics reflection

**Next:** Phase 2 (waiting for the user to commit Phase 1 and say "continue").

## Toolchain (recorded at scaffold, 2026-10-28)

- Node 26.12.1, npm 12.2.1, Docker 29.9.2
- Expo SDK 58 (`expo` 58.0.20), React Native 0.88.0, React 19.3.0, Expo Router 58.0.27
- TypeScript 6.0.3 (strict + noUncheckedIndexedAccess), jest-expo 58.0.12 (Jest 30), RNTL 14.1.0
- @supabase/supabase-js 2.118.0, Supabase CLI 2.122.0 (devDependency), local Postgres 17

## Log

### Step 0 (2026-10-28)

- `node --check` passed for both hooks. guard.mjs payload tests: git commit -> 2, npm test -> 0,
  Write .env -> 2, cat .env.example -> 0 (all as required, no fix needed).
- `.claude/settings.json` compared with code.claude.com/docs (settings, permissions, hooks): hook schema,
  matcher syntax, `Bash(cmd *)` rules, `Read(./.env)` paths, `defaultMode: plan`, and `$CLAUDE_PROJECT_DIR`
  in quoted shell form all match. Only note: `MultiEdit` is no longer a Claude Code tool, so that matcher
  entry is inert (harmless; left unchanged).

### Phase 1: Foundation (2026-10-28) — done

**Built**

- Expo SDK 58 app (default template, demo code removed), routes in `app/`, code in `src/`.
- Tooling: strict TS, `expo lint` (flat config + prettier), Prettier, Jest projects `unit` / `integration`,
  all CLAUDE.md npm scripts (`e2e` is a stub until Phase 6), `serve:dist` helper.
- Web: `web.output: "single"`, `vercel.json` (build `npx expo export --platform web`, output `dist`,
  rewrite `/:path*` -> `/`), translated tab titles, `<html lang>` follows the language.
- Supabase migrations: enums; tables canteens, profiles, menu_items, daily_logs, listings, orders,
  predictions, ai_usage with CHECKs and a composite FK; RLS on every table (default deny); `private` role
  helpers; sign-up trigger (always student, sanitised name); role/canteen_id lock (column grants + trigger);
  price invariant triggers; private `listing-photos` bucket (2 MiB, JPEG/PNG/WebP, canteen-folder policies);
  hardening migration (default privileges, TRUNCATE/MAINTAIN, sequences, pickup_code column revoke,
  is_simulated column lock, photo_path ownership, listing default `draft`).
- Local config: email confirmations off, password min 8, secure password change on.
- Seed (local only): 2 canteens, 7 menu items, 5 demo accounts (2 students, 2 canteen staff, 1 admin),
  196 simulated daily logs (28 days, `is_simulated = true`, deterministic).
- App: Supabase client (AsyncStorage, native auto-refresh), config-missing screen, React Query,
  SessionProvider (session + profile), `Stack.Protected` guards for `(auth)`, `/student`, `/canteen`,
  `/admin`; sign-in / sign-up / sign-out; Settings with persisted id/en toggle (device + profile);
  theme tokens with 720 px max content width; Button, TextField, Screen, Title, EmptyState, ErrorState,
  Loading, LanguageToggle, RoleTabs. Role home screens are empty-state placeholders for later phases.
- i18n: id.json / en.json (typed keys), informal "kamu" tone, auth error codes mapped to keys.
- docs/SETUP.md (manual hosted setup), .env.example, docs/DECISIONS.md entries.

**Verified (real output seen)**

- `npm run typecheck` PASS · `npm run lint` PASS (0 problems) · `npx prettier --check app src tests scripts` PASS
- `npm test` PASS: 5 suites, 35 tests (i18n parity/placeholders, route guards pure + rendered router,
  auth schemas/error mapping/config, language toggle)
- `npm run test:db` PASS: 2 files, 73 pgTAP tests (RLS isolation student/canteen/admin/anon, role and
  canteen_id escalation, privileges and default ACLs, storage isolation, pickup_code secrecy, price and
  display-name invariants, bucket limits)
- `npm run test:integration` PASS: 3 tests (real sign-up -> student profile, REST role escalation rejected
  with 42501, student/canteen data isolation with seeded accounts)
- `npm run web:build` PASS ("Exported: dist")
- `npx supabase db reset` applies all 4 migrations + seed cleanly.
- Browser check of a local static build served with SPA fallback (`scripts/serve-dist.mjs`): refreshing
  `/sign-up` and `/student/settings` works; signed-out `/student/settings` -> `/sign-in`; sign-up lands on
  `/student`; language toggle switches the whole UI and persists across reload and to the profile;
  student opening `/canteen` -> `/student`; wrong password shows a translated error; canteen account
  lands on `/canteen`; phone width (375 px) layout checked.
- `npx expo start --web` served `/sign-in` (200) and compiled the web bundle (200).
- Reviews: security review (db-security-reviewer + secret grep of repo and dist/) — all findings fixed,
  dist/ clean (only a supabase-js key-prefix string); i18n-auditor — all findings fixed;
  spec-guardian — gaps resolved (rendered guard test, extra pgTAP checks, `draft` default).

**Known limitations**

- Role home screens are placeholders until Phases 2/3/5.
- Students cannot read their pickup code yet: `orders.pickup_code` is column-revoked; Phase 2 adds a
  student-scoped RPC that returns it.
- Hosted password policy relies on the dashboard step in docs/SETUP.md §3.
- Storage DELETE policy is not SQL-testable (Supabase blocks direct deletes); covered later via the API.
- `npm audit` reports 8 advisories in transitive dev/tooling deps (report-only; reviewed in Phase 7).

**Manual steps for the user**

- The folder is not a git repository yet: run `git init` before the Phase 1 commits.
- To run the app locally: `cp .env.example .env` and fill in the values from `npx supabase status`
  (Claude is not allowed to write `.env`).
- Hosted setup (Supabase project, `db push`, auth settings, roles, Vercel env vars) is in docs/SETUP.md;
  nothing remote has been done.
