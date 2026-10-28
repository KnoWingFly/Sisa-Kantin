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
- **Session storage: AsyncStorage on every platform** (localStorage on web), `detectSessionInUrl: false`
  (the `lock` option was dropped in Phase 2: supabase-js 2.118 deprecates it in favour of lockless refresh), and AppState-driven `startAutoRefresh/stopAutoRefresh` on native only. SecureStore was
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

## 2026-10-29 (Phase 2)

- **RPC error contract:** RPCs raise `exception '<CODE>'` (SQLSTATE P0001); supabase-js surfaces it as
  `error.message`, which `src/lib/rpcErrors.ts` maps to `errors.<CODE>` i18n keys. Unknown server messages
  are never shown (they map to `errors.UNKNOWN`). Codes beyond the brief: `INVALID_QUANTITY`,
  `INVALID_PRICE`, `INVALID_STATUS`, `INVALID_INPUT`, `NOT_FOUND`.
- **reserve_listing concurrency:** a guarded `UPDATE ... WHERE quantity_available >= qty AND status =
  'active' AND pickup_deadline > now()` (row lock makes concurrent callers re-check), plus a `FOR UPDATE`
  lock on the caller's profile row so the 3-active-orders limit can't be raced by one student. Proven by
  the integration tests (10-way last-portion race, oversell race, same-student race, parallel cancel).
- **Active-order limit counts only reserved orders whose deadline has not passed**, so a student is not
  blocked for up to a minute waiting for the cron job to expire overdue orders. `get_my_orders` also
  shows such orders as `expired` immediately.
- **Status machine enforced by trigger** on `orders` for every writer (reserved -> picked_up | expired |
  cancelled only; snapshot columns immutable).
- **Cancel after the deadline is rejected (`DEADLINE_PASSED`)**; the expiry job returns the stock instead.
- **Sold-out listings stay `active` with 0 stock** (shown as "Habis") so a cancellation can make the
  portion available again before the deadline. `expire_overdue` moves overdue `active`/`draft` listings
  to `expired`. `closed` is reserved for a manual close by the canteen.
- **`expire_overdue` lives in the non-exposed `private` schema** (called only by pg_cron as postgres, not
  through the API). Job name `expire-overdue`, schedule `* * * * *`, command is pure SQL. Verified running
  in the local stack (`cron.job_run_details`: succeeded).
- **Pickup code generator:** `extensions.gen_random_bytes(8)`, each byte mod 32 into a 32-character
  alphabet (uniform because 256 is a multiple of 32), up to 5 retries on a unique collision.
- **create_listing caps the deadline at 24 h ahead** and defaults the title to the menu item name. It is
  SECURITY DEFINER because table writes on listings are revoked from `authenticated`.
- **Realtime:** `listings` added to the `supabase_realtime` publication; the app subscribes to UPDATE (and
  INSERT on Home) and patches the React Query cache; channels are removed on unmount. RLS applies.
- **Student routes:** `app/student/_layout.tsx` is a Stack holding the `(tabs)` group plus
  `listing/[id]`, the standard Expo Router pattern; a hidden dynamic route inside Tabs was rewritten to
  `/student?id=…` on web, which a router test now guards against.
- **Typed routes for `tsc`:** `npm run typecheck` first runs `expo customize tsconfig.json` (the Expo CLI's
  TypeScript setup, which regenerates `.expo/types`; it does not change our tsconfig), so a fresh clone
  typechecks without starting the dev server.
- **Money and time formatting:** `formatRupiah` is hand-rolled ("Rp 12.000") for identical output on Hermes
  and web; clock times use `Intl.DateTimeFormat` with `timeZone: 'Asia/Jakarta'` and are labelled WIB.
- **Phase 2 review hardening (migration 20261029000200_reservation_guards.sql):**
  - Abuse throttles in the DB (security review MEDIUM-1): max 10 orders per student per 24 h, max 5
    cancellations per 24 h (approximated by the creation time of cancelled orders; orders have no
    cancellation timestamp), and reservations pause after 3 no-shows (expired orders) in 7 days.
    Throttles keep the stable code `LIMIT_REACHED`; a HINT names the rule (`ACTIVE_ORDERS`,
    `PORTIONS_PER_ORDER`, `DAILY_ORDERS`, `NO_SHOWS`, `DAILY_CANCELS`, `ACTIVE_LISTINGS`) and the client maps
    known hints to specific messages (`INVALID_INPUT` hints work the same way). Unknown hints fall back.
  - Email confirmation stays **off** for the demo as the brief requires (docs/SETUP.md); the throttles above
    limit what throwaway accounts can do. Turning confirmation on is listed as a pre-production step.
  - Listings: title/description are cleaned (control, zero-width, bidi characters stripped; description
    keeps single blank lines) in `create_listing` and enforced by CHECK constraints for every writer (AI
    drafts in Phase 5 included). `photo_path` must be `<canteen>/<name>.<jpg|jpeg|png|webp>` and the object
    must exist in the caller's folder. Deadline must be 10 min–24 h ahead. Max 50 active listings per canteen.
  - Listing status machine trigger: draft -> active|closed|expired, active -> closed|expired; closed and
    expired are final; canteen/menu item of a listing can't change.
  - `reserve_listing` also requires the canteen and menu item to be active (`LISTING_CLOSED` otherwise); the
    Home query inner-joins both, so RLS-hidden inactive ones drop out of the feed.
  - `get_my_orders` sorts live orders first so a pickup code can't be pushed past the 100-row limit.
  - Order-transition errors no longer include internal state; pickup-code collision exhaustion raises
    `UNKNOWN` instead of a raw constraint error. `expire_overdue` is SECURITY INVOKER (pg_cron runs it as postgres).
  - Realtime: only `listings` is published (tested). DELETE events are not RLS-filtered by Supabase but carry
    only the primary key; listing deletes are rare (menu item deletion). The listing route param is
    Zod-validated as a UUID before any query or Realtime filter.
  - Detail page polls every 30 s as a fallback: a listing that leaves `active` sends no Realtime event to
    students under RLS.
