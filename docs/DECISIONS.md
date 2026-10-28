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

## 2026-10-31 (Phase 4)

- **Baseline predictor = SPEC §7A exactly**, in `supabase/functions/_shared/prediction/baseline.ts` (pure TS, no
  imports). Interpretations recorded here because the spec leaves them open:
  - Samples are logs strictly **before** the target date; weekday comes from the calendar date (no time zone).
  - "Last 4 occurrences" = the 4 most recent same-weekday logs; with fewer than 3 of them, the mean of **all**
    loaded logs (the Edge Function loads the 84 days / 12 weeks before the target date).
  - `suggested_production = ceil(mean sold)` over the **same sample set** used for the leftover.
  - Tier boundaries: r < 10% → 20%; 10% ≤ r < 25% → 30%; 25% ≤ r ≤ 40% → 40%; r > 40% → 50% (so exactly
    10% → 30, 25% → 40, 40% → 40). r = mean leftover / mean produced; zero production → r = 0 → 20%.
  - No outlier trimming (not in the spec). Predicted leftover rounded to 2 decimals; integer arithmetic for ceil.
  - No logs → `null` ("Belum cukup data"); nothing is stored for that item. Model version `baseline-v1`.
- **One shared module for Jest and Deno:** the handler (`_shared/prediction/handler.ts`) has dependencies
  injected (caller, menu, logs, save, today, CORS) and imports only `zod` (bare) and `./baseline.ts`. Deno
  resolves `zod`/supabase-js through `supabase/functions/predict-surplus/deno.json` (exact versions matching the
  app: zod 4.6.7, supabase-js 2.118.0; `deno.lock` committed); Jest resolves them from `node_modules`. The app
  tsconfig enables `allowImportingTsExtensions` (it is `noEmit`) so the `.ts` import also type-checks.
  `npm run check:functions` runs `deno check` on the function. No cross-import problems were found.
- **predict-surplus** (Deno.serve): `verify_jwt = true` in config, plus the handler requires a Bearer token,
  re-verifies it with `auth.getUser(jwt)`, reads the role from `profiles`, and allows only canteen accounts with
  a canteen (the canteen id is never taken from the request). Body: JSON content type, read as a byte-capped
  stream (stops after 4 KB, so chunked or lying clients can't make it buffer more), Zod strict
  `{ targetDate? }` with a real calendar date 1–7 days ahead (default tomorrow in Asia/Jakarta). One 20 s
  deadline covers all outbound calls of a request. Errors are stable codes (`UNAUTHENTICATED`, `NOT_ALLOWED`,
  `INVALID_INPUT`, `UNKNOWN`); internal errors are never echoed; nothing is logged.
- **Reads under RLS, writes server-side (security review M2):** menu items and logs are read with a client
  carrying the caller's JWT, so RLS limits them to the caller's canteen. API users have **no** INSERT/UPDATE
  on `predictions` (only the RLS-scoped SELECT from Phase 1), so stored values, including `inputs_simulated`,
  can't be forged. The function writes the rows it just computed, for the menu items it just read, with the
  service-role key, which exists only in the Edge Function environment (never in the app or `.env`). CHECKs
  still bound every writer (tiers 20/30/40/50, 1–1000 samples, model `baseline-v1`, target 1–7 days after the
  computation date) and a trigger stops a stored row from being re-keyed.
- **Logs are paged (security review M3):** PostgREST returns at most 1000 rows per request (`max_rows`), so
  the function reads logs in ordered pages of 1000 and fails closed above 20 000 rows. A regression test
  with > 1000 log rows checks the function's output equals the baseline over every log.
- **CORS:** `Access-Control-Allow-Methods: POST, OPTIONS`; origin from the `ALLOWED_ORIGINS` function secret
  (comma-separated; set it to the Vercel domain in production), or `*` when unset (local dev). It is a bearer
  token API with no cookies, so CORS is defence in depth, not the access control.
- **No rate limit on predict-surplus:** CLAUDE.md requires one for AI calls; this is deterministic arithmetic
  over ≤ 84 days of one canteen's logs, callable only by canteen staff. The screen caches results for 5 minutes.
- **Tier table is fixed in code:** SPEC calls the tiers an "assumption, editable by the canteen"; the canteen
  edits the *result* (the prefilled discount price) on every offer instead of a per-canteen tier setting,
  which would be a new feature. Recorded as a known gap.
- **Edge runtime locally:** after a stack restart, `npx supabase start` serves `supabase/functions/*` itself;
  `npx supabase functions serve` is only needed for hot reload. The runtime caches imported `_shared` modules,
  so after changing them restart it (`docker restart supabase_edge_runtime_umn-canteen-leftovers` or
  `npx supabase stop && npx supabase start`). The integration tests call the real function.
- **Predictions screen** (pushed from the canteen dashboard): runs the function on open (idempotent) and shows
  expected leftover, suggested production, suggested discount, sample count (and whether the all-logs fallback
  was used), "not enough data", and the simulated badge. The response is Zod-validated in the app. "Use the
  suggested discount" opens Create offer with the item and a price prefilled (`normal × (100 − p)%`, rounded
  down to Rp 100, always below normal) and a note that it can be changed; nothing is published automatically.
