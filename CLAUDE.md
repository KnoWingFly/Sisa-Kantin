# UMN Canteen Leftovers (Sisa Makanan Kantin UMN)

Expo (React Native + Web) app, web on Vercel is the main target. Canteens list discounted leftover food; students reserve it and pick it up before a deadline; a statistical (non-LLM) model predicts tomorrow's leftovers. This is a demo/course project, not a production service.

Read `docs/SPEC.md` (source of truth) and `docs/PROGRESS.md` (state) at the start of every session and after any context compaction. If code and spec disagree, stop and ask.

## Stack (do not swap without asking)
- Expo (latest SDK at scaffold time), Expo Router, TypeScript strict. One app for all roles; the user's role decides the routes.
- Supabase: Postgres, Auth, Storage, Realtime, RLS, Edge Functions (Deno), pg_cron.
- i18n: i18next + react-i18next + expo-localization. Indonesian (id) default, English (en) selectable in Settings.
- Zod for all external input. @tanstack/react-query for data. React Native StyleSheet + src/theme for styling.
- Tests: Jest (jest-expo) + React Native Testing Library; pgTAP via `supabase test db`; Jest integration tests against the local Supabase stack; Playwright for one web E2E flow.
- Python 3 is allowed only for offline training in ml/. It is never deployed and never imported by app code.

## Product decisions already made (do not re-litigate)
- No campus email-domain restriction. Anyone can sign up as a student.
- Students get a code plus a QR on their ticket. Canteen staff on phones can scan the QR (native only, expo-camera); scanning only fills the code and previews, staff still confirm. Desktop/web staff type the code.
- Photo input is an upload component (drag-and-drop on web, picker on native). Photos are re-encoded and size-limited client-side. The menu form has one optional AI helper, "Isi dari foto": Gemini Flash drafts name, description and category from the photo. It never fills price, shelf life or active state, never saves or publishes, and never judges food safety.
- Limits: max 3 portions per order, max 3 concurrent reserved orders per student.
- Prediction never uses an LLM. It uses stat-v2 (statistical TypeScript) and ml-v1 (a pooled LightGBM model trained offline in Python in ml/, evaluated in TypeScript inside predict-surplus, no external API at runtime). ml-v1 is trained on simulated data and must be described that way. ml-v1 also returns a quantile range (10th to 90th percentile) from two extra LightGBM models. Portion numbers are shown as whole numbers in the UI (display rounding only; stored and API values stay exact). The range comes from simulated data and is not a guarantee. Notifications are an in-app inbox, no push. Do not use Intl.RelativeTimeFormat or locale-option toLocale*String; use src/lib/format.ts (Hermes lacks full Intl). The only LLM use is the optional menu photo draft above (Gemini Flash, free tier); its key is an Edge Function secret only.

## Commands (created in Phase 1; keep them working)
npm run typecheck, npm run lint, npm test, npm run test:db, npm run test:integration, npm run web:build (expo export -p web), npm run e2e, npm run db:types.
Local backend: npx supabase start (needs Docker), npx supabase db reset.

## Layout
app/ routes · src/features/<feature>/ · src/lib/ · src/i18n/{id,en}.json · src/theme/ · supabase/migrations/ · supabase/functions/{predict-surplus,admin-*,_shared}/ · supabase/tests/ · tests/ · docs/ · ml/ (offline training)

## Hard rules: security
1. RLS on every public table; default deny; no USING (true) on writes.
2. No secrets in the client. Only EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY may be public, plus the non-secret dev-only flag EXPO_PUBLIC_DEV_GALLERY (set only by the screenshot build, never on Vercel). The service-role key never appears in app code; it is used only inside Edge Functions. The Gemini key (GEMINI_API_KEY) is an Edge Function secret only.
3. No SQL string building. Use supabase-js builders or parameterized RPC. SQL functions: SET search_path = '', schema-qualified objects, SECURITY DEFINER only when needed, REVOKE ALL ... FROM PUBLIC then grant narrowly.
4. Roles are never self-selected. New users are student. Users cannot change their own role or canteen_id (trigger or column privileges, with a test).
5. Business rules (stock, deadline, status transitions, ownership) live in the database or Edge Functions, never only in the UI.
6. Database-supplied text (notification params, names, descriptions) is untrusted: Zod-validate, cap lengths, render as plain text. The app never judges food safety.
7. Every Edge Function: verify JWT, check role, Zod-validate body, size limits, timeouts on outbound calls.
8. Storage: private bucket, path prefixed by canteen_id, size/type limits, owner-scoped policies.
9. Never log tokens, keys or emails.