- **English uses i18next plural keys** (`_one`/`_other`); Indonesian has only `_other`. The parity test
  compares keys without plural suffixes and checks each language has the forms it needs.
- **`orders.status.expired` is "Tidak diambil" / "Not picked up"**: "Kedaluwarsa" could be read as the food
  having spoiled, which the app must never imply.
- **`expo-clipboard`** (Expo SDK package, has a web implementation) for the copy-code action.
- `listings_canteen_id_fkey` intentionally duplicates the composite FK's canteen link so PostgREST can embed
  `canteens` directly from `listings`.

## 2026-10-30 (Phase 3)

- **"Today" for a canteen is the Asia/Jakarta calendar date** (`private.today_jakarta()` in SQL,
  `todayJakarta()` in the app). Dates are shown with the active language ("Rabu, 28 Oktober").
- **Daily logs are written only through `upsert_daily_logs`** (one batch per day; today or up to 7 days back;
  max 200 entries and 64 KB payload; no duplicates; integers, `sold <= produced`). Direct INSERT/UPDATE/DELETE
  on `daily_logs` is revoked from API roles, so the rules can't be bypassed (security review MEDIUM). The RPC
  is SECURITY DEFINER with an explicit canteen-ownership check. Values typed by staff clear `is_simulated`
  on an edited seed row (real data must not carry the simulated badge).
- **Menu items are never hard-deleted** (a delete would cascade away logs and listings); staff deactivate
  them. Updatable columns: name, normal price, category, active. Names/categories reject control, zero-width
  and bidi characters (CHECK + identical client rule).
- **confirm_pickup** compares the code in the database (SECURITY DEFINER, codes are column-revoked). Another
  canteen's code and a non-existent code both return `INVALID_CODE`, so staff learn nothing about other
  canteens. New codes `INVALID_CODE`, `ALREADY_PICKED_UP`; `DEADLINE_PASSED` / `INVALID_STATUS` get
  cashier-specific messages ("do not hand it over"). No failed-attempt throttle: 32^8 ≈ 1.1e12 codes, only
  the caller's own canteen's reserved orders can match, so guessing one at 100 req/s takes years; raising an
  error would also roll back any attempt counter. Revisit before real use.
- **Canteen dashboard realtime:** listens to its own `listings` (every reservation, cancellation and expiry
  changes stock) and polls every 30 s for pickups, because `orders` is deliberately not published (it holds
  pickup codes).
- **Photos:** client validates type (JPEG/PNG/WebP; native also HEIC/HEIF, which is converted) and input size
  (≤ 10 MiB, ≤ 40 MP), then resizes to ≤ 1280 px and re-encodes to JPEG 0.7 with expo-image-manipulator
  (`manipulate().resize().renderAsync().saveAsync()`), which drops EXIF. Verified on web with a JPEG carrying an
  injected EXIF segment: output 1280×960 JPEG with no `Exif` marker, and the stored object (downloaded as a
  student) has none either. The 2 MiB bucket limit applies to the re-encoded file, so 2–10 MiB inputs are fine.
  Upload path `<canteen>/<uuid>.jpg`; storage INSERT/UPDATE policies also require that name pattern. If
  `create_listing` fails after the upload, the client removes the uploaded file (best effort). Manipulator
  refs are released and web blob URLs revoked.
- **No camera anywhere:** the web input has no `capture` attribute, native uses `launchImageLibraryAsync` only,
  and the `expo-image-picker` config plugin is set with `cameraPermission: false` and
  `microphonePermission: false` so native builds don't request them.
- **Web component tests:** a `web` Jest project (`jest-expo/web`, jsdom) renders `ImageDropzone.web.tsx` with
  react-dom and real DOM drop/keyboard events; `npm test` runs `unit` and `web`.
- **Canteen navigation:** Stack + `(tabs)` like the student area; tabs Dasbor / Catatan / Kode / Menu /
  Pengaturan (12 px labels, no item padding so all five fit at 375 px). Create listing is pushed on top and
  can be opened prefilled from a daily-log row ("Tawarkan N porsi sisa").
- **IDR always uses Indonesian grouping ("Rp 10.000")** in both languages; other counts use the language's
  grouping (`formatCount`).