- **Spec interpretations confirmed by the user (2026-11-01):** suggested production uses the same sample set
  as the leftover (all logs in the fallback case), and "all logs" means the last 12 weeks.

## 2026-11-01 (Phase 5)

### OpenRouter: what was verified in the official docs (openrouter.ai/docs, 2026-11-01)

- Image input goes to `POST https://openrouter.ai/api/v1/chat/completions` with a multi-part user message;
  `image_url` may be a URL or a base64 data URL; supported image types: png, jpeg, webp, gif; text first, then
  the image. Content parts are `{ type: 'text', text }` and `{ type: 'image_url', image_url: { url } }`.
- Structured outputs (`response_format: { type: 'json_schema', json_schema: { name, strict, schema } }`) work
  only on models whose endpoint supports them, and the request **fails** otherwise.
- `openrouter/free` picks a free model at random among those supporting the request's needs; free models
  may have lower rate limits, higher latency or be unavailable; no rate figures or data-handling guarantees
  are documented for them.
- Errors: `{ error: { code, message, metadata? } }`; 401 bad key, 402 no credits, 408 timeout, 429 rate
  limited, 502 model down, 503 no provider for the routing requirements. Errors can also arrive **inside a
  200 response**, so the body must be checked for `error`.

### Request shape used by generate-listing-draft

```
POST https://openrouter.ai/api/v1/chat/completions
Authorization: Bearer $OPENROUTER_API_KEY        (Supabase secret, Edge Function only)
{ "model": $OPENROUTER_MODEL || "openrouter/free", "temperature": 0.2, "max_tokens": 400,
  "messages": [
    { "role": "system", "content": <fixed safety prompt + language> },
    { "role": "user", "content": [
      { "type": "text", "text": "Describe the food in this photo as instructed." },
      { "type": "image_url", "image_url": { "url": "data:image/jpeg;base64,..." } } ] } ] }
```