## Hard rules: code quality
- No `any`, @ts-ignore, disabled lint rules, or skipped/weakened tests to pass a gate. After 3 honest fix attempts on a failing gate, stop and report.
- Never trust memory for package versions or APIs: check installed types, `npx expo install --check`, or official docs (WebFetch) before using an API. Use `npx expo install <pkg>` for Expo-managed packages. Do not invent package names; verify web support before relying on a package.
- Every screen has loading, empty and error states, accessible labels, and works at phone width and desktop web width (cap content width on desktop).
- All visible strings use i18n keys in BOTH id.json and en.json. RPC errors use stable codes mapped to i18n keys.
- Money is integer IDR. Timestamps are timestamptz in UTC, displayed in Asia/Jakarta.
- Simulated demo data is flagged is_simulated and shows a visible badge.

## Workflow rules
- Never run git commit, git push, git reset, remote Supabase commands, or deploys. Print commit messages instead. Remote/manual steps go in docs/SETUP.md.
- Record non-obvious choices in docs/DECISIONS.md. Choose the conventional default instead of asking, unless the choice changes the spec.
- Definition of Done per phase: typecheck, lint, unit, DB and integration tests, and npm run web:build all pass with real output shown; /security-review and /i18n-check clean; docs/PROGRESS.md updated; commit messages printed.

## Commit message format (Conventional Commits)
type(scope): imperative summary, max 72 chars; blank line; bullet body (what changed and why); then `Refs: phase-N`.
Types: feat, fix, test, docs, chore, refactor, build, ci, perf, style, security.
Scopes: auth, db, rls, orders, listings, logs, predictions, impact, i18n, ui, web, config, docs, tests, security, menu, penawaran, notifications, qr, admin, search, bookmarks.
Group changes into logical commits, one concern each. For each commit print the exact `git add` paths and the message in a code block, in the order to run them.

## Design (see DESIGN.md): v2, replaces the earlier Design section
- Read DESIGN.md and view the approved screens in design/stitch/ before any UI work and after any context compaction. Screens are the authority for layout; DESIGN.md for tokens, sizes, states and corrections.
- All colors, fonts, spacing, radii and shadows come from src/theme. No raw hex colors, font names or magic numbers in app/ or src/ outside src/theme. Use the shared components in src/components/ui and the single Icon wrapper.
- No invented content. Build only what docs/SPEC.md and DESIGN.md describe. All names, numbers and photos come from the database; screens contain no mock data. The campus name comes from src/config/campus.ts (UMN).
- Never claim in the UI that food is safe, fresh, hygienic or verified. Payment is only "bayar di kasir saat mengambil". No QR, no QRIS, no SSO.
- Every screen works in light and dark and in Indonesian and English; student and canteen screens are mobile-first but responsive (phone bottom bar; sidebar and multi-column layouts from 1024px, never a forced phone column); admin is desktop-first.

## Product decisions (updated)
- Menu items own the photo (ImageDropzone is on the Tambah/Ubah menu form). Buat penawaran has NO photo upload; listings copy the menu item's photo_path (snapshot) and description. Never delete a storage object that a listing references.
- Admin manages canteens: add (creates the canteen and its single shared login account together), edit name and location, deactivate and reactivate (never delete), reset the canteen password, view history. One canteen has exactly one login account used by all its staff. No per-staff accounts. No invite emails.
- Canteen login uses "ID login"; a value without "@" gets the internal domain appended (src/config/auth.ts, must match the Edge Functions). Students sign up with any email; there is no email-domain rule. Students reset a forgotten password by email (Lupa kata sandi, /reset-password); canteen ID logins have no mailbox, so an admin resets them. Changing a password in Akun requires the current password. The sign-up confirmation link lands on /auth-confirmed.
- Deactivating a canteen closes its active listings, cancels its unpicked reserved orders, hides it from students and blocks its login. Reactivating does not reopen listings or restore orders.
- All admin actions go through admin-only RPCs or Edge Functions and are written to admin_audit_log (never with passwords).
- Pickup is two steps: preview_pickup(code), then confirm_pickup(code).
- Students can search canteens/menus on Beranda (server-side, paginated, trigram indexed) and bookmark menus; a bookmarked menu gets a new-penawaran notification in the in-app inbox only.

## Verification for the redesign run (replaces the Definition of Done for this run)
- The owner reviews the UI manually. Do NOT write or run UI, component, e2e, screenshot or theme tests, and do not use /design-check, /verify, /phase-done or the design-reviewer agent.
- DO run: npm run typecheck, npm run lint, npm run web:build, and the backend suites via npm run test:backend, supabase test db (pgTAP) and npm run test:integration. Show real output. Never weaken a test.
- Print Conventional Commit messages at the end; never commit.