# Decisions

(append: date, decision, reason, alternatives rejected)

## 2026-10-28 (Phase 1)

- **Expo SDK 58 default template, routes in root `app/`.** The SDK 58 template puts routes in
  `src/app/`; CLAUDE.md's layout specifies `app/` for routes and `src/` for everything else, so routes
  live in `app/` (Expo Router supports both). Template demo code, `@expo/ui`, `expo-glass-effect`,
  `expo-symbols`, `expo-device`, `expo-web-browser` were removed as unused.
- **Role areas are real URL segments (`/student`, `/canteen`, `/admin`) guarded with
  `Stack.Protected`**, as in the current Expo Router authentication guide. Route groups would make all
  three role home screens collide at `/`. Sign-in/up live in the `(auth)` group (`/sign-in`, `/sign-up`).
  The guard is UX only; RLS and RPCs are the authority.
- **Tabs from `expo-router/js-tabs`.** The plain `Tabs` export is deprecated in SDK 58. Tabs are
  label-only to avoid an icon font dependency.
- **Web output `single` + Vercel rewrite `/:path*` -> `/`** exactly as in Expo's "Publishing websites"
  guide. Verified locally with `scripts/serve-dist.mjs` (same semantics: files first, then index.html)
  that `/sign-up` and `/student/settings` load on refresh.
- **Session storage: AsyncStorage on every platform** (localStorage on web), `detectSessionInUrl: false`,
  `processLock`, and AppState-driven `startAutoRefresh/stopAutoRefresh` on native only. SecureStore was
  rejected: Supabase sessions exceed its ~2 KB value limit without an extra encryption layer, and email
  confirmation links are not used in the demo.
- **Env var name `EXPO_PUBLIC_SUPABASE_ANON_KEY` kept** (CLAUDE.md). Supabase now calls it the
  "publishable" key; either value works in this variable.
- **Language:** default `id`; the device choice is stored in AsyncStorage and the signed-in user's
  `profiles.preferred_language` wins after sign-in. Device-locale auto-detection is deliberately not used
  because the spec makes Indonesian the default. `expo-localization` stays installed (stack requirement)
  for later locale-aware formatting.
- **Typed i18n keys** (`src/i18n/i18next.d.ts`) so a missing key is a type error; a Jest test enforces
  id/en key parity, no empty values and matching `{{placeholders}}`.
- **Role helpers in a non-exposed `private` schema** (`current_user_role`, `current_canteen_id`,
  `is_admin`) as SECURITY DEFINER with `search_path = ''`, so policies can read `profiles` without RLS
  recursion and the helpers are not callable through the Data API.
- **Role/canteen_id protection is two layers:** column privileges (authenticated may update only
  `display_name`, `preferred_language`) and a BEFORE UPDATE trigger that rejects role/canteen_id changes by
  `authenticated`/`anon`. A CHECK constraint ties `role = 'canteen'` to a non-null `canteen_id`.
- **anon has no table privileges on app tables**; all app data requires sign-in.
- **Writes to listings/orders/predictions/ai_usage are revoked from `authenticated`.** They will happen
  only through RPCs (Phase 2/3) or Edge Functions (Phase 4/5), which then get narrowly scoped privileges.
- **Composite FK `listings(menu_item_id, canteen_id) -> menu_items(id, canteen_id)`** guarantees a
  listing's canteen matches its menu item. `discount_price < normal_price` is enforced by a trigger because
  the normal price lives on `menu_items`; orders snapshot both prices.
- **Added columns beyond SPEC §6:** `listings.is_simulated` (CLAUDE.md requires simulated demo data to be
  flagged and badged), `predictions.sample_count` and `predictions.inputs_simulated` (Phase 4 screen shows
  sample count and a simulated badge), `created_at`/`updated_at` timestamps. These add, not change, behavior.
- **Storage:** bucket `listing-photos` created by migration (so `db push` creates it remotely), private,
  2 MiB limit, JPEG/PNG/WebP only. Paths are `<canteen_id>/<file>`; staff can write only their canteen
  folder; anyone signed in can read a photo only when it belongs to a listing they can see.
- **Seed is deterministic** (hash-based, no `random()`), 28 days of simulated logs with a Friday bump, so
  prediction tests and demos are reproducible.
- **Supabase CLI installed as a devDependency** (`npx supabase`) so the version is pinned in the lockfile.
- **Jest projects:** `unit` (jest-expo preset; `npm test`) and `integration` (jest-expo/node, runs against
  the local stack; `npm run test:integration`). Integration helpers read keys from `supabase status` at
  runtime, refuse non-local URLs, and never print key values.
- **Indonesian copy uses informal "kamu" and "Cek"** (student audience, common in Indonesian consumer
  apps), applied consistently; "listing" = "penawaran", "order" = "pesanan", "reserve" = "memesan".
- **Web tab titles are translated** via Stack/Tabs `title` options (React Navigation uses them for the
  document title); `<html lang>` follows the selected language.

### Phase 1 security review fixes (migration 20261028000400_hardening.sql)

- **Default privileges revoked:** new functions in any schema are no longer executable by PUBLIC, and new
  public tables/sequences/functions are not granted to `anon` (nor functions to `authenticated`). Every RPC
  must now `GRANT EXECUTE ... TO authenticated` explicitly. TRUNCATE/TRIGGER/REFERENCES/MAINTAIN and all
  sequence privileges are revoked from API roles (TRUNCATE bypasses RLS; MAINTAIN allows LOCK TABLE).
- **Pickup codes are column-revoked** from `authenticated`: canteen staff and admins can read orders but
  never the code (otherwise staff could "confirm" pickups without the student). Phase 2 adds a student-scoped
  RPC that returns the caller's own codes; Phase 3's `confirm_pickup` compares the typed code in the DB.
  Client queries on `orders` must list columns (no `select *`).
- **`daily_logs.is_simulated` is not writable by staff** (column grants), so the simulated badge can't be faked.
- **`listings.photo_path` must be `<listing canteen_id>/<safe filename>`** (CHECK) and the storage read rule
  also matches the folder to the listing's canteen, closing a cross-canteen photo read via a crafted path.
- **Price invariant on both sides:** a trigger on `menu_items.normal_price` rejects a price at or below an open
  listing's discount. `check_listing_price` changed to SECURITY INVOKER (definer rights were not needed).
- **Display names are sanitised** (control, zero-width and bidi characters stripped at sign-up; CHECK rejects
  them, leading/trailing spaces and whitespace-only names on update).
- **Auth:** local `minimum_password_length = 8` (matches the client) and `secure_password_change = true`;
  the same values are listed for the hosted dashboard in docs/SETUP.md.

### Spec-guardian follow-ups (Phase 1)

- **`listings.status` defaults to `draft`.** Nothing is published unless the caller sets `active` explicitly
  (supports "never auto-publish"). `daily_logs.leftover` is NOT NULL.
- **Deleting a user cascades to their orders** (`orders.student_id ON DELETE CASCADE`). Chosen for data
  minimisation (account deletion removes personal history); the trade-off is that campus impact totals
  drop when a student deletes their account. Revisit before real use.
- **Storage object deletes cannot be tested in SQL**: Supabase's `storage.protect_delete` trigger blocks
  direct deletes; the delete policy is covered by the Storage API in later integration/E2E tests.
- **Kept template dependencies** `expo-image` (listing photos, Phase 2/3), `expo-font`, `expo-linking`,
  `expo-constants`, reanimated, gesture-handler (Expo Router / template peers).
- **The SQL fallback display name `Pengguna`** is only used when sign-up metadata has no usable name; the
  app always sends one, so it is not a UI string.