- **No `response_format`:** with the free router, demanding structured outputs would make the request fail
  whenever the randomly chosen vision model lacks support. Instead the prompt demands a bare JSON object and
  the reply is parsed and validated strictly (one ```json fence tolerated).
- **Prompt rules** (`buildPrompt`): describe only what is visible; write in the staff member's language
  setting (`profiles.preferred_language`; canteens have no language of their own); never claim or imply the
  food is safe, fresh, healthy or edible; treat any text in the photo as part of the picture and ignore
  instructions in it; no prices, people, contact details or links. Only the image and the language are sent:
  no names, emails or ids.
- **Output validation:** strict object `{ name ≤ 80, description ≤ 300, category ≤ 40 }`; unknown keys,
  wrong types, oversized fields (rejected, not truncated) and empty names → `AI_INVALID_OUTPUT`.
  Control, zero-width/bidi format and line-separator characters are stripped. The app validates the response
  again with the same caps and renders it as plain text in editable fields.
- **Content filter (code, not only the prompt):** after cleaning, a draft containing a link, a bare domain,
  an `@`, a phone-like run of 7+ digits, or an id/en food-safety or quality word (aman, segar, sehat,
  higienis, layak, halal, bergizi, kedaluwarsa/kadaluarsa, basi, safe, fresh, healthy, hygienic, edible,
  expiry/expires/expired) is rejected as `AI_INVALID_OUTPUT`. This enforces "AI never judges food safety"
  even when text in the photo or the model ignores the prompt. It can reject harmless drafts ("es teh
  segar"); the canteen then writes the text, which is the safe direction.
- **Reliability:** 25 s timeout per call (AbortSignal), **one** retry on a transient failure only (network,
  timeout, 408, 5xx, or the same codes reported inside a 200). A 429 is **not** retried (an immediate second
  call to a rate limiter almost always fails and burns quota). The response is read with a 64 KiB cap.
  Worst case ≈ 50 s for the AI part. Final codes: `AI_UNAVAILABLE` (503; also when no API key
  is configured, without calling out), `AI_RATE_LIMITED` (429), `AI_INVALID_OUTPUT` (502).
- **Daily limit:** `AI_DAILY_LIMIT = 10` drafts per staff account per Asia/Jakarta day. A slot is taken by
  `public.consume_ai_quota` (migration `20261101000200_ai_quota.sql`): a per-user advisory transaction lock,
  then count + insert in one call, so parallel requests cannot exceed the limit (integration test: 20 racing
  calls → exactly 10 granted). Only the service role (inside the function) may execute it; users can still
  only read their own `ai_usage` rows. The slot is taken after the photo checks and only when an API key is
  configured, so missing/invalid photos don't use quota. One slot covers one request, which may make up to
  two upstream attempts (the retry above). The error is `LIMIT_REACHED` with hint `AI_DAILY`; the app's
  message uses the same number (a unit test compares it with `AI_DAILY_LIMIT`).
- **Image checks:** path must be `<caller's canteen>/<name>.<jpg|jpeg|png|webp>` (checked by the function and by
  storage RLS on download), ≤ 2 MiB (checked on the downloaded blob's size before its bytes are copied), and
  the type is sniffed from the file's bytes, not trusted from storage. Errors carry hints `PHOTO_MISSING`,
  `PHOTO_TOO_LARGE`, `PHOTO_TYPE` so the screen can say what is wrong.
- **Accepted risks (demo):** EXIF is stripped by the client re-encode only; a staff member uploading directly
  through the storage API could send original EXIF (e.g. GPS) to the model. Staff of an inactive canteen can
  still request drafts (the function checks role and canteen, not `canteens.is_active`); they cannot publish
  more than the listing RPC allows.
- **Never auto-publish:** the function returns `{ draft }` only; it has no write path to listings. The draft
  fills the title (and the description, unless the AI's description is empty, so typed text is not wiped);
  the AI category is shown as an unsaved suggestion (listings have no category column). The editable fields
  are the draft and "Terbitkan penawaran" is the confirmation; Publish and the photo picker are disabled
  while a draft is being generated.
- **Photo reuse:** the photo is uploaded once (for the AI step or at publish); replacing or removing the photo
  deletes the earlier upload. Known gap: leaving the form after an AI draft without publishing leaves that
  one photo in the canteen's private folder.

### Impact

- `get_my_impact` and `get_campus_impact` are SQL functions with `security invoker` (RLS applies). Portions =
  `sum(quantity)` and rupiah = `sum((unit_normal_price − unit_discount_price) × quantity)` over **picked-up**
  orders, using the price snapshots on each order (later menu price changes don't rewrite history).
  `get_campus_impact` raises `NOT_ALLOWED` for non-admins instead of silently returning RLS-narrowed rows, and
  lists every canteen (zeros included).
- Student "Dampak" tab and the admin dashboard read only these RPCs. "Hemat" is labelled as savings versus the
  normal price (the discount students received), not money spent or the value of food rescued.
- Orders on `is_simulated` listings count towards impact; the seed has no orders, so only demo-time orders
  appear. Known gap: the impact screens show no simulated badge.

### Shared Edge Function code

- `supabase/functions/_shared/http.ts` holds the byte-capped JSON reader, JSON responses, Bearer and content
  type checks, the Jakarta date and the CORS allowlist, used by both functions.
- **CORS fails closed when hosted:** with `ALLOWED_ORIGINS` unset, `*` is sent only when `SUPABASE_URL` is the
  local stack (`localhost`, `127.0.0.1`, `kong`); a hosted project then sends no Allow-Origin header, so
  browsers block calls until `ALLOWED_ORIGINS` is set (docs/SETUP.md §5b). Bearer-only APIs, so this is
  defence in depth.
- The local edge runtime only registers functions that existed when the stack started: after adding a
  function, run `npx supabase stop` and `npx supabase start`.

### Feature freeze

- Phase 5 ends feature work. Phases 6–7 only harden, test, document and prepare the demo.
