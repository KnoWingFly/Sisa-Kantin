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
  Setelan (12 px labels, no item padding so all five fit at 375 px; renamed from "Pengaturan" in Phase 6, see
  below). Create listing is pushed on top and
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

## 2026-11-02 (Phase 6)

### Predictor comparison (SPEC 7A, optional stage 2): baseline kept

- `npm run eval:predictor` (`scripts/evaluate-predictor.ts` + pure `scripts/predictor-eval.ts`, unit-tested)
  runs a walk-forward test: for each menu item and each of the last 14 log dates, every method predicts the
  leftover from logs strictly before that date; methods are compared on the same (item, date) pairs.
- Candidate: recency-weighted same-weekday average (weights 4/3/2/1 over the last 4 same-weekday logs, at
  least 2 of them; otherwise the mean of all earlier logs).
- Adoption rule, fixed before running: at least 10% lower MAE than the baseline **and** lower MAE on a
  majority of items.
- Result on the local seed (196 logs, 7 items, held out 2026-10-14..2026-10-27): baseline MAE **1.675**,
  candidate **1.619** (3.3% lower), candidate better on 4 of 7 items. Not clearly better → **baseline
  kept**.
- Caveat: all 196 logs are simulated (a deterministic hash rule plus a Friday bump), only 4 weeks long, so
  this measures the generator more than real canteens. Rerun the script on a few months of real logs before
  drawing conclusions.

### E2E (Playwright)

- `npm run e2e` builds the web app against the **local** stack into `dist-e2e/` (`scripts/e2e-prepare.mjs`
  reads the local URL and public anon key from `supabase status`; refuses non-local URLs), serves it like
  Vercel (`scripts/serve-dist.mjs`) and resets the local DB in global setup (deterministic, re-runnable).
  Chromium headless shell from Playwright 1.64.1; runs headless, one worker.
- `rescue-flow.spec.ts`: canteen logs production → creates an offer with a fixture photo **dropped** on the
  dropzone (a real `DataTransfer` drop event) → student reserves 2 → canteen types the code in lowercase → student impact shows 2 portions,
  Rp 14.000.
- `layout-a11y.spec.ts`: the main screen of every route per role (incl. listing detail and not-found) at 375 px
  and 1280 px: no sideways scrolling, every control has a non-empty accessible name, touch targets ≥ 44 × 44
  px, content centred within 720 px on desktop; plus a keyboard-only sign-in that checks the focus ring.
  Not covered automatically: error/empty/offline variants of each screen, the quality of accessible names and
  reading order (UAT S12 with a real screen reader), and colour contrast (theme pairs estimated ≥ 4.5:1, not
  measured by a tool).

### Resilience

- Requests: the Supabase client's fetch fails after 30 s (`src/lib/fetchWithTimeout.ts`) with the
  "connection problem" message instead of spinning forever; Edge Function calls set their own timeout
  (predictions 30 s, AI draft 60 s, matching the server's worst case).
- Offline (web): a banner from TanStack Query's `onlineManager` (browser online/offline events). Queries
  pause and resume; mutations use `networkMode: 'always'`, so actions fail fast offline rather than firing
  later by surprise. Native has no connectivity listener (no NetInfo dependency); requests still time out.
- Slow loading: after 8 s the spinner adds "connection seems slow".
- Double taps: reserve and confirm also guard with a ref (two presses in one frame send one request); the
  server is the real guard (atomic stock, one-time codes).
- Optimistic UI: none. Stock, reservations and pickups are always shown from server responses.
- Session expiry: PostgREST `PGRST301–303` / "JWT expired" map to "session ended"; when the session ends
  without the user signing out, the sign-in screen says so and the query cache is cleared.

### Bug-bash fixes and interpretations

- Touch targets: chips on Home (canteen filter) and Create offer were 40 px tall; now `layout.minTouchTarget`.
- Keyboard focus: a 3 px `:focus-visible` ring in `colors.focus` (#1B5E9E) on every control (web only,
  `src/lib/focusStyle.web.ts`); the browser default was a 1 px outline.
- Settings is called **"Setelan"** in Indonesian everywhere (tab, screen title, accessible name): "Pengaturan"
  did not fit five tabs at 375 px, and a short visible label with a different spoken name would break WCAG
  2.5.3. English stays "Settings". The canteen "Kode" tab is "Code" in English.
- Deadline wording unified to "batas waktu ambil". Rolling limits say "dalam 24 jam / 7 hari terakhir"
  because the database counts rolling windows, not calendar days.
- IDR keeps dot grouping ("Rp 10.000") in both languages while plain counts follow the language ("10,000" in
  English). Accepted.
- Every screen's error view now shows the mapped message (session ended, connection problem, …) instead of
  a generic one; the predictions function maps a gateway 401 to "session ended" like the AI draft.
- Confirm pickup placeholder reads "mis. ABCD 2345" so it is not mistaken for a typed code.

### Resilience follow-ups from the security review

- Writes that time out may still have succeeded on the server. After a connection error, reserve refreshes
  the student's orders and says to check "Pesanan saya" before retrying; Create offer refreshes the
  dashboard, keeps the uploaded photo (the offer may exist) and says to check the dashboard. No idempotency
  key (would need a schema change during the freeze); duplicates stay bounded by the 3-order limit, stock and
  one-time codes.
- Storage requests get 120 s (2 MiB on slow links); database/auth requests 30 s.
- The query cache is also cleared when the signed-in user id changes (e.g. another tab), not only on sign-out.
- A signed-out access token keeps working against PostgREST until it expires (normal Supabase behaviour);
  the Edge Functions refuse it. Recommended for the hosted project: JWT expiry 900 s (docs/SETUP.md §3).
- Storage checks the declared content type, not the bytes. Accepted: the bucket is private, files are served
  with the declared image type, and the AI function sniffs bytes before use.
- `.vercelignore` keeps `dist-e2e/` and test output out of CLI deploys; E2E global setup refuses non-local
  stacks like the other scripts.
- The predictor comparison depends on the reset date (simulated values hash the date); the numbers above are
  from a reset on 2026-10-28.


### Follow-ups after Phase 6 (2026-10-29)

- **Auth rate-limit message names the wait.** Supabase Auth's error carries no retry time, so the message
  names the limit window, the longest possible wait. Defaults are the same locally (`[auth.rate_limit]`) and
  hosted: sign-ins + sign-ups are limited per IP address over 5 minutes, confirmation e-mails per hour.
  The text is "Coba lagi dalam 5 menit" (`AUTH_RATE_WINDOW_MINUTES` / `EMAIL_RATE_WINDOW_MINUTES` in
  `src/features/auth/errors.ts`; keep them in step with the dashboard if you change the limits). It says
  "from this network" because a shared campus Wi-Fi shares one counter.
- **Hosted demo data:** `supabase/demo/hosted-demo.sql` is run by the owner in the SQL Editor (never by
  Claude). It recreates the local demo world on the hosted project with a password the owner chooses; the
  public local password and the placeholder are refused. It can be rerun: old demo offers are closed, not
  deleted, so orders and impact survive. All demo logs and offers are `is_simulated` and show the badge.
  Tested on a fresh local database without the seed: placeholder refused; two runs gave no duplicates;
  all five accounts signed in with the new password and the right role; the public password was rejected.

## 2026-10-29 (Redesign, Step 0: package verification)

Checked with `npm view` and the official docs on 2026-10-29 before installing anything.

- **Font:** `@expo-google-fonts/plus-jakarta-sans` exists (0.4.2), so DESIGN.md's first choice is used;
  the Inter fallback (also 0.4.2) is not needed. Loaded with `useFonts` from the already installed
  `expo-font`; the splash screen is held until fonts, language and theme are ready. If loading fails the
  app falls back to system fonts (font family is resolved through the theme, never hardcoded in screens).
- **Icons:** docs.expo.dev/guides/icons says `@expo/vector-icons` "will be deprecated and is not
  recommended" and links to the `@react-native-vector-icons` migration. That project's README lists
  Lucide as actively maintained; `@react-native-vector-icons/lucide` 14.0.0 (peer: expo, react,
  react-native; uses expo-font at runtime with the default import, no config plugin needed; Expo SDK >= 52).
  It is wrapped in one `Icon` component (src/components/ui/Icon.tsx). Web rendering is verified in D1 in a
  real browser; if the font does not render on Metro web, fallback is `lucide-react-native` +
  `react-native-svg` behind the same `Icon` API (decision recorded either way).
- **Animation:** react-native-reanimated 4.7.1 (with react-native-worklets 0.13.0) is already installed.
  Its docs: web is supported in plain JS (lower efficiency, fine for our short UI animations); the
  Worklets Babel plugin must stay on (babel-preset-expo includes it). Reduced motion: `ReduceMotion.System`
  is the default for `withTiming`/`withSpring`, layout animations jump to the final state when reduced
  motion is on, and `useReducedMotion()` gives a boolean for choosing simpler effects. We use
  `useReducedMotion()` to skip press scale, entrance rise and count-up entirely.
- **Images:** expo-image (installed, 58.0.17) supports web, including `contentFit: 'cover'`, `placeholder`,
  `transition` (cross-dissolve), `onError` and `cachePolicy` (`memory-disk`). `recyclingKey` is native only.
  HEIC is not supported on web, which matches our client-side re-encode to JPEG.
- **Gradients:** `expo-linear-gradient` 58.0.3 is the Expo-SDK-matched package for the hero gradient and
  the no-photo placeholder; installed with `npx expo install`.
- **Haptics:** `expo-haptics` 58.0.7 exists but is native-only and the main target is web. Skipped (not
  worth a dependency for a demo); no haptics are used.

## 2026-10-29 (Redesign D1: design system, shell, auth, settings)

- **Icons verified on web:** `@react-native-vector-icons/lucide` renders on the static web build
  (checked in the in-app browser on the dev gallery and the tab bar; no console errors). The default
  (dynamic) import is used, so `npx expo install` added a config plugin that we removed: the plugin is
  only for the `/static` import and would ship the font twice in native builds.
- **Theming pattern:** `makeStyles((theme) => ({...}))` returns a hook that builds one StyleSheet per
  theme object (cached in a WeakMap). Theme objects are cached per scheme and font state, so switching
  theme rebuilds each sheet once. Every file that used the old static `colors` export was migrated
  mechanically (old names mapped: background→bg, surfaceMuted→surfaceAlt, primaryPressed→primaryStrong,
  heading→title3, title→title1); the D2/D4 redesign then restyles each screen.
- **No wrong-theme flash:** the root layout keeps the splash screen until the saved language, the saved
  theme (`app.theme` in AsyncStorage, which is localStorage on web) and the fonts are known, so the first
  painted frame is already right. Web output is `single`, so `app/+html.tsx` is not used. On web the
  provider also sets `<html>` color-scheme and background, `--focus-ring` and `<meta name="theme-color">`.
- **Focus ring:** one global `:focus-visible` rule (2px solid, 2px offset) colored by `--focus-ring`.
  Containers that clip (`overflow: hidden`: the auth card, the wide Sheet panel, photo frames) keep at
  least 16px padding around focusable controls, and nav items keep padding inside the bar and the
  sidebar list (4px = 2px ring + 2px offset), so rings stay inside. On web, text inputs use the same
  global outline; on native, TextField draws its focus as a primary border plus a 1px inset shadow. Verified by the
  `focus ring on the Menu tab` shot test (keyboard Tab, computed outline `solid`, screenshot).
- **Token fix from the contrast test:** light `borderStrong` #7A8BB0 measured 2.96:1 on `surfaceAlt`
  (where it outlines the off Switch track), below 3:1. Changed to #6E82A8 (3.35:1 on surfaceAlt,
  3.87:1 on surface). All other DESIGN.md pairs, including the previously unverified dark ones, pass.
- **Extra tokens:** `label` (14/20, 600) for form labels and chips, hero text colors (`onHero`,
  `onHeroMuted`), `scrim` and `shimmer`. Layout gains `maxFormWidth` 640: forms, settings and auth use a
  narrower column inside the 1120 content area.
- **Content width check:** `tests/e2e/layout-a11y.spec.ts` mirrored the old 720px cap; it now mirrors
  `layout.maxContentWidth` 1120 (same check, new value from DESIGN.md section 5).
- **Navigation:** expo-router's JS tabs with a custom `tabBar`: our `TabBar` below 1024px and `Sidebar`
  (`tabBarPosition: 'left'`) at 1024px and up. Tab presses go through the router's `emitter` and
  `navigateToTab`, exactly like the stock bar. The sidebar footer has short language (ID/EN) and
  icon-only theme controls; their accessible names stay the full labels.
- **Document titles:** the router keeps the app name as the tab title in single-page output, so
  `ScreenHeader`, `Title` and the auth shell set `document.title` to "<screen> · Sisa Kantin" on web.
- **Dev gallery:** `/dev/gallery` renders every shared component in light and dark side by side. It is
  enabled in development and in the screenshot build only (`EXPO_PUBLIC_DEV_GALLERY=1`); production
  builds redirect it to `/`. Its sample text is not translated (developer-only page, never shown to
  users), which is the one exception to the i18n rule.
- **Reanimated in Jest:** the documented setup (`resolver: 'react-native-reanimated/jest/resolver'`,
  `setUpTests()`), plus a `matchMedia` stub for jsdom, which Reanimated reads at import time.
- **Shared values** use `.get()`/`.set()` (Reanimated 4 API) because the React Compiler lint rule
  rejects `.value` writes.
- **Screenshots:** `npm run shots` (playwright.shots.config.ts) builds `dist-shots/` against the local
  stack, resets the DB like the E2E test, and saves `design-shots/<role>/<route>-<theme>-<width>.png`
  with reduced motion so animations never appear half-finished. Both folders are gitignored.
- **Hidden routes inside the tabs (design review fix):** listing detail (`/student/listing/[id]`),
  create listing (`/canteen/listing/new`) and predictions (`/canteen/predictions`) moved into the
  `(tabs)` groups as hidden tabs, so the sidebar and tab bar stay on every signed-in screen; URLs are
  unchanged because `(tabs)` is a route group. The parent item (Home or Dashboard) stays highlighted
  and `backBehavior="history"` keeps Back working. `app/student/_layout.tsx` and
  `app/canteen/_layout.tsx` must stay: the root `Stack.Protected` guards match these layout routes by
  name. Removing them briefly left the role areas unguarded, which `route-guards-router.test.tsx`
  caught (3 failures) before anything shipped.
- **Screen columns:** every signed-in screen starts at the same left edge. `form` screens cap at 640px
  without re-centring, so the title no longer jumps between tabs. `auth` is a centred 480px column.
- **Shots capture the full page:** React Native Web scrolls inside its own container, so the script grows
  the viewport to the tallest scroll content (max 6000px) before each capture. Every capture waits for
  a heading, so a blank or crashed page fails the run. English shots (light theme) are included.
- **Phase-close reviews (D1):**
  - **Security:** no blocking defects; nothing under `supabase/` changed. Added router tests for the
    moved hidden routes (`/canteen/listing/new` and `/canteen/predictions` for a student), for
    signed-out access to every role area, and for a signed-in user whose profile has not loaded. Added
    a test that `/dev/gallery` redirects when the flag is off. `scripts/e2e-prepare.mjs` now only
    accepts `dist-e2e` or `dist-shots` as its output folder, so it can never overwrite the deployable
    `dist/`.
  - **Accepted:** the gallery chunk still ships, dead and without data, in the production bundle (the
    route redirects). Setting `EXPO_PUBLIC_DEV_GALLERY=1` in a deploy environment would enable it, and it
    would still show only static samples. Never set that variable on Vercel.
  - **i18n:** removed 5 unused keys (`settings.account/profile/appearance`, `common.copy/copied`);
    translated the StatTile screen-reader label, the "ID"/"EN" short labels and the document-title
    pattern; the admin nav item is now "Dampak kampus" / "Campus impact" so it differs from the
    student "Dampak" tab.
- **Hidden routes start fresh (spec-guardian fix):** tab screens stay mounted, unlike the old stack
  screens, so create listing kept stale form state and prefill params, and listing detail could show
  the previous listing's reservation result. `FreshOnFocus` (src/components/FreshOnFocus.tsx) renders a
  hidden route only while it is focused and keys it by its params, so every visit mounts fresh and
  polling and Realtime stop on leave. `ReservePanel` is also keyed by listing id.
  `tests/unit/hidden-routes.test.tsx` opens create listing twice with different params.
- **Deferred to later stages (recorded, not forgotten):**
  - no-raw-styles enforces colours and fonts now; magic-number enforcement (spacing, size, opacity
    literals) is added in D4, when the D2–D4 screens have been moved to tokens;
  - the focus-ring "never clipped" check is visual (a screenshot plus a computed outline check), with
    no geometric check against clipping ancestors;
  - tab labels use the micro size without uppercase (uppercase short labels read as shouting in
    Indonesian);
  - Skeleton pulses its opacity instead of a moving shimmer (cheaper on web, and still under
    reduced motion), so the `shimmer` token is unused for now.
- **Layout e2e:** at 1280px the 1120 content cap cannot be exceeded next to the 240px sidebar, so the
  layout audit now also asserts the shell: a sidebar at 1024px and up, a bottom tab bar below.
- **`EXPO_PUBLIC_DEV_GALLERY` kept (owner decision, 2026-10-29):** CLAUDE.md rule 2 now allows this
  non-secret, dev-only flag as a third public variable. Only `playwright.shots.config.ts` sets it;
  production builds compile it to false. Never set it on Vercel.

## 2026-10-29 (Redesign D2: student screens)

- **Owner instruction:** for D2 the owner reviews the UI personally, so `npm run shots`, the
  design-reviewer and /design-check were not run. typecheck, lint, unit tests, web build and e2e were.
- **Listings carry the menu category** (`menu_items.category` joined in the existing listings query)
  so the no-photo placeholder can show a fitting icon. There is no backend change: `authenticated`
  already has table-level SELECT on `menu_items`, and the inner join already existed.
- **Home:**
  - The hero card shows the student's saved portions and rupiah from `get_my_impact`, or an
    encouraging line before the first pickup.
  - The grid has 1 to 3 columns, adding one per `layout.listingCardMin` (300px) of content width,
    computed from the measured width (`gridColumns`).
  - The filter chips bleed to the screen edge on phones and keep 4px vertical padding for the focus
    ring.
- **Listing card:** the photo or placeholder comes first, with a solid "-40%" badge (orange =
  discount) and the countdown pill on the photo. The card's price hides its own "Hemat" badge so the
  discount is not shown twice; the detail screen shows it in full.
- **Stock change animation:** `StockMeter` briefly scales the stock text (1.2, 120 ms + 200 ms) when
  Realtime changes `quantity_available`; there is no movement with reduced motion.
- **Sticky reserve bar:** `ReservePanel` sits in the Screen footer. On success the bar becomes the
  pickup ticket with a check animation. The existing selectors and button names are unchanged
  ("Tambah porsi", `reserve-quantity`, `reserve-submit`, `reserve-success`, the "Pesan N porsi · Rp X"
  label), so the reserve tests and the e2e need no change. Stock, limits and the deadline are still
  enforced only by `reserve_listing`.
- **Orders:** split into Active (reserved) and History sections, each with a count badge. Each order is
  a ticket card with a dashed tear line and notches, the code in the `code` style on a tinted panel,
  and a Copy button. The status badge has an icon and text, never colour alone. Cancel is a quiet link
  that still asks for confirmation.
- **Impact:** portions and rupiah count up once (900 ms, ease-out; final value at once with reduced
  motion; screen readers always get the final value). The visual is a row of up to 12 leaf icons,
  with "+N" for more. The impact unit test now waits for the count-up to finish: a timing change, same
  assertions.

## 2026-10-29 (Redesign D3: menu-owned photos)

- **SPEC updated first** (§3, §6, §7B, §11): menu items own the photo and a short description;
  listings snapshot `photo_path` and take the menu description as an editable default; the AI draft
  fills the menu form (name, category, description) and nothing is saved until Save.
- **Migration** `20261102000100_menu_photos.sql`:
  - `menu_items.photo_path`: a CHECK pins it to the row's own canteen folder, either
    `<canteen>/menu/<file>` (new) or `<canteen>/<file>` (older listing photos copied by the backfill),
    image extensions only, and at most one `menu/` level;
  - `menu_items.description`: at most 200 characters, with the same cleanliness rule as listing
    descriptions;
  - column grants for both columns; `canteen_id` is still not updatable;
  - `listings_photo_path_owner` and the storage insert/update name regex accept the optional `menu/`
    segment.
- **create_listing:** the old 7-argument overload is dropped and the new one has no photo
  parameter. The photo is always the menu item's `photo_path` (still checked to exist in the
  caller's folder: `PHOTO_MISSING`). The description is `p_description` when it is given (`''` clears
  it), otherwise the menu description. Validation, error codes, `SECURITY DEFINER`,
  `search_path = ''` and the grants are unchanged.
- **Backfill** is a function, `private.backfill_menu_photos()`, so the rule (most recent listing that
  has a photo; never overwrite an existing menu photo) is testable. The migration runs it once.
- **Storage reads are unchanged:** students still see only photos referenced by listings they can
  see (active ones). An unlisted menu photo is private to its canteen and admins.
- **Never delete a referenced object:** the storage delete policy now also requires that no listing
  and no menu item references the object, so this is a database rule, not just UI behaviour. The app
  itself never deletes photos: replaced, removed or AI-only uploads become orphans, which is accepted
  for this demo (a later cleanup job could remove objects with no references).
- **Edge Function** `generate-listing-draft` keeps its name and every check; only `PHOTO_PATH` accepts
  an optional `menu/` segment. The canteen-folder check is unchanged.
- **Menu form:** a Sheet (full screen on phones, a dialog on desktop). The order is photo
  (ImageDropzone, or the saved photo with Replace and Remove), "Isi dari foto", name, price,
  category, description and active. A new photo is uploaded at most once (for the AI draft or on
  Save). The AI draft's category now fills the category field, so the old "not saved" category note
  is gone. Remove saves the item without a photo but leaves the stored object alone.
- **Create listing** has no upload and no AI. It shows the chosen item's photo (or a hint to add one on
  the Menu page), prefills the description, and shows a live PriceTag "Hemat X%" preview. Its D4
  visuals (Chips, sticky Publish bar) were done here too, since the screen was being rewritten.
- **Seed photos:** `npm run seed:photos` (local only) uploads `supabase/seed-images/<slug>.<ext>` to
  `<canteen>/menu/<slug>.<ext>`, sets the menu photo, and gives simulated offers of that item the
  photo. Nothing is downloaded. Without files nothing changes and the placeholders show.
- **Tests whose intent moved:**
  - "photo must be in the caller's canteen folder" (003) is now checked on `menu_items` (a CHECK
    violation), because create_listing no longer accepts a path;
  - the "photo must exist" and "messy text with a real photo" tests (004) set the menu photo first;
  - `create-listing-ai.test.tsx` was split into `menu-form.test.tsx` (upload, AI success and failure,
    replace and remove, upload error) and `create-listing.test.tsx` (no upload, default and edited
    description, the "Hemat" preview).
- **D3 security review fixes:**
  - The storage update policy (used for rename/move and overwrite) now has the same "not referenced
    by a listing or menu item" condition as delete; before, a canteen could move or overwrite a
    referenced photo.
  - Behavioural tests through the Storage API: a referenced object survives delete and move, an
    unreferenced own object can be deleted, and another canteen cannot delete it.
  - New pgTAP checks: the update policy, a SQL rename of a referenced object, and that API users
    cannot run the backfill.
  - The PHOTO_MISSING message now points to re-uploading on the Menu page.
- **Accepted risks (D3):**
  - A canteen racing its own delete against `create_listing` (between the existence check and the
    insert) could leave a listing without its object; the student then sees the placeholder. Only the
    canteen can do this, to itself. A real fix needs a trigger on `storage.objects`, which hosted
    Supabase does not allow.
  - `menu_items_select` lets signed-in users read active items, including the `photo_path` and
    `description` strings of unlisted items. The image bytes stay private.
  - The shared description blacklist (listings and menus) does not cover U+2028/2029, C1 controls,
    U+00AD, U+061C, U+180E or U+2060–2064. Widen it in all three places (the two CHECKs and
    `private.clean_listing_text`) in a later migration.

## 2026-10-29 (Redesign D4: canteen and admin screens, brand, polish)

- **Owner instruction:** the owner reviews the UI personally, so `npm run shots`, the design-reviewer
  and /design-check were not run for D3/D4. Every other gate was.
- **Dashboard:**
  - four StatTiles (2 × 2 on phones, one row on wide screens);
  - incoming orders and active offers side by side on desktop, stacked on phones;
  - offers show their photo thumbnail, a stock meter and the countdown pill.
- **Daily log:**
  - each row has the menu thumbnail and a live leftover chip (orange when there is leftover to
    rescue);
  - produced and sold use −/+ buttons around a typed number field, because typing "20" is faster
    than 20 taps; the field keeps its label, keyboard "next" order and testIDs;
  - the form owns its Screen so the sticky Save bar can show the unsaved row count.
- **Confirm pickup:** a large code field (the `code` type style), an error box with an icon, and a
  success card with a check animation (ZoomIn; none with reduced motion) and the amount due on a
  tinted panel.
- **Predictions:** cards with two View-based bars (suggested production in blue, expected leftover
  in decorative orange), the suggested discount as a discount badge, a low-confidence warning with
  an icon, and the "Belum cukup data" state as a neutral badge.
- **Admin impact:** StatTiles plus a per-canteen list with a View-based bar relative to the top
  canteen.
- **PhotoThumb** renders the placeholder without a signed-URL query when there is no path, so lists
  of photo-less items make no storage calls.
- **Removed duplicates:** `features/listings/PriceTag`, `features/listings/CountdownText` and
  `features/impact/StatTile`; the shared ui components replace them.
- **Sheet on web** opens without the Modal fade. React Native Web keeps the dialog
  `visibility: hidden` until a CSS animation ends, which made the menu dialog invisible to
  Playwright and in paused (background) pages. Native keeps the fade.
- **Brand assets:**
  - the mark is a leaf on a plate on the brand blue gradient (no UMN logo), with sources in
    `assets/brand/*.svg`, rendered by `scripts/generate-brand-assets.sh` (rsvg-convert);
  - sizes follow the Expo docs (docs.expo.dev/develop/user-interface/splash-screen-and-app-icon):
    1024 × 1024 opaque `icon.png`; 1024 adaptive foreground, background and monochrome (content
    inside the safe zone); 1024 transparent splash image with `imageWidth` 120; 48 × 48 favicon;
  - iOS now uses the PNG icon (allowed by the docs) instead of the template's Icon Composer file
    (`assets/expo.icon`, which still shows the Expo symbol). The template folder is left in place,
    unused.
- **Wide dialog collapse (found by e2e):** React Native Web compiles `flex: 0` to `flex: 0 1 0%`. The
  zero basis collapsed the desktop Sheet to 0 px high (the scrim showed, the dialog did not). The
  panel now uses `flexGrow: 0, flexShrink: 1, flexBasis: 'auto'`. No other `flex: 0` remains.
- **Spec-guardian fixes (D3/D4):**
  - Daily log values are keyed by menu item id, not by position. Before, adding or switching menu
    items while the Catatan tab stayed mounted could save numbers under the wrong item; a
    regression test covers it.
  - The AI draft description cap is 200 in the Edge Function (prompt and schema) and the client,
    the same as `menu_items.description`, instead of 300 with a silent cut.
  - Replace keeps the saved photo until a new one is chosen ("Pakai foto lama" cancels); only
    Remove clears it. Covered by a test.
  - A failed load of today's logs no longer blocks Create listing (the logs only prefill the
    quantity).
  - The e2e photo checks are scoped to the real image (no `…-placeholder` for that item), because
    tab screens stay mounted behind the current one.
  - SETUP §5c and DEMO describe the menu-photo flow and where the local AI key goes.
- **Deferred again: the magic-number lint.** `no-raw-styles` enforces colours and font names. The
  screens now use spacing, radius and opacity tokens, but a reliable numeric-literal rule (allowing
  0, ratios such as 16 / 10, and percentages) is not written yet. It is a known gap, not a claim.

## Redesign v2: admin backend (2026-10-30)

Verified on the LOCAL stack (supabase-js 2.118, Auth from `supabase start`) with a throwaway script.

- **(a) Auth admin API.** `auth.admin.createUser({ email, password, email_confirm: true })` works.
  `updateUserById(id, { password })` sets a password. `updateUserById(id, { ban_duration: '876000h' })`
  bans (sign-in and refresh then fail with `user_banned`, HTTP 400) and `{ ban_duration: 'none' }`
  UNBANS (sign-in works again). Changing a password invalidates the user's refresh tokens
  (`refresh_token_not_found` afterwards) but an access token already issued stays valid until it expires
  (`jwt_expiry`, 1 hour). `auth.admin.signOut(jwt)` needs the target user's own access token, which an
  admin does not have, so there is NO way to revoke another user's live access token. Limitation recorded:
  after a password reset the old session can keep working for up to one hour (existing refresh tokens are
  dead). For deactivation this does not matter: an inactive canteen has no staff identity in the database
  (below), so a live token is rejected by every policy, RPC and Edge Function.
- **(b) Internal login domain.** Local Auth accepted `.test`, `.example`, `.invalid` and `.local` with
  `email_confirm: true` and password sign-in. Chosen: `CANTEEN_LOGIN_DOMAIN = 'canteen.test'` (src/config/auth.ts and
  supabase/functions/_shared/admin/common.ts; a Jest test keeps them equal). **The hosted project is
  untested**: hosted Auth may reject reserved or non-resolving domains. SETUP.md has the check to run
  after deploying; if it fails, change the constant in both places and re-run the backfill.
- **(c) Service role in Edge Functions.** `SUPABASE_URL`, `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY`
  are injected into every Edge Function by default (predict-surplus already relies on this and its tests pass).
  Only the admin functions, predict-surplus (prediction writes) and the AI quota claim use the service key.
- **(d) Fonts, icons, motion** from the previous redesign still work (Plus Jakarta Sans via
  @expo-google-fonts with the 400 weight added, Lucide through @react-native-vector-icons, reanimated 4.7).
- **(e) Platform support.** React Native 0.88 accepts the `boxShadow` style (string form); react-native-web 0.21
  passes `boxShadow` and `backdropFilter` through (blur is applied on web only and skipped natively).
  The sidebar and bottom sheets are plain Views and Modals (no extra package).
- **(f) Own password change.** `supabase.auth.updateUser({ password })` works for the signed-in user (verified).

Design decisions
- **Inactive canteen = no identity.** `private.current_canteen_id()` returns NULL when the canteen is inactive, so
  every canteen policy (menus, logs, listings, orders, predictions, storage) and RPC (create_listing,
  upsert_daily_logs, preview_pickup, confirm_pickup, ...) rejects the staff account without per-function
  changes. Student-facing policies also require an active canteen. predict-surplus and generate-listing-draft
  check it explicitly (a missing canteens row for staff means inactive -> 403).
- **`canteens.login_id` is not readable by API roles** (column grants); admins read it through
  `admin_list_canteens` / `admin_get_canteen`. Never `select *` on canteens in the client.
- **Deactivation is idempotent** and writes one audit row; the function takes row locks on the canteen's
  listings first so a concurrent reservation cannot slip an order past the cancel step. Order of the Edge
  Function: RPC with the caller's JWT first, then ban. If the ban fails the RPC alone already blocks the canteen
  and the admin can retry.
- **Campus impact stays SECURITY INVOKER** (RLS applies); only `last_sign_in_at` comes from a definer helper that
  returns NULL for non-admins. Admin-only RPCs raise NOT_ADMIN; `get_campus_impact` keeps its older NOT_ALLOWED.
- **Squatted login IDs.** Public sign-up is open and cannot be told apart from admin creation at insert time, so someone
  could register `x@canteen.test` first. `admin-create-canteen` reclaims such an address, but only from a plain
  student account that has no orders (`admin_find_unused_student_by_email`, service role only). Anything else answers
  LOGIN_ID_TAKEN. The squatter account itself is an ordinary student.
- **Weak password** is checked in the function (min 10, max 72 bytes) so the client sees WEAK_PASSWORD, not a generic error.
- Audit rows never contain passwords; the reset function writes the audit row before changing the password so a
  generated password is never lost to a failed audit write.
- Accepted risks (security review): no rate limit on the admin functions or predict-surplus (admin-only, demo);
  the audit log is not append-only for the service role; admin-cancelled orders count toward a student's daily
  cancel cap; no storage quota per canteen.
- Seed: kept the old UUIDs and the `student1@demo.test` / `student2@demo.test` / `admin@demo.test` emails so the
  integration suites keep working; canteen logins are now `kantin-a` .. `kantin-d` (@canteen.test).

## Follow-up 2 (2026-10-30): AI removed, menus, Penawaran, notifications, QR, stat-v2, admin sales

Verified packages (Step 0; installed with `npx expo install`)
- **expo-camera ~58.0.14** (Expo docs, latest SDK page, and the installed `build/Camera.types.d.ts`): `CameraView`
  with `barcodeScannerSettings={{ barcodeTypes: ['qr'] }}` and `onBarcodeScanned(result)` (`result.data` is the
  payload), `useCameraPermissions()` -> `[permission, request]`, `onMountError` for "no camera". Config plugin
  `["expo-camera", { cameraPermission, microphonePermission: false, recordAudioAndroid: false,
  barcodeScannerEnabled: true }]`. The docs list scanning on web too, but by request the scanner is native only
  (`Platform.OS !== 'web'`); web and desktop keep manual entry.
- **react-native-qrcode-svg ^6.3.48 + react-native-svg 15.16.0**: the library renders only react-native-svg
  elements (checked `node_modules/react-native-qrcode-svg/src/index.js`) and react-native-svg ships web builds
  (`lib/module/elements.web.js`), so the same component renders on native and web. No Metro transformer is needed
  (React Native 0.88 > 0.75 per the README). Props used: value, size, color, backgroundColor, quietZone, ecl.
- No push package and no `expo-notifications`: notifications are an in-app inbox.

Decisions
- **No Intl in app code.** `src/lib/format.ts` uses fixed UTC+7 arithmetic (Jakarta has no DST) and month/day
  names from i18n (`common.format.*`, "_"-separated lists); relative times use i18n count keys
  (`common.relative.*`). The Rupiah format stays "Rp 12.500" with a non-breaking space (DESIGN.md section 10)
  rather than "Rp12.500". The Edge Function helper `todayInJakarta` also dropped Intl. Integration tests (Node,
  full Intl) were left as they are.
- **Trigger-filled columns use CHECK instead of NOT NULL** (`menu_items.category_id`, `listings.cooked_at`,
  `listings.consume_by`): the BEFORE trigger always fills them, and the CHECK enforces it, but the generated insert
  types keep them optional so the seed, the hosted demo SQL and older writers that send only `category` text keep
  working. Row types read them as nullable; the UI falls back accordingly.
- **Categories**: `menu_items.category` text stays and is synced from `category_id` by a trigger, so every existing
  reader (placeholder icons, filters) keeps working. Default names are stored in Indonesian and shown through
  `menu.categories.<slug>`; a custom name cannot collide with a default (unique on lower(name)). Old free-text
  categories that match no default map to Camilan, as requested. Deleting a custom category moves soft-deleted
  items that still point at it to Camilan.
- **Soft delete** sets `deleted_at` and `is_active = false`, so the daily log, predictions and Buat penawaran exclude
  the item without new filters; RLS hides deleted items from students and freezes them for staff updates.
- **remove_listing** hard-deletes only when the listing never had an order; otherwise it cancels (status closed +
  `cancelled_at`), cancels reserved orders without restoring stock (the offer is gone), keeps picked-up orders.
  A closed/expired listing with orders cannot be removed (LISTING_CLOSED); the Riwayat tab offers "Hapus" only for
  offers without orders.
- **Who cancelled** is passed to the order trigger through the transaction-local setting `app.cancel_reason`
  ('canteen' from remove_listing, 'canteen_deactivated' from admin_deactivate_canteen); without it a cancellation is
  the student's own and notifies the canteen.
- **orders.status_changed_at** (not in the brief) was added so the Kode Riwayat can show when an order was cancelled
  or expired; backfilled from picked_up_at / the listing deadline / created_at.
- **Kode Riwayat realtime**: orders are not in the Realtime publication (they hold pickup codes), so a confirmed pickup
  is announced on a data-less broadcast topic `canteen-pickups:<canteen_id>`; every device on the shared canteen
  account refetches. Anyone who knows a canteen id could send an empty "refresh" message; accepted (no data, only a
  refetch). Polling every 60 s is the fallback.
- **update_listing** notifies reserved students only when the price, pickup deadline or consume_by changes; a later
  deadline clears `reminder_sent_at` so the reminder fires again. The edit sheet edits "Habiskan sebelum" as whole hours
  after cooking (1..24) and sends untouched times unchanged so a portions-only edit notifies nobody.
- **Pickup history codes** are shown in full: every row is final (picked up, cancelled or expired) so the code can no
  longer be redeemed.
- **Notifications render from type + params** with i18n; params are Zod-validated and capped before display; an unknown
  type renders a generic line. Cleanup job at 20:17 UTC (03:17 WIB) daily.
- **stat-v2**: candidates mean of the last 4, recency-weighted mean (0.6^age, last 8 values) and SES (alpha 0.5), chosen by
  walk-forward MAE when the same-weekday series has at least 4 points (ties keep the simpler method), else mean of the
  last 4 without a backtest; fewer than 3 same-weekday samples -> mean of all logs. Production and discount suggestions
  keep the baseline-v1 rules. baseline.ts stays for the evaluator script and its tests.
- **Six canteen tabs**: when a bar has more than five items it uses the 11px caption size and less side padding so the
  labels fit at 360px; "Penawaran" is the full label in Indonesian.
- **Admin sales** is one RPC returning jsonb (canteen rows + top menus), parsed with Zod; the per-canteen rows always cover
  all canteens, and tapping a row only refilters the top menus. Share = the menu's share of picked-up portions in scope.
- Tests that referenced removed code were updated only so the project still type-checks (AI tests deleted, fixtures given
  the new fields). Per the run rules no tests were written or run; some existing tests (e.g. the
  "parses a valid item" menu form case, ai_quota pgTAP) will need review before the next full test run.

## Follow-up 2b (2026-10-30): fixes after the first try

- **"Tidak bisa terhubung ke server" on Prediksi (local)** was not OpenRouter: the local `supabase_edge_runtime`
  container had stopped (exit 15 after a stack restart), so Kong could not reach `predict-surplus`; the error
  response has no CORS header, which the browser reports as a network failure. Restarting the stack fixes it
  (SETUP §5c). The client now also accepts the older baseline-v1 response (method/backtestMae optional), so a
  hosted project that is not yet redeployed still shows predictions instead of an error.
- **Raw keys like "LISTINGS.STOCKBADGE"**: Hermes has no `Intl.PluralRules`; i18next then falls back to a one/other
  rule, so `count: 1` looks up `<key>_one`, which the Indonesian files did not have. Every key with `_other` now also
  has `_one` (same text in Indonesian). No Intl polyfill.
- **Camera for menu photos (native)**: `ImagePicker.launchCameraAsync` after `requestCameraPermissionsAsync`
  (verified in the installed expo-image-picker types). The image-picker plugin's `cameraPermission` was `false`,
  which also blocks the CAMERA permission the QR scanner needs; it now has a usage text. Web keeps the dropzone.
- **"Tahan sampai"** helper says it counts from the cooking time ("Dimasak pukul"), with a live example from 16.00.
- **Price inputs** show dot grouping while typing ("20.000"); the state keeps raw digits (max 8).
- **Bulk offers from leftovers**: `create_listings_bulk(jsonb)` (new migration 20261104000200) calls `create_listing`
  per item inside one transaction, so all offers go live or none; the failing item's index is in the error DETAIL.
  At most 20 per call. Portions default to the saved leftover and are capped at it (same rule as the single form);
  price, deadline and cooking time are per item. Items with an open offer start unticked.

## Follow-up 2c (2026-10-30)

- **CORS for local dev against the hosted project**: `corsHeadersFor` now always echoes a local dev origin
  (`http://localhost:<port>`, `http://127.0.0.1:<port>`), so `expo start --web` can call the hosted
  predict-surplus. Bearer-token API without cookies, so this does not widen access; other origins still need
  `ALLOWED_ORIGINS`. Takes effect after redeploying the function.
- **Catatan produksi**: Terjual is capped at Dibuat in the stepper and clamped down when Dibuat is lowered (the DB
  already rejects sold > produced). The field Stepper shows its caption on its own line and the two steppers wrap,
  so "Dibuat" / "Terjual" are never truncated.
- **Admin layout**: the gradient band is gone; titles use the normal text colors, the bell sits on the title line and
  the page action on its own row. Phone overflow came from React Native's default `flexShrink: 0` on fixed
  `flexBasis` columns and from `flex: 1` text squeezed in wrapping rows; those now grow with a basis and shrink
  (account, canteen list search, canteen detail header and metrics, dashboard metrics).

## Follow-up 2d (2026-10-30)

- **Sales**: `admin_canteen_sales` (migration 20261104000300) adds regular sales from the daily logs (sold x the menu's
  current normal price; logs keep no price snapshot) next to rescue sales (picked-up orders, price snapshot). A canteen
  with no logs in the period has `has_logs = false` and the UI says "Belum ada catatan" instead of showing 0. Period
  for logs = the last 7 / 30 Jakarta calendar days. `top_menus_all` ranks menus by logged + rescued portions.
- **Bottom sheet** rebuilt with reanimated 4 + gesture-handler 3 (`usePanGesture`, `GestureDetector`, verified in the
  installed types; `scheduleOnRN` from react-native-worklets). The pan runs with `runOnJS: true` and drives shared
  values; only the handle/title area is draggable so content scrolling never fights the gesture. The Modal stays
  mounted until the closing animation ends. `GestureHandlerRootView` wraps the Modal content (it renders outside the
  app root). Phone = sheet, tablet/desktop = centered modal.
- **Change password** re-authenticates with `signInWithPassword(current)` before `updateUser`; same user, so the
  session provider does not clear the cache. Local config already has `secure_password_change = true`.
- **Forgot password / confirmation pages** (user request; overrides the earlier "no forgot-password flow" decision,
  CLAUDE.md and SPEC updated): implicit-flow links; `/reset-password` and `/auth-confirmed` sit outside the protected
  route groups. The reset page sets the recovery session from the URL hash, clears the hash, saves the password and
  signs out. A module-level flag survives the remount caused by the root layout's profile loading screen. The
  confirmed page never keeps the link's session. Native apps point links at `WEB_APP_URL` (src/config/web.ts, a
  non-secret constant) because the user asked for a web page that says "go back to the app"; empty = Supabase Site URL.
  Canteen ID logins are told to ask the admin (no mailbox). The forgot reply is identical for unknown emails.
- **Daily log day change**: the screen re-reads the Jakarta date every 30 s and the form is keyed by it, so it starts
  fresh just after 00:00 WIB without a reload.
- **Discount price input** rejects a keystroke that would reach the normal price (and says why); the DB rule stays.
- **Sold out**: greyed cards and filters are UI only; a sold-out offer stays "active" in the DB until its deadline.
- **Responsive content widths**: shared pages use a 1120px tablet cap and a 1440px desktop cap so admin and canteen dashboards use available screen space; forms and focused reading screens retain their explicit narrower caps. Student home uses the shared cap and its listing grid centers only existing cards (maximum card width 560px).
- **Listing detail reserve bar**: measure its available width rather than the full device width; below 520px keep the quantity control and total together on the left and the action on the right, stacking the action only below 320px. This preserves the intended mobile layout without clipping the total. The phone hero remains edge-to-edge while the back button is inset by the safe-area height.
- **Pickup-aware Catatan counts**: keep confirmed pickup portions in `daily_logs.picked_up`, separate from staff-entered `sold`, and calculate leftover as `max(produced - sold - picked_up, 0)`. An order-status trigger records the pickup on its `picked_up_at` Jakarta date and backfills existing picked-up orders. Catatan shows Terjual as manual sales plus confirmed pickups, but writes manual sales separately so regular-sales reporting is unchanged. Pickup confirmation refreshes the form through the existing data-free canteen broadcast.
- **Discount chip sizing**: recommendation badges rendered inside individual discount-chip wrappers expanded that chip's measured width and made the following gap look larger. Render the 30/40/50% options directly in a wrapping row and place a localized "Recommended: X%" badge on its own line, keeping equal gaps independent of badge width in both single and bulk offer forms.

## Follow-up 3 (2026-11-03): search, Semua menu, bookmarks

- **No student canteen detail existed** (the preflight assumed one). Built `/student/canteen/[id]` as a stack screen
  (outside the tabs, like the listing detail) with "Penawaran" (the canteen's active listings, the old behaviour of
  the canteen chip) and "Semua menu". `?tab=menu` opens the menu view (used by Favorit).
- **Beranda layout**: the search field sits under the summary card (the card keeps its approved overlap). The
  per-canteen filter chips were removed: they loaded every canteen and do not scale to 50+. "Filters beside the
  search" = Favorit plus the five default categories; they combine with the text (AND) inside `search_canteens`.
  While a search or filter is on, the offer grid is hidden and only canteen results show; otherwise the offer grid
  (with Semua / Segera berakhir / Masih tersedia) is followed by "Semua kantin" (same RPC, empty query).
- **Category filter across canteens**: categories belong to one canteen, so `p_category_id` of a default category
  matches the same default (slug) in every canteen; a custom category matches only itself. The Beranda chips take
  the five defaults of the first visible canteen (`fetchDefaultCategories`, deduplicated by slug).
- **"Open" penawaran** = status active, deadline in the future and at least one portion left (sold-out offers do not
  count as "Ada penawaran" and are not a notification target).
- **"Every non-deleted menu"** follows the existing menu RLS: menus a canteen switched to Nonaktif stay hidden from
  students, as on every other student screen. The RPCs are SECURITY INVOKER so RLS keeps scoping them; only
  `toggle_bookmark` (insert without an insert policy) and the notification trigger are definers.
- **RPC parameter names** use the repo's `p_` prefix (`p_canteen_id`, `p_q`, ...). Page sizes: search 20, menu 30;
  the server accepts 1 to 50 and offsets up to 10000. `search_canteens` and the menu RPCs are student-only.
- **Bookmark limit**: 50 counted on visible menus only, so bookmarks hidden by a soft delete or a deactivated canteen
  never block new ones. Removing always works (even for a hidden menu); adding needs a visible menu.
  Concurrent toggles of one student are serialised by locking their profile row.
- **Heart state** comes from one cached list of the student's bookmark ids (`menu_bookmarks` select, RLS own rows),
  shared by every screen, so all hearts agree after an optimistic toggle. `student_canteen_menu` still returns
  `is_bookmarked` as specified. Filled state = heart in danger color on a dangerSoft disc (Lucide is outline only).
- **Menu photos for students**: the storage select policy now also allows objects referenced by a menu item the
  caller can read (menu RLS applies inside the policy), so "Semua menu" rows show photos before any listing exists.
- **Notification**: AFTER INSERT trigger on listings (`create_listing` and the bulk path both end in that insert, so
  nothing is duplicated). Only active listings with portions; only students; only active canteens and non-deleted
  menus. Duplicates are impossible through the unique partial index on (user_id, params->>'listing_id').
  Tapping re-reads the listing and goes to the canteen when it is no longer open.
- **Simulated canteens** live in `supabase/seed-simulated-canteens.sql`, loaded after `seed.sql` by `db reset`
  (config.toml `sql_paths`) and safe to run by hand on the hosted project. 52 canteens (55 active in total with
  Kantin A to C), no login accounts; a new `canteens.is_simulated` column drives the badge.
- **i18n files**: new student strings went into `id.student.json` / `en.student.json` (the repo splits the tree;
  `resources.ts` merges them); shared ones (errors, the notification type) into `id.json` / `en.json`.
- **Infinite scroll**: `Screen` got an `onEndReached` prop (scroll distance below `layout.endReachedDistance`); a
  "Muat ... lainnya" button stays as the keyboard and screen-reader fallback.
- **Database types** were regenerated with `npm run db:types` (local) rather than edited by hand.
- **Menu cards (follow-up 3b)**: the first menu row passed no `variant` to PhotoThumb, whose default is the
  full-width card photo, so the row showed only a huge photo and the heart. The rows are now flat cards with a 96px
  photo, name, category, description, normal price (or the offer price with the normal price struck through) and
  the offer line with portions and pickup time. Migration `20261105000200_menu_row_details.sql` adds `normal_price`
  and `description` to `student_canteen_menu` and `student_favorite_menus` (both menu fields students could
  already read through menu RLS).
- **Filled heart (follow-up 3c)**: the owner asked for a solid heart without the dangerSoft disc. Lucide's font has
  outline glyphs only, so `Icon` got a `filled` option that draws the same Lucide path with react-native-svg
  (already a dependency for the ticket QR) for the names listed in `FILLED_PATHS` (heart only). The one-Icon-wrapper
  rule holds. The toggle animates with reanimated (pop on save, dip on remove), off under reduced motion.
- **Reload feedback (follow-up 3d)**: the owner asked for a visible indicator on "Muat ulang". EmptyState actions and
  ErrorState's "Coba lagi" now run their action as busy: the button shows its spinner and a polite status line
  "Memuat ulang…" appears under it, for at least `motion.minBusyMs` (700 ms) so a fast refetch is still noticed.
  Callers return the refetch promise (`() => q.refetch()`), so the spinner lasts until the data arrives.

## Motion pass (2026-11-03)

- **Library**: react-native-reanimated 4.7.1 with react-native-worklets 0.13.0 and react-native-gesture-handler
  3.3.0, already installed and not listed by `npx expo install --check` (that check only flags unrelated SDK
  patch bumps such as expo 58.0.22 and react-native 0.88.1, left alone because this run is motion only). No
  `babel.config.js`: babel-preset-expo 58 adds the worklets plugin itself. Reanimated 4 needs the New
  Architecture, which is the SDK 58 default.
- **Web support** was checked in the installed package, not from memory: `useAnimatedStyle`, `withTiming`,
  `withSpring`, `withRepeat` and `makeMutable` run in JS on web, and the entering/exiting layout animations have a
  web implementation (`src/layoutReanimation/web`). The app uses layout animations only for opacity (`FadeIn` /
  `FadeOut` on the search clear button and the toast exit); everything else is plain shared values on opacity
  and transform, which behave the same everywhere. No animated SVG props are used (their web support is
  uneven), so the success check animates the disc and tick with transforms.
- **Reduced motion**: Reanimated's `useReducedMotion` reads the setting once at start-up. `useReducedMotion` in
  `src/components/ui/useMotion.ts` starts from that value and keeps it live through one shared
  `AccessibilityInfo` `reduceMotionChanged` subscription (react-native-web implements it with a guarded
  `matchMedia`, so the static export never touches `window` at build time). With reduced motion there is no
  movement, scale, slide or shimmer. The fades that only change opacity (chip, sidebar and switch fills) still
  run, as the brief allows.
- **Tokens**: every duration, scale, distance and spring lives in `src/theme/motion.ts`, re-exported from
  `tokens.ts` so `theme.motion` and `motion` keep working. Colour `shimmerEdge` was added for the gradient edges.
- **Entrances run once**: `FadeRise` (renamed from `FadeIn`, which clashed with Reanimated's `FadeIn`) decides on
  its first render whether and when to animate, so re-renders, Realtime stock updates and reordering never
  replay it. Items past the sixth do not animate, so pages loaded on scroll appear at once. There are no
  FlatList/FlashList recycled cells in this app (lists are ScrollView + map). **Bug fixed:** `ResponsiveGrid`
  keyed its cells by index, so a reorder (a sold-out offer sinking to the end after a Realtime update) remounted
  items and replayed their entrance; the cells are now keyed by the child's own key.
- **Toasts float**: toasts were rendered inline, so showing or hiding one pushed the page content. The brief
  requires no layout shift, and reserving a permanent blank row would be a bigger layout change, so `Toast` now
  floats over the top of its parent (`layout.floatLayer`), centered, at most `dialogWidth` wide. The owner should
  check this placement on each screen with a toast.
- **Overlays**: `useOverlayTransition` keeps a Modal mounted until its closing animation ends. `Dialog` now fades
  and scales from 0.96 (before, web had no animation at all because RN Web's Modal animation can stick in a
  paused page); `SidePanel` slides in from the right on wide screens and fades on phones. The sheet's swipe
  thresholds moved from component constants into tokens. The native scanner modal keeps the platform slide and
  switches to none with reduced motion. `Sheet` (menu form, full screen) is unchanged.
- **Skeleton shimmer**: one module-level clock (`makeMutable`) drives every Skeleton; it starts with the first one
  and is cancelled when the last unmounts. The band moves with `translateX` only.
- **Count-up** runs once per mount, the first time the value is above zero; later changes (period switch,
  Realtime) show at once, and a change mid-count is absorbed. It still uses `requestAnimationFrame` and React
  state because the text has to go through `src/lib/format.ts` on the JS thread.
- **Not animated on purpose**: blur and boxShadow (cost and uneven support on web), widths and heights. The
  SegmentedControl pill gets its width from layout (state, recomputed on resize) and only its `translateX`
  animates, so a breakpoint change never leaves it mid-way.

## First-run redesign (2026-11-05)

- **shadcn registry skipped**: this repo has no NativeWind/Tailwind, `components.json`, `babel.config.*` or
  `metro.config.*`; styling is React Native `StyleSheet` plus `src/theme`. The shadcn MCP configured in
  `.mcp.json` also exposed no tools/resources in this session. Radix/DOM registry components are therefore not
  compatible, and the equivalents (segmented switch, alerts, pager controls) were built from `src/components/ui`.
- **Splash background and handoff**: the native splash now uses `#15479E` in both themes and the in-app
  `LaunchSplash` reuses the same `splash-icon.png`, so the native image and the JS overlay are pixel-identical.
  A `splashBg` token was added to both palettes (theme-independent on purpose) for the boot frame and overlay.
  `LaunchSplash` now owns `SplashScreen.hideAsync()` and hides the native splash only after its first layout;
  `RootNavigator` no longer hides it. Because the overlay is already pixel-identical, hiding it there is
  seamless; the overlay itself then stays up (static mark, no spinner) until the saved session and profile
  finish loading, and only then runs its motion. It is mounted once for the whole boot rather than per
  route branch, so web never flashes a loading spinner between the boot frame and the splash. The overlay is
  about one second (mark 320ms of subtle scale, wordmark 280ms after 100ms, hold, 200ms exit) and only
  cross-fades with reduced motion.
- **Onboarding flag**: stored with the existing AsyncStorage wrapper under `app.onboardingSeen` (localStorage on
  web), read during the root boot before any route renders, so the first launch never flashes sign-in. Storage
  errors fall back to "not seen". The route is `/onboarding`, unguarded for signed-out users; a signed-in user is
  redirected home unless opened with `?from=account` from the student Akun. Finishing or Lewati on a first launch
  uses `router.replace('/sign-in')`; from Akun it goes back. Android back steps to the previous slide, and on
  slide 1 keeps the platform behaviour. Arrow keys and Previous/Next are web and native affordances; the pager
  itself is swipe-only on native.
- **Combined auth screen**: `/sign-in` and `/sign-up` still exist and still export `SignInScreen`/`SignUpScreen`
  (tests import the former). Both render `AuthScreen` with the route's initial mode; Masuk/Daftar is local state
  so switching does not push history. The split layout moved from 768 to 1024 (`breakpoint === 'desktop'`) and
  the form is one card capped at 440px on both layouts. Forgot/reset reuse the same shell without a switcher.
- **Auth rules untouched**: fields, Zod schemas, Supabase calls, error-code mapping, session handling and
  post-login routing are unchanged. The Daftar tab stays visible before login because the role is unknown; the
  form creates the existing student account and says so. The existing forgot-password link is kept (it is not a
  new flow). The login label now says "Email atau ID kantin" with a helper line; the `@`/ID rule is unchanged.
  Password show/hide was already in `TextField` with accessible labels and was reused as is.

## First-run revision (2026-11-05)

- **Real notch, no patch**: `LabelInput` draws the whole pill outline with `react-native-svg` and leaves the
  straight top edge out of that path. Two short line Views then draw the top edge; on focus/value they retract
  from the label's middle outward, so the gap is transparent and works over the auth gradient. A
  background-coloured label patch was rejected because it would not match a gradient. `react-native-svg`
  (15.16.0) and `react-native-reanimated` (4.7.1) were already installed, so nothing was added.
- **Label geometry**: height 56, full pill radius; the label starts at `max(14, radius + 4)`, lifts with a
  single translate + scale to 0.78 and is measured with `onLayout`; the notch is the measured label width plus
  5px each side, clamped inside the straight edge. A per-letter hop was skipped: it would add one worklet per
  glyph for a motion the brief allows replacing with the smooth lift.
- **Input states**: fill `surface`; resting outline `borderInput`, focus `primaryBright`, error `danger`;
  label placeholder `placeholder`, filled `textMuted`, focused `primaryText`, error `danger`. The eye toggle
  reuses `IconButton` with the existing `eye` / `eye-off` icons, `common.showPassword` / `hidePassword`, and
  calls the input's `focus()` after toggling so pressing it never takes focus away from the field.
- **Auth layout replaced**: `AuthScreen` no longer uses `AuthShell`, the wordmark/logo, the brand panel or any
  illustration. It is one centred 440px column on a vertical gradient (`bg → primarySoft` in light,
  `bg → surface` in dark), with a `SafeAreaView` + `KeyboardAvoidingView` + `ScrollView` so a focused field is
  reachable at 320px and during the native keyboard. `AuthShell` stays for forgot/reset/confirmed screens.
- **Mode switch and state**: a new `AuthModeSwitch` is a full-width tablist with one primary-filled pill; it
  slides with `motion.base` (200ms) and jumps with reduced motion. The identifier and display name live in
  `AuthScreen`, so an email/ID survives switching; each form keeps its own password, errors and submit state,
  so unmounting on a mode switch clears the password and its errors. The route wrappers still pass
  `initialMode`, so `/sign-in` and `/sign-up` remain the mode carriers. Test IDs are unchanged.
- **Auth choices**: the forgot-password link was removed from this screen as requested; the
  `/forgot-password` route, reset flow and email-confirmation screen are untouched. The existing ID/email
  rule, schemas, Supabase calls, error mapping and post-login routing are unchanged. The signed-out language
  toggle was kept, compact, below the mode footer: without it an English-speaking first-time user would have
  no way to change the default language.
- **Button**: `Button` gained `pill?: boolean`; only the auth submit uses it, so onboarding and other buttons
  keep the default 14px radius.
- **Onboarding config**: `src/features/onboarding/slides.ts` is the single array
  `{ key, titleKey, bodyKey, image: null }`. `image: null` renders a 28px-radius dashed frame in
  `primarySoft` with the `image` icon and `onboarding.imageLabel`. The old SVG illustrations were deleted;
  `expo-image` renders real files and only the config changes when `image` becomes `require(...)`.
- **Onboarding controls**: no Skip or Next. Native swipes use a horizontal paged `Animated.ScrollView`; web
  gets clickable dots (tab semantics, 44px hit areas) and left/right arrow keys. The active dot animates its
  width. Slide 3 raises primary Daftar and secondary Masuk, which call `markSeen()` and then
  `router.replace('/sign-up' | '/sign-in')`; from Akun (`?from=account`) those CTAs are hidden and a back
  control returns to the account screen. Android back still steps one slide and then leaves the route.
- **Onboarding motion**: the image/placeholder floats 6px over 3s, the image moves at 15% of the swipe
  distance, copy fades/rises 12px with a 60ms body delay on activation, the slide-3 buttons use a soft spring
  and every pressable keeps the existing 0.98 press scale. Reduced motion disables the float and parallax and
  makes the copy, dots, CTA and pager changes instant.
- **Onboarding copy and strings**: each slide has one headline and one short polite "kamu" line in Indonesian
  and English. Unused `onboarding.skip` / `next` / `start` / `previous` and the old auth subtitles were removed
  from both locale files; new keys are at parity. `docs/ONBOARDING_IMAGES.md` holds the 1200×1200 transparent
  artwork specs and the exact asset paths.

## First-run revision, round 2 (2026-11-05)

- **Guide shows again**: the storage key moved to `app.onboardingSeen.v2`, so the revised guide is shown once
  more to anyone who had already finished the old one. The old key stays in storage but is never read.
  `OnboardingProvider` gained `resetSeen()`, backed by `clearOnboardingSeen()`.
- **Debug entry**: the auth screen shows a link button only when `__DEV__` is true. It resets the seen flag and
  opens `/onboarding?from=auth`; that variant shows the back control but keeps the slide-3 Daftar/Masuk
  actions, so it can be previewed without permanently marking the guide as seen until it is finished.
- **Thinner borders**: the floating-label outline and the mode-switch track now use `layout.hairline` (1px)
  instead of `layout.fieldBorder` (1.5px). The switch cells are 48px tall, so the selected pill fills the whole
  cell with the existing 4px track padding; nothing is drawn only around the label text.
- **No duplicate account copy**: the "Belum punya akun / Sudah punya akun" footer link and the register
  subtitle were removed, along with `auth.toSignUp` / `auth.toSignIn` / `auth.registerSubtitle*`. The tablist
  is now the only way to switch modes. Test IDs for the form and mode tabs are unchanged.
- **Full-height form**: the heading, switch and form are top-aligned rather than vertically centred. The gap
  from the heading to the switch is 32px, the form follows by 24px, and the language/debug footer uses
  `marginTop: auto` so a phone layout reaches the bottom of the screen instead of stopping in the middle.
- **Responsive desktop**: from 1024px the page is a two-pane row. The left pane carries the existing tagline,
  a short body line and three value rows (search / clock / ticket); the right pane centres the 480px form.
  Still no logo, wordmark or app name. Under 1024px it is the single 440px column. All new strings are in both
  locales at parity.
- **Unchanged**: schemas, Supabase calls, error-code mapping, session handling, post-login routing, field
  test IDs and the floating-label behaviour. No new packages.

## First-run revision, round 3 (2026-11-05)

- **Onboarding is responsive**: at 1024px and wider the page widens to `tabletContentWidth` (1120) and each
  slide becomes a row: the artwork on the left (up to 520px, scaled by the window height and width) and the
  copy on the right, left-aligned at the metric title size. Under 1024px it keeps the centred 320px image and
  title/body stack. The pager still measures its own width, so resizing re-aligns without a jump.
- **One start action**: the two slide-3 buttons were replaced by one primary `Mulai` / `Get started` pill below
  the dots. It is visible on every slide and always ends the guide by calling `markSeen()` and
  `router.replace('/sign-up')`, because a first-time user is always registering. From Akun (`?from=account`)
  the button is hidden along with the old auth actions; the debug `?from=auth` preview keeps it.
- **Auth switch**: the Masuk/Daftar track no longer has a border. The surface-coloured track is the only
  background, and the primary pill fills its whole cell with the existing 4px padding, so the blue reaches
  the track's inner edge instead of leaving a border ring.
- **Mode-change animation**: the form is wrapped in `FadeSwap` (opacity, `motion.base`) and an
  `Animated.View` with `LinearTransition.duration(motion.base)`, so adding or removing the name/email fields
  fades the new form in and animates the height instead of snapping. Both are skipped with reduced motion.
  The identifier/name still live in `AuthScreen`; passwords and errors still clear through unmounting.
- **New string**: `onboarding.start` in both locales. No auth schemas, Supabase calls, error mapping or test
  IDs changed.



## Auth redesign: Sepiring (2026-11-06)

- **One frame again**: `AuthScreen` uses `AuthShell` again, so sign-in, sign-up, forgot-password,
  reset-password and email-confirmed share one frame. This reverses the earlier "Auth layout replaced"
  decision.
- **Phone and tablet**: a navy→blue hero with the leaf wordmark, ID/EN pill, tagline, one body line and
  the plate/leaf `AuthArt`; one floating form card overlaps the hero by 32px. The hero art scales in once
  and floats 6px over 9s; reduced motion shows the final frame with no movement.
- **Desktop**: a 44/56 split. The brand panel carries the wordmark, language pill, tagline, body, the three
  existing value rows and the plate art; the form pane centres the 440px card (32px padding).
- **Form**: inputs move from the floating-label `LabelInput` to the system `TextField` (50px, 14px radius,
  label above, left icon, example placeholder). The CTA keeps the 14px button radius. The selected
  Masuk/Daftar pill keeps its shape; only the track changes to `surfaceAlt` so it reads in light mode.
  (Superseded: the next section returns auth to the reference floating-label field.)
- **Forgot link restored**: "Lupa kata sandi?" sits at the right of the password label row and opens the
  existing `/forgot-password` route. `TextField` gained a `labelAction` slot for it.
- **Language control**: the ID/EN pill moved from the form footer to the top right of the auth brand area
  on every auth screen. `LanguageToggle` gained `tone="hero"`; `SegmentedControl`'s hero tone uses a
  translucent track, a white selected pill, navy text and the 36px chip height.
- **Content and logic unchanged**: only existing `auth.*` strings are used, with no new copy, stats, SSO,
  KTM or photos. Schemas, Supabase calls, error mapping, session handling and field test IDs are untouched.
- **Design record**: the three direction previews and the approved choice live in
  `design/login-redesign/`; `DESIGN.md` section 11 describes the implemented frame.

## Auth inputs: reference floating label and password strength (2026-11-06)

- **Reference field**: `src/components/ui/LabelInput.tsx` now follows
  `docs/reference/LabelInput.reference.tsx`: a 52px field whose label rests as the placeholder, then
  lifts onto the top edge at 0.78 scale. On focus the letters hop in sequence
  (`motion.labelHopPx`, `labelHopMs`, `labelHopStaggerMs`), the outline ink darkens in place and the
  top edge opens from the label's middle outward. The notch is measured from the rendered label, so
  it fits every locale. Reduced motion settles the label, ink and gap instantly.
- **Ink without colour animation**: the lifted outline colour is a second path whose opacity follows
  the lift, over the resting path; the two top-edge halves use the same overlay. Only opacity and
  transform animate, and the colour survives on web (an animated SVG `stroke` did not repaint).
- **Where**: sign-in, sign-up, forgot-password and reset-password use `LabelInput` with the existing
  `auth.placeholders.*` / settings placeholders. The eye toggle, `secure`, error and helper slots are
  unchanged, as are all field test IDs. The sign-in "Lupa kata sandi?" link moved below the password
  field (the old `TextField` label slot is gone).
- **Strength meter** (superseded 2026-11-09 by the Tuner rail below): `PasswordStrength` showed only
  while a sign-up password was typed. Four ascending bars (8/12/16/20px) filled left to right like a
  signal gauge, coloured by score: danger, urgency, primaryBright, success. A shield icon and the
  level word sat beside them; the shield and bars popped when the score changed. The score is local
  and presentational (length 8+/12+ plus two/three character kinds), so submission rules are
  untouched. Strings are `auth.strength.*` in both locales; the empty field still shows
  `auth.passwordHint`.
- **Doc alignment**: `layout.labelInputHeight` is 52. The old gauge geometry and pop tokens
  (`layout.strengthBar`, `motion.strengthPopFrom`) were replaced by `layout.strengthRail` and
  `motion.strengthWordRise` on 2026-11-09. `TextField` remains the system field for the rest of the
  app.

## Password strength: the Tuner rail (2026-11-09)

- **Chosen direction**: after three live, full-width previews (Tuner, Verdict, Arc) the user chose
  **Tuner**. The record and reference shots live in `design/password-strength/`
  (`direction-approved.md`, `design-demos/dir-1.html`, `shots/compare-{light,dark}.png`).
- **The meter**: one full-width rail replaces the four ascending bars and the shield. A 4px track
  carries a coloured fill and a 13px bead with a 21px low-opacity halo; three 1.5×5px ticks sit at
  25/50/75%, quiet enough to read as a scale rather than four segments. "Kekuatan" sits above on the
  left and the level word on the right, so the indicator uses the input's whole width.
- **Motion**: the fill (`scaleX` from a left origin) and the bead (`translateX` to the score) share
  one 320ms ease-out move. When the level changes, the word fades in with a 4px rise instead of
  popping. Reduced motion settles fill, bead and word instantly.
- **Unchanged**: the 1–4 score (1 base point, +1 for length ≥8 and ≥12, +1 for two and three
  character kinds, capped), the danger / urgency / primaryBright / success tone mapping, the
  `auth.strength.*` strings, the progressbar role with live region, and the rule that nothing renders
  until a password is typed. No schema, submission or auth logic changed.
- **Tokens**: `layout.strengthRail` (`height` 16, `track` 4, `head` 13, `headBorder` 2.5,
  `tickWidth` 1.5, `tickHeight` 5, `halo` 21) and `motion.strengthWordRise` (4) replace
  `layout.strengthBar` and `motion.strengthPopFrom`.

## Beranda and navigation: Pasar Pagi (2026-11-10)

- **Chosen direction**: after three live previews (Pasar Pagi, Live Kantin, Bento Rescue) the owner chose
  **Pasar Pagi**. The record and reference shots live in `design/home-redesign/`
  (`direction-approved.md`, `pasar-pagi.*`, `nav-bars.*`, `shots/`). Only the student Beranda and the
  bottom navigation are rebuilt; every existing feature stays.
- **Hero**: `StudentHomeHero` replaces the old page header plus the separate savings summary card on
  Beranda. One gradient panel carries the greeting, campus, notification bell, avatar, live offer count,
  the savings count-up (`get_my_impact`), the rescued-portions chip, a Dampak link and a real 7-bar
  sparkline from `get_my_weekly_impact`. Phones get the edge-to-edge gradient with the status-bar inset;
  tablet and desktop get the same panel as a radius-24 inset card. Two soft auras, one sheen sweep, a
  pulsing live dot and staggered bar growth run once; reduced motion renders the final frame. No preview
  numbers or names are hardcoded; the bars use real rows.
- **Search and offers**: the search field overlaps the hero's bottom edge on phones. The soonest-ending
  available listing becomes `FeaturedListingCard` (photo, discount, countdown, kicker, stock, title,
  canteen, price pair, reserve affordance; split photo/info from desktop) and the rest stay in the
  existing responsive `ListingCard` grid. Search, Favorit/category chips, Semua / Segera berakhir /
  Masih tersedia, realtime stock, infinite canteens, pull-to-refresh and all empty/error states are
  unchanged. The 7-day weekly query is refetched with the rest on pull-to-refresh.
- **Dock**: one floating translucent bar for both roles. A measured primary capsule slides behind the
  active item over `motion.slow` with `easeOut`; it snaps on first placement and with reduced motion. The
  student dock has four tabs, the canteen dock six with compact labels and Kode as the 56px raised center
  button (`fab="confirm"`). Tab roles, labels, selected state and `tab-*` test IDs are unchanged. The
  navigator bar is now background-only (no stock border/shadow) so the dock reads as floating.
- **Tokens**: `dockShadow` (light 0 14px 34px rgba(11,31,92,0.14), dark 0 12px 30px rgba(0,0,0,0.45)),
  hero colors (`heroGlow`, `heroDotGlow`, `heroSpark`, `heroSuccessSoft`, `heroSuccessBorder`,
  `onHeroSuccess`), photo scrim tokens, `layout.heroSparkHeight/BarWidth` and motion tokens
  (`heroSheenMs`, `heroSheenDelayMs`, `heroLivePulseMs`, `sparkGrowMs`, `sparkStaggerMs`). No raw colors
  in screens. The old `FloatingSummaryCard` savings block is no longer used on Beranda.
- **Card a11y/test hook**: `ListingCard` now accepts `stockTestID`, and the data wrapper passes
  `listing-stock-{id}`; the accessible name uses `listings.cardA11y` ("{title} dari {canteen}") so the
  existing student redesign tests keep their stable handles.

## Live password confirmation (2026-11-09)

- **Behaviour**: `AuthForm` now compares "Kata sandi" and "Konfirmasi kata sandi" while the user
  types. A mismatch reports `auth.validation.passwordMismatch` as soon as the confirmation loses
  focus or reaches the password's length, so the first few characters do not flash red. Correcting
  the field clears the message without a submit; editing either password re-checks. Pressing Create
  account still runs the schema, but no longer has to be the first time a mismatch is revealed.
- **Reset**: the confirmation's touched flag clears with the mode-scoped password and confirmation
  state when switching Masuk/Daftar, so returning to Daftar starts quiet. No new strings, schema
  rules, submission flow or tokens changed.

## Reserve page: hybrid Dapur ke Meja × Papan Live (2026-11-10)

- **Chosen direction**: after three live previews (A · Tiket Penyelamatan, B · Papan Live, C · Dapur
  ke Meja) the owner chose a **hybrid**: C's cinematic photo and hanging price tag, B's detail board,
  and no stock pips. The record and reference shots live in `design/reserve-redesign/`
  (`direction-approved.md`, `index.html`, `shots/`). Only the student reserve page is rebuilt.
- **Photo and price**: the detail photo is 480px on phones and desktop, full-bleed with the round back
  button, a solid discount stamp at the bottom left, and a very slow push-in (`detailPhotoZoom` 1.06
  over 12s, alternating). The floating price tag (large discount price over the struck normal price)
  pulls up over the photo's bottom edge and tucks under the board card. Reduced motion leaves the
  photo still.
- **Board card**: the one floating card on the page. It carries the "Papan penyelamatan" kicker, the
  heart, title, canteen + location, simulated / "Habiskan sebelum" chips, the `StockRing` (number
  inside, "dari N"; urgency-colored at ≤20% and pulsing on Realtime changes) and
  `DeadlineCountdown` (urgency chip, one largest live unit, "Ambil sebelum HH.mm WIB"). Location and
  payment rows follow under a hairline. The B-style "Sisa 5 dari 10" pip row is gone.
- **Dock and success**: quantity + total on one line, a full-width CTA that names the quantity and
  total ("Pesan N porsi · Rp ..."), and the cashier note. Success becomes a compact inline pickup
  ticket: check, "Tunjukkan kode ini ke kasir kantin", the code with one copy control
  (`PickupCode compact`), "Ambil sebelum ...", and "Lihat pesanan saya". The QR stays in Pesanan.
- **Desktop**: back bar with "Detail penawaran" and the canteen, photo + hanging price tag +
  description on the left, board + reserve card on the right. Phones keep the sticky dock.
- **Unchanged**: reserve RPC, stock/deadline enforcement, 3-portion cap, realtime stock, test IDs
  (`reserve-submit`, `reserve-quantity`, `reserve-success`, `reserve-error`, `pickup-code`), copy
  "Bayar di kasir kantin saat mengambil makanan", and all existing i18n parity rules.
- **Tokens**: `layout.detailHero` / `detailHeroWide` (480), `detailTagOverlap` (36), `detailTagTuck`
  (14), `stockRing` (96), `stockRingStroke` (8), `reserveStepperWidth` (150); motion
  `detailPhotoZoom` (1.06), `detailPhotoZoomMs` (12000), `countdownPopScale` (1.06),
  `successCodeFrom` (0.92). No raw colors in screens.

## Beranda: search in the hero and canteen offer filters (2026-11-11)

- **Search on the blue**: the Beranda search field now renders as the last child of `StudentHomeHero`, on
  the gradient, instead of overlapping its bottom edge from the white body. The hero keeps its text and
  padding tokens; the field keeps its surface fill and existing test ID. Search, Favorit/category chips,
  debounce and result behaviour are unchanged.
- **Favorit and food types labelled**: the single carousel now holds two labelled groups. A muted
  "Favorit" title sits above the "Hanya favorit" heart toggle, and "Jenis makanan" sits above the
  category chips; the groups are spaced apart, so the saved-items toggle reads as its own filter.
- **Offers, not rescues**: "Penyelamatan tersedia" becomes "Penawaran tersedia" (id/en) and the "Lihat
  semua" action is removed. The whole offer section (heading, canteen filters, empty state) is hidden
  once the listings load with no active offers; the loading skeleton and error state still render.
  The old status filters (Segera berakhir / Masih tersedia) are replaced by
  canteen-name chips: Semua plus one per canteen that has an active offer, alphabetical from the loaded
  listings. The chosen chip filters the featured card and the grid; sold-out offers stay visible and sink
  to the end, and the featured card still requires stock. No schema, RPC or query changes.

## Pesanan: tiket + lini masa (2026-11-12)

- **The active tab is never a dead end.** The screen used to render "Riwayat terakhir" only when an
  active ticket existed, so a student with 0 active and 13 finished orders saw a blank page. Recent
  history (3 compact rows + "Lihat riwayat") now always follows the active content, and an empty active
  list gets a composed card: "Tidak ada pesanan aktif", "Lihat penawaran", "Lihat riwayat (n)".
- **Active tickets sort by pickup deadline in the UI**, not by `created_at`. The RPC still returns live
  orders first (a code can never scroll out of the 100-row cap); the nearest deadline is what the
  student needs at the counter, so it is on top. The screen also schedules one refetch at the exact
  nearest deadline, so a ticket moves to history at the deadline instead of waiting for the 30s poll.
  Rejected: sorting in SQL (the same rows feed Dampak, which sorts by pickup time itself).
- **History is a ledger, not a repeated list.** Rows group by Jakarta calendar day (Hari ini, Kemarin,
  then "Rabu, 28 Oktober"), with status filters (Semua / Selesai / Dibatalkan / Kedaluwarsa) and real
  counts. A zero-count chip is honest and leads to a composed "Tidak ada pesanan dengan status ini" +
  "Tampilkan semua" state. Each row is two lines: title + amount, then portions · canteen · time +
  status (icon and text, never color alone).
- **The summary counts picked_up only**, exactly like Dampak: portions and rupiah saved from real
  picked-up orders, with a link to Dampak. No invented numbers and no second definition of impact.
- **History context comes from `get_my_orders`, not from `listings` RLS.** The old extras query read
  `listings` as the student, which hides closed/expired listings, so history lost its photo, category
  icon and canteen location. `get_my_orders` (SECURITY DEFINER, scoped to `auth.uid()`) now also
  returns `photo_path`, `category`, `canteen_id`, `canteen_location`, `canteen_active`,
  `listing_status` and `quantity_available`. A second migration lets a student read the photo of a
  listing they ordered after it closes (the signed-URL request still needs storage SELECT).
  `fetchOrderExtras` stays because Dampak still uses it.
- **Recent history is a preview; the Riwayat tab is the full ledger.** No detail sheet, no reorder and
  no new route in v1: the scope was UI/UX + order context, and `listing_status` / `quantity_available`
  are returned for a later "order again" path without another RPC change.
- **Desktop gets a rail, tablet gets the full width.** The first pass capped history at a 720px reading
  column, which on a 1440px canvas left half the page empty (the owner's screenshot). From 1200px, desktop pairs
  the main column with a 360px rail (`layout.ordersRailWidth`): Aktif puts "Riwayat terakhir" and the
  impact card there, Riwayat puts the status filters (vertical radio rows, same counts as the phone
  chips) and the impact summary there, so filters and context sit beside the ledger instead of above
  it. Tablet keeps one column but drops the 720px cap, so rows reach both edges. Rejected: a two-column
  day timeline (reading order breaks), and a wider ledger with a capped rail (leaves a gap at the right
  edge).
- **Feedback**: cancel keeps the confirm dialog and adds one success toast per cancellation; the
  ticket disappears, the history count updates and the new empty/active states take over.
- **Unchanged**: reserve/cancel RPCs and their guards, `splitOrders`, test IDs (`order-*`, `cancel-*`,
  `pickup-code`, `pickup-qr`), the QR tile and its policy, and every canteen/admin/Impact screen.

## Beranda: the desktop and tablet canvas (2026-11-12)

- **The page uses the whole canvas instead of a 1200px island.** Beranda passed
  `cap={layout.homeContentWidth}` (1200), so on a 1440 content column the hero, offers and canteen
  list sat in a narrow centered strip with large empty margins (the owner's screenshot). The cap is
  gone: Beranda now uses the same 1440 desktop / 1120 tablet content width as Pesanan and the other
  screens, so its left and right edges line up with the rest of the app. `homeContentWidth` is
  deleted rather than left as a second, smaller content token.
- **Canteens become cards from tablet up.** The phone keeps the single flat card of rows (fast to
  scan, one surface). From 768px the same row becomes its own card in a `ResponsiveGrid`:
  2-up on tablet, 3-up on desktop, matching the offer grid above. In a card the text grows
  (`flexGrow`) so the chevron sits at the card's end instead of hugging the copy, and the card
  grows to the row height so a canteen with a location or matched menus does not leave ragged
  bottoms.
- **Offers keep their 1–3 columns and the featured card stays full width.** The featured offer is
  already a split photo/details card from desktop; with the wider column it reads as the page's
  hero instead of a small tile. No new sections, no invented content: the same offers, filters,
  canteen list and states, only composed for the wider canvas.
- **Tablet is one full-width column.** No reading-column cap and no rail: the hero, chips, featured
  offer, offer grid (2-up) and canteen cards (2-up) reach both edges, so a 768–1023 viewport no
  longer looks like a stretched phone.
- **The hero impact tile hugs its content.** The desktop "Dampak" tile had a 200px `minWidth` while
  its content (link, 7-bar sparkline, caption) was ~100px, so the bars clustered in the left third
  with a wide empty right side (the owner's screenshot). The floor is gone and the tile is padded by
  its content; on desktop the seven bars are a little wider with a larger gap so they fill the card
  as a chart. Phone and tablet keep the original thin 6px bars, where the sparkline floats beside the
  savings amount without a surface.


## Dampak: Kebun Kecil (2026-11-12)

- **Direction B won the prototype round.** Three HTML comps lived in `design/impact-redesign/`
  (A Buku Tabungan, B Kebun Kecil, C Papan Dampak); the owner picked B. The garden metaphor carries
  growth without gamification: a sprout for the all-time total, seven stems for the week, a vine for
  rescues and soil beds per canteen. No levels, badges, ranking, streaks or CO₂ (DESIGN.md ban);
  green is used only for growth/success and the one blue accent stays the action.
- **The weekly goal is a real stored preference, not a computed target.** `profiles.weekly_goal_portions`
  defaults to 10 and is checked 3–21 by `set_my_weekly_goal`. The week is the current Mon–Sun
  Jakarta calendar week, the same window the stem chart draws; Beranda keeps its independent
  rolling "last 7 days" sparkline from `get_my_weekly_impact`. The comparison to last week is shown
  only when there is a real basis (not on a double-zero week), so the page never invents progress.
- **New RPCs are `security definer` with an explicit owner filter.** Unlike the older
  invoker-based `get_my_impact`, the overview/week/by-canteen/recent RPCs each set
  `student_id = auth.uid()` inside the definition, which keeps the aggregate scans predictable and
  stops an accidental RLS-narrowed empty result from looking like "no impact". The campus summary is
  aggregate-only (portions, students, canteens, 30-day portions) and exposes no student rows.
  Execute is granted to `authenticated` only.
- **Beranda keeps `get_my_impact` / `get_my_weekly_impact`; Pesanan does not.** Reusing them on
  Beranda avoids extra calls on the busiest screen. The Pesanan Riwayat summary switches to the
  true all-time `get_my_impact` instead of the locally capped 100-order history, so its portions and
  rupiah no longer freeze once history grows. `historySummary` remains for local filters only.
- **No Porsi/Rupiah toggle on the chart.** The prototype had one; the final page keeps portions as
  the only chart unit (the goal is in portions) and shows weekly rupiah as a quiet metric in the
  card foot, which avoids a control that changes nothing about the garden.
- **The goal sheet is controlled by the screen.** `MyImpactScreen` owns `goalDraft`; `GoalSheet`
  only renders and calls back. The first pass mirrored `goal` into local state with an effect,
  which the React lint rules reject (cascading render) and which could overwrite a draft on a
  background refetch. Opening the sheet resets the draft from the loaded goal.
- **Motion is decorative and optional.** Sprout growth/sway, sequential stem growth, goal and
  canteen bar fills, the vine draw and row FadeRise are transform/opacity only and collapse to
  the final state with reduced motion. Nothing animates a number the user is reading.
- **Empty state teaches, it does not fake data.** "Kebunmu belum ditanami" gives three real steps and
  the two real actions (Cari penawaran / Lihat pesanan) plus the campus card; there is no greyed-out
  chart or locked badge.

## Student page header: phone sheet (2026-11-13)

- **Phones get a sheet, not a banner.** The gradient band now closes with a rounded bottom edge
  (`radius.sheet`), so it reads as a deliberate surface instead of a rectangle cut off by the first
  card. Tablet and desktop keep the existing inset rounded card / plain heading row.
- **One anchor per header.** The phone title is `metricLg` white on its own line; a page icon tile
  would compete with a 20px title, so the tile is gone (and the `icon` prop with it). Header actions
  sit in their own bar opposite the back button, or beside the title when there is no back button,
  so an action never squeezes the title. This replaces `actionBelowOnPhone`.
- **The subtitle is text, not a badge.** "Kebun kecilmu di UMN" is plain `onHeroMuted` body text; a
  map-pin appears only when the line names a place (`subtitleIcon`, used by canteen detail). The
  translucent pill made every subtitle look like a status chip.
- **The first card tucks into the sheet.** On Dampak and Pesanan the gradient continues 24px behind
  the top edge of the first real card instead of ending above it. The band gains that padding and
  gives it back as an equal negative margin, so the card does not move; only the blue behind it
  grows. The band's bottom radius is removed while tucked, leaving the card's top corners as the
  seam. Loading, error, and bare empty-text states keep the rounded sheet, because text on blue
  would read as part of the header. `HeroBand` owns the mechanic (`overlap`), and the screens gate
  it by their first block; tablet and desktop ignore it. The other student pages keep the rounded
  sheet until the owner reviews these two.
- **The weekly stems lose their leaf tips.** They were decorative noise on top of the chart and
  visually collided with the goal line; the rounded stem tips and the today color already carry the
  reading. Leaf-related tokens and the pop animation were removed with them.

## Akun control center (2026-11-14)

- **One shared control center for all three roles.** Tablet and desktop show a 240px section
  index beside one detail pane, capped at 1040; phones show the identity card and every section in
  one list. The phone version is deliberately not an accordion: preferences stay visible and there
  is no height animation or hidden setting. The admin screen keeps its "Pengaturan akun" heading
  and reuses the same content, aligned to the heading edge.
- **The index is role-aware.** Students get Simpanan and Bantuan; canteen and admin do not. The
  shared account components live in `src/features/settings/` and never fetch data themselves
  except the identity card (canteen name/location) and FavoritesRow.
- **Phones drop the section title blocks.** On tablet and desktop the title block gives the detail
  pane its context; in the phone list it repeated what the card already said and pushed the controls
  apart. Phones render the same cards without the head, so the page is a short stack of controls
  that can be scanned without scrolling. Flush and padded bodies each get their own inset without
  the head, and the aria heading is omitted with it instead of leaving an empty one.
- **Rename and sign-out use the same BottomSheet as the password flow.** Both slide up on phones
  and become the centered dialog from 768px, instead of a separate Dialog on every size. The
  rename sheet keeps the single primary "Simpan"; the sign-out sheet keeps an explicit "Batal"
  beside the danger action.
- **Inline pickers replace the language and theme sheets.** Language is the existing segmented
  control with the same save/error behavior. Theme uses three real mini previews rendered through
  `ThemeScope` (Sistem shows both halves), so the choice is visible before the tap; the selected
  tile gets a primary ring and a spring check.
- **Sign-out is a danger zone, not a row.** A surface card with a solid danger button opens a
  confirmation sheet; a failed sign-out surfaces as a danger toast. The old instant row is gone.
- **The display name is editable.** `updateDisplayName` uses the existing owner update grant on
  `profiles.display_name` (no migration), then `refetchProfile()` updates the sidebar chip. The
  field trims, caps at 80 characters and closes without a request when unchanged.
- **Canteen identity uses real data.** The profile pane reads the canteen through the same
  `canteenKeys.info` query as the canteen screens, so the name and location are shared cache, not
  a second source of truth.
- **Motion stays quiet.** Index selection fades (`SelectionFill`), the pane crossfades
  (`FadeSwap`), sections enter with `FadeRise`, rows highlight instead of scaling, and every
  animation collapses with reduced motion. No loops or new dependencies.
- **The footer is real.** It reads the app version from `expo-constants` and the campus short name
  from `src/config/campus.ts`.

## Jelly radio chips (2026-11-15)

- **One chip-style radio group everywhere.** `JellyRadio` (src/components/ui) carries the React
  Bits JellyRadio motion: the chosen chip swells wide before tall, its neighbours are shoved aside
  and shrink a little, and the surface/label crossfade. All chip radios use it — Beranda's Jenis
  makanan, canteen category pickers, offer availability, discount and deadline chips, order
  history filters and admin canteen filters — as does the ID/EN language choice.
- **Rebuilt for React Native, not copied.** The published component depends on `motion/react` and
  CSS/DOM, so the physics were reimplemented with Reanimated springs and theme tokens. The Jelly
  motion values live in `src/theme/motion.ts`; colors stay in `src/theme`. Reduced motion jumps
  straight to the final layout.
- **The gaps never change.** The shove is solved from the measured widths instead of a fixed guess,
  so after the chosen chip grows and its row-mates shrink, each gap still measures exactly the
  group's rest gap. Chips on another wrap row keep their rest size, so their gaps cannot grow from
  a shrink they never needed to make, and the `trailing` action follows the last chip so it can
  neither drift nor be overlapped. An earlier uniform "nudge" opened uneven holes next to the
  chosen chip; that is gone.
- **Wrap-aware.** A wrapped group only shoves chips on the chosen chip's own flex row, computed
  from measured chip widths, so a second row never slides sideways. A small vertical pad keeps the
  swollen chip from being clipped inside horizontal scroll views.
- **Scrollers give it room to grow.** A chip row inside a horizontal ScrollView is full-bleed
  (`marginHorizontal: -gutter`) with `paddingHorizontal: gutter` on its content, so the first and
  last chip swell *into* the padding. Without that, a selected edge chip is clipped flat by the
  scroll frame — the row inside "Daftar menu" did exactly that before this change.
- **Not every radio is a chip.** Segmented tabs (Aktif/Riwayat, menu/offers), the three theme
  preview tiles and the offer menu-card picker keep their own controls; swallowing a whole card or
  a tab pill into the jelly motion would fight their layout and meaning.

## Canteen Beranda: Papan Siaga (2026-11-17)

- **Direction A is the target.** Papan Siaga puts one live board at the top because the staff's
  first question at the counter is "what still has to leave the tray?". The workbench (B) and
  queue-first (C) boards stay in `design/canteen-home-redesign/` as references; the app builds A.
- **Orders and portions never share a number.** The headline counts waiting **orders**; the three
  figures under the rail name their unit in the label and the value ("9 porsi", "14 pesanan").
  The previous screen labelled a portion total as "Pesanan masuk hari ini", which read as orders.
- **"Today" is the Asia/Jakarta calendar day, always.** Orders created today, pickups whose
  `picked_up_at` is today, deadlines that fall today and cancellations of orders created today.
  The client derives it in `homeData.ts` (no new RPC), so the queue and summary agree with the
  `get_canteen_today_summary` totals without a second backend surface.
- **Done is a state reached today, not the last 100 orders.** Picked up, expired, or cancelled
  today lands in "Selesai"; an old order stays out even if it is still in the query window.
  Waiting is every order still reserved (effective status), sorted by nearest deadline.
- **The rail compares handled with waiting, not all time.** Handled = orders finished today;
  waiting = orders open now. The two-tone bar uses success and primaryBright with whole-percent
  widths (minimum 1% for a non-empty side), and the legend plus the progressbar label carry the
  same counts for screen readers. It is not a lifetime progress figure.
- **Urgency is explicit.** Inside 30 minutes the nearest-pickup line, the row line, the icon and
  the 3px left edge turn urgency; the text still says the remaining time, so colour is never the
  only signal. The threshold lives in `homeData.ts` (`URGENT_MINUTES`).
- **Active offers reuse the existing filter.** `canteen_list_listings('active')` already returns
  the live rows with stock, price and deadline; the panel shows four and links to Penawaran. The
  realtime hook already invalidates `['canteen']`, so new stock lands without a new subscription.
- **The rail appears at 1180px, not at the 1024px sidebar.** Below 1180 the offers and summary
  stack under the queue so the phone never hides the queue below a long rail. Quick actions keep
  the shared QuickAction but wrap 2x2 on phones so "Buat penawaran" and "Prediksi besok" never
  truncate; from tablet they sit in one row.
- **The live dot is static.** One solid dot next to "Aktif" and "Papan siaga" — no pulse or halo,
  so nothing moves beside the reading text. The labels themselves carry the meaning.

## Canteen Penawaran + Buat penawaran: Etalase (2026-11-19)

- **Direction A Etalase, guided 4-step composer, publish → Penawaran tab.** The owner picked A
  from the written directions; no preview boards were built. The student side, the canteen
  Beranda, Catatan produksi and every backend rule stay as they are.
- **The header stats are live, not lifetime.** Available offers count rows with leftover portions;
  portions left sums `quantity_available`; reserved sums `reserved_portions`; the nearest pickup
  uses the earliest future `pickup_deadline`. `canteen_list_listings('active')` already excludes
  past deadlines, so the strip cannot advertise a finished offer. History replaces the strip with
  one count line instead of showing zeros.
- **Stock reads as one sentence plus one rail.** `Sisa n dari total` is the readable figure; the
  rail's picked / reserved / available segments are the glanceable shape. The accessibility label
  repeats all three counts, and colour is never the only signal.
- **Sold-out dims the photo only, on the canteen side.** Staff still need the title, counts,
  deadline and actions of a sold-out offer; only the food photo loses emphasis. The student card
  keeps its own stronger sold-out treatment.
- **The composer reuses the exact data path.** Same fields, defaults, `listingFormSchema`,
  `create_listing` RPC, double-submit guard and network-error handling. Only the staging changed:
  four steps validate locally on `Lanjut`, and the final publish runs the same schema. After
  success it invalidates the canteen and listing queries and replaces the route with
  `/canteen/offers` so the new offer is the first thing staff see.
- **The preview is the real student card.** Phones open it in a BottomSheet from the live mini
  summary; desktop keeps it in a right column with a small totals card. No second preview
  component can drift from the student side.
- **Deadline cards show computed times.** `30 menit · s/d 14.30 WIB` answers "what time is that?"
  without arithmetic, and the cooked → pickup → eat-by rail makes the two limits visible. The
  database still rejects a deadline after `consume_by`; the screen only surfaces it earlier.
- **The timeline is one rail, not three dots with lines between.** Each stop owns the segment to
  its right, so the line starts at its dot and runs into the next dot with a 1px overlap and no
  subpixel seam. The duration between two real times prints on the rail (`34 mnt`, `3 j 26 m`),
  which turns the rail into the pickup window and the shelf life at a glance. Each stop reads time
  first, label second, so the three times stay on one baseline and "Batas ambil" can wrap instead
  of truncating. A missed deadline is a danger line; a missing time is an em dash, never a
  negative duration.
- **The discount is a 10–90% ladder, not three cards and not a slider.** A slider makes a percent
  hard to hit and hides the real rupiah price; the old 30 / 40 / 50 cards could not reach a deep
  discount. One wrapping row of percent chips gives every step in a single tap, the live price
  panel shows the rupiah result, and the exact price field stays underneath for anything between
  the steps. A chip whose computed price would be zero is disabled. The prediction card still
  shows its real price and `Pakai saran` for any stored percent, which also selects its chip when
  that percent is on the ladder.
- **Typed prices keep dot grouping** and cannot reach the normal price.
- **New tokens are only structural.** `offerStockHeight`, `offerStockGap`, `stepRailHeight`,
  `stepRailGap`, `menuTileMin`, `deadlineOptionMin`, `timelineDot` and `timelineLine`; all
  colours, type and motion come from the existing theme.

## Penawaran dari sisa: batch editor (2026-11-19)

- **Batch first, per item second.** The screen's job is publishing many leftovers at once, so a
  soft "Atur semua sekaligus" card sits above the rows: the same 10–90% ladder and the three quick
  deadlines, applied only when the canteen presses "Terapkan". Values are never applied on tap,
  because a mis-tap would rewrite every row.
- **A deadline that does not fit is skipped, not forced.** Each item has its own shelf life, so
  applying `1 jam` can pass an item's Habiskan sebelum. The batch card leaves that item's own
  deadline untouched and says how many were skipped; when only a deadline was requested, that
  item is not counted as applied. Silently writing an invalid deadline would just fail at publish.
- **The same discount ladder as the single composer.** Rows keep the exact price field for
  anything between steps; the batch card is the fast path, the row ladder is the correction path.
- **Rows stay editable, and can be folded.** Every included item shows a summary bar
  (`n porsi · Rp ... · ambil s.d. HH:mm`) with its own fold toggle, so a long batch stays
  navigable without hiding the numbers. Folding only changes disclosure, never data.
- **The include Switch is the only way out of the batch.** An excluded card says "Tidak ikut
  ditayangkan" and keeps its values, so re-ticking restores the work. "Pilih semua" never
  bypasses the 20-offer cap: the dock warns as soon as the selection passes it, before publish.
- **Deadline chips follow the same rule as the composer.** Quick options whose computed time
  passes Habiskan sebelum are disabled with a screen-reader reason; the custom time stays
  available and is validated at publish.

## Catat produksi: full-width layout (2026-11-20)

- **The log page follows the shared content caps instead of a private 840px column.** On wide
  screens the centred 840 column left most of the workspace empty beside the 1440 cap every other
  canteen screen uses. `Screen` now applies its default tablet (1120) and desktop (1440) caps, so
  the header, summary card and save dock line up with Menu and Penawaran.
- **Menu rows use the available width.** `ResponsiveGrid` keeps one column on phones, two from
  768px and gains a third on desktop (`maxColumns={3}`), matching the 2–3 column grids used by the
  other canteen screens. The `dailyLogWidth` token is removed because nothing else used it.

## Kode: Meja Kasir (2026-11-20)

- **The history rail appears once the column — not the viewport — is 900 wide.** At 1024 the 240px
  sidebar leaves about 784px, and a 380px rail there would squeeze the eight code boxes under 30px.
  From ~1140 the main column keeps ~488, enough for the 44px boxes, the CTA and the result card.
  Measuring the usable area also gives tablets their split: an iPad in landscape (~1180 with no
  sidebar) has 1180 and gets the rail, an iPad in portrait keeps one full-width column.
- **The first pass capped the page at 1040, which looked like a phone in the middle of a monitor.**
  On a 1800px screen the content column is 1440, so a 1040 cap left ~250px of dead space on each
  side and a header wider than the body. `Screen` now keeps its default tablet (1120) and desktop
  (1440) caps and the card measures itself instead: the code entry and the found order go side by
  side from 700 of card width (`confirmRowCardMin`), otherwise they stack full width. So the page
  fills a tablet, a 1440 laptop and a 1800 monitor, and the cards never stretch a single field
  across the whole width.
- **The header strip is one row from tablet up.** Three figures stretched across a 1400px gradient
  band read as three unrelated zeros; putting the nearest pickup on the right of the same row makes
  the header a single live line (the same composition as the Penawaran header).
- **Today's figures moved into the header.** Three zeros in a separate card read as fact while the
  query was still running. The counters now live in the gradient header strip (the same language as
  the Penawaran header): count-up once, pop on change, skeleton while the query is pending and one
  honest line when it fails; the nearest waiting deadline is the strip's second line.
- **Green is reserved for the handover.** The preview of a found order is a primary-tone "Siap
  diserahkan" chip on a primary-soft tile; only `confirm_pickup` turns the screen green
  (`CheckSuccess`, success title). A found order is not a completed pickup.
- **The result stays below the entry card instead of replacing it.** The cashier often reads the
  code and the food together; keeping the typed code on screen avoids retyping after a wrong item.
  The delivered state replaces both because the next customer starts from an empty field.
- **"Hapus" moved into the label row.** `CodeInput` gained an optional `labelAction`; the ghost
  button no longer owns a row of its own. The boxes show filled / focused / error states, the 4+4
  groups are split by a quiet seam, and each character pops in 120ms. The indeterminate checking
  rail sits directly under the boxes so the wait reads as part of the field, not as a button state.
- **History rows became two lines and the range control is capped at 320.** One line needed ~420px
  (time column + code + amount + chip), which is why the card could never live in a rail. Two lines
  fit 380 and read better full-width; the two-option SegmentedControl stops stretching on tablets.
  Rows are static: nothing opens from them, so there is no hover or press affordance.
- **No waiting-queue panel.** Direction C was rejected for this run: canteen staff cannot read
  pickup codes (RLS), so a queue panel here would repeat the Beranda live board without adding an
  action. The rail keeps the history, which is the one thing Beranda does not show.
- **New tokens:** `confirmRailMinArea` (900 of column width), `confirmRailWidth` (380),
  `confirmCodeWidth` (388), `confirmActionWidth` (240), `confirmRowCardMin` (700),
  `confirmSuccessWidth` (420), `confirmTodayCellMin` (110), `confirmRangeWidth` (320),
  `codeBoxWide` (44×60) and `codeCharPopScale`, `codeCheckingSweepMs`, `codeCheckingBand` in
  motion. No raw sizes, colours or durations in the screens.


## 2026-11-20 (ml-v1 pooled LightGBM predictor)

- **Why a pooled LightGBM model across all menu items.** A per-item model would have far too few training rows (the demo seed keeps 28 days per item). Pooling all items into one model gives enough samples for a regularised tree and naturally captures cross-item patterns (day-of-week effects, produced/sold ratios). The features include the item's own same-weekday history so the model still differentiates between items.
- **The committed model is trained on a larger deterministic simulated set, not the 28-day demo seed.** With 28 days of history the validity rule (≥ 4 prior same-weekday rows and ≥ 7 prior rows) produces only 8 feature rows in total, so a model trained on the demo database collapses to a constant and predicts 0 leftovers for the seeded canteens. `ml/generate_data.py` therefore writes 48 items × 150 days of deterministic simulated logs (fixed seed, `is_simulated = true`, same Friday bump and produced/sold ranges as the seed) to `ml/data/daily_logs.csv`. The result is an honest model: 5,856 feature rows, 4,684 train / 1,172 chronological validation, validation MAE 0.9303 portions against a 0.9640 baseline. Training on a local-database export is still documented; it is useful as a smoke test but stays weak while the seed is 28 days.
- **Fixtures are sampled, not exhaustive.** `ml/export_model.py` writes 60 valid + 10 null-fixture cases selected deterministically across items and dates (the full set would be 5,856 cases). The parity test compares TypeScript to Python on those snapshots only; it is a correctness check for the evaluator, not a model-quality benchmark.
- **Why the model is bundled as a TypeScript const and not fetched at runtime.** The predict-surplus Edge Function has no outbound network budget for model downloads, no filesystem, and no native binaries (Deno Deploy). The only viable approach is to compile the LightGBM dump into compact typed JSON and inline it as a TypeScript `const` in `supabase/functions/_shared/ml-v1.model.ts`. The model is small (< 500 KB) because tree depth is capped at 3 and num_leaves at 7.
- **backtest_mae for ml-v1 is a global validation MAE, not per-item.** The validation set is a chronological 20% slice of the pooled training data. All items share the same booster so a single MAE is the correct description. It is stored verbatim in `predictions.backtest_mae` for every ml-v1 row. The UI caption ("Rata-rata meleset sekitar X porsi") reads naturally for this.
- **All ml-v1 training data is simulated.** The committed model is trained on `ml/data/daily_logs.csv`, which `ml/generate_data.py` produces with every row flagged `is_simulated = true`; `ml/train.py` refuses to train if any row is not. The demo database's own logs are simulated as well. This is documented in the model metadata (`simulated: true`), in `ml/README.md`, in SPEC §7 A2, and in the existing UI badge. The model's predictive quality is not a product claim; the architecture and pipeline are what matter, and the validation MAE is reported next to the baseline.
- **Fallback rule.** `buildFeatures` returns `null` for a menu item if the 84-day window contains fewer than 4 same-weekday records or fewer than 7 total records. When features are null, or when any exception is thrown during model evaluation, the item falls through to `stat-v2` unchanged. The Edge Function never fails because of the ml path.
- **Python 3 is offline-only.** Python and the `ml/` directory are never deployed and never imported by any app or Edge Function code. The `ml/.venv/`, `ml/data/`, and `ml/out/` directories are gitignored. The only artefact that leaves `ml/` is `supabase/functions/_shared/ml-v1.model.ts`, generated by `ml/export_model.py`.

## 2026-11-20 (ml-v1 quantile range and whole-number portion display)

- **A predicted range instead of a fake confidence percentage.** ml-v1 now trains two extra LightGBM boosters with the `quantile` objective at `alpha = 0.1` and `alpha = 0.9`, on the same features, the same chronological 80/20 split and the same fixed seed as the point model. `low`/`high` are post-processed (`low = max(0, min(low, point))`, `high = max(high, point)`) so the interval always contains the point forecast. A percentage would imply a calibrated probability the simulated data cannot support; an interval is what the model actually estimates and its empirical coverage is measured and reported.
- **`model_version` and `method` stay unchanged (`ml-v1`, `lightgbm`).** The range is an extra output of the same model version, not a new model generation. Old predictions keep reading as before, and rows written before the columns existed simply have `predicted_low`/`predicted_high` null.
- **Portion numbers are rounded only for display.** `formatPortions` in `src/lib/format.ts` returns `Math.round(value)` without locale options (Hermes-safe). The database keeps `numeric(10,2)`, the Edge Function keeps the exact values, and the parity fixtures compare raw floating point. Rounding is a presentation decision: nobody produces 7.47 portions. The range line is suppressed when both rounded ends are equal, and the average error shows "less than 1 portion" when it rounds to zero.
- **The range is described as an estimate from simulated data, never as a guarantee.** The UI copy says the range comes from simulated data and offers no accuracy or confidence percentage.
- **Coverage was measured on simulated data only.** The 10th–90th boosters reached 76.0% empirical coverage of the actual leftovers on the chronologically held-out validation slice (average width 3.15 portions), against a nominal 80%. That is the only measurement that exists: every training and validation row is simulated, so it says nothing about real canteens. It is reported honestly (train.py prints it, `ml-v1.model.ts` records it) and is not exposed as a promise in the UI.
- **`backtest_mae` stays a global validation MAE.** It is still the single point-forecast MAE over the pooled 20% validation slice, unchanged by the quantile work, and is written verbatim on every ml-v1 row. The range does not get its own per-row error column; coverage and average width live in the model metadata only.

## Prediksi besok: Rencana Masak (2026-11-22)

- **No three-direction boards.** The owner asked to skip them and build direction A directly; the
  choice and the motion level are recorded in `design/predictions-redesign/direction-approved.md`
  instead of board screenshots.
- **The plan card answers the day first, the cards answer the menu.** The old screen listed one
  row-card per item with three equal metrics, so staff had to read every row to learn tomorrow's
  total and nothing said what to do. The screen now opens with one floating plan card (total
  leftover, usual range, production, how many items are forecast), then one card per menu that
  carries a single decision: the leftover is the hero, the range and history explain it, and the
  discount is shown as a real price.
- **Leftover and production are not subtracted from each other.** They are two separate model
  outputs, and printing "cook X so that Y is left" would be invented arithmetic. The card shows them
  side by side with their own labels instead.
- **The discount is a price, not a percentage chip.** `priceForDiscount(normalPrice, percent)` is
  reused so the card shows the exact selling price over the struck normal price; the button opens
  Buat penawaran with `discountPercent`, the same parameter the composer already accepts.
- **The method moved into an on-demand sheet.** The old paragraph was always visible under every
  card, which is why the numbers were hard to read. "Kenapa angka ini?" now opens a sheet with the
  plain method sentence, the sample count, the measured average miss, the range caveat and the
  logged rows; "Cara membaca" opens the general version from the plan card.
- **`fetchRecentLogs` replaces `fetchRecentLeftovers`.** The why-sheet prints the real rows (date,
  made, sold, left), which the old query did not select. The columns already exist, so no schema or
  backend change was needed; the query still caps at four days per item.
- **The plan totals sum the rounded per-item values.** Adding exact values and rounding the sum can
  disagree with the numbers printed on the cards by one portion. Summing the displayed values keeps
  the screen internally consistent; it is display rounding only, and the API values stay exact. The
  range is shown only when every predicted item has one.
- **New tokens:** `predictionCardMin` (360), `predictionChartHeight` (72), `predictionBandHeight`
  (6), `predictionBandDot` (10), `predictionBandLabelWidth` (32) and `predictionBandRailHeight`
  (18). Motion reuses `motion.slow` and `motion.staggerMs`: the range band sweeps in once, the bars
  grow in order, the plan number counts up, the cards FadeRise. Everything is at rest with reduced
  motion.

## Menu: Rak Menu (2026-11-24)

- **Direction A "Rak Menu", built directly.** The owner chose the photo-first shelf and waived the
  three-draft gate, so the choice and the scope are recorded in
  `design/menu-redesign/direction-approved.md` instead of draft boards. Scope is the canteen menu
  list and the Tambah/Ubah menu form; no route, schema, RPC, storage rule or dependency changed.
- **Shelves instead of one flat list.** Items are grouped by the category the canteen already sets.
  The five defaults keep a stable order (Nasi, Mie, Sayur, Minuman, Camilan), custom categories
  follow alphabetically, and uncategorised legacy rows sit last. This answers "what do I have for
  rice/noodles/drinks" before the user reads a single card, and it gives the category chips a
  visible result instead of only hiding rows.
- **Aktif is explained, not renamed.** The term stays because it is the stored status and it already
  appears in the database and the daily log. The `?` sheet and the form status card now spell out
  what each state means: active = student menu, production log, offer choices; inactive = hidden
  from all three, history kept. The card's switch remains the only write on the list.
- **Delete moved off the card.** A trash button next to the switch made an accidental tap expensive,
  and it competed with the explicit state control. The `⋯` sheet holds Ubah and Hapus; the
  confirmation dialog, its copy and the `MENU_HAS_ACTIVE_LISTING` rule are unchanged. The sheet
  names the open offer when the item is currently offered, so the block is not a surprise.
- **The "Sedang ditawarkan" chip reuses `canteen_list_listings('active')`.** It uses the same query
  key as Penawaran (`canteenKeys.listings('active')`), so both screens read one cached truth. That
  filter is exactly the condition `delete_menu_item` checks (an open listing with a future
  deadline), which keeps the chip and the delete block consistent. The chip is informational; it
  never exposes stock.
- **The toggle is optimistic, but the sort is not faked.** `onMutate` flips `is_active` in the menu
  cache, `onError` restores the previous array and shows the mapped RPC error, and `onSettled`
  invalidates both the menu and the active listings. The active-first shelf order is recomputed
  from data, so an item moves immediately and then stays wherever the server agrees it belongs.
- **The form preview is built from form state only.** `MenuPreviewCard` takes the typed name, price,
  description, category label, shelf life and photo (a prepared local image or the saved path) and
  mirrors the active state. Empty fields show "Nama menu belum diisi", "Harga belum diisi", etc.
  rather than sample content; only i18n chrome is used. The caption says the discount price is set
  later in Buat penawaran, so the normal price is never mistaken for the selling price.
- **Kategori is marked Wajib.** `parseMenuForm` already required a `category_id`; the label was the
  only place that hid it. `CategoryPicker` now takes a `required` prop and prints the same "Wajib"
  accessory as the text fields, with no validation change.
- **Unsaved-change guard is in-app only.** Close and Cancel open a "Buang perubahan?" dialog when the
  form differs from its initial values (including a removed/replaced photo). Browser/gesture back is
  not intercepted: Expo Router's navigation guard would need a new dependency or a root-level hook,
  and the requirement was the in-app close. The top bar and the sticky dock both show
  "Belum disimpan".
- **Validation scrolls to the first error.** Each field wrapper measures its offset (and the fields
  column measures its own offset for the stacked phone layout), and a failed save scrolls the
  `Screen` to the topmost invalid field with `motion` respected (`animated: false` under reduced
  motion). The mutation still validates, so a programmatic submit cannot bypass the schema.
- **New layout tokens only.** `menuCardMin` (300), `menuRowThumb` (96), `menuStatusRailHeight` (6)
  and `menuStatusRailGap` (2) live in `src/theme/tokens.ts`. Motion reuses `FadeRise`, `FadeSwap`,
  `PopOnChange` and the existing tokens; no new duration, spring or dependency was added.
- **No numbering or stock on menu cards.** A menu item has no stock (stock belongs to a listing);
  the card shows the normal price, the shelf life and whether an offer currently uses it. The UI
  makes no safety, freshness or hygiene claim.

## Admin dashboard: Briefing (2026-11-24)

- **Direction "01 Briefing", chosen from three rendered drafts.** The owner picked it after reviewing
  `design/admin-redesign/design-demos/dir-1.html` (plus the two alternates and six thumbnails); the
  record is `design/admin-redesign/direction-approved.md`. Scope is `AdminDashboardScreen` and three
  new presentational components under `src/features/admin/dashboard/`; no query, RPC, table or route
  changed.
- **The page states the period in words before it shows numbers.** "Minggu ini 96 porsi terselamatkan
  dari 3 kantin — Rp 1.248.000 tidak terbuang." is assembled from the same `admin_campus_impact` rows
  as the metrics, so it cannot disagree with them. The update time comes from
  `query.dataUpdatedAt`, not from a clock, so it says when the data arrived.
- **Every metric carries its definition permanently.** The complaints were about meaning, so the
  captions live on the surface instead of behind a "?" that would be a dead control. Portions counts
  picked-up orders only; rupiah is normal minus discounted price; active canteens names the inactive
  count (or says every canteen is active).
- **A ruled document, not nested cards.** The dashboard uses hairlines between rows and a rule above
  the metric band, which is what makes it read as a briefing rather than a card grid. `Card` is still
  used everywhere else in admin; this page intentionally does not wrap its sections in one.
- **A zero period is shown honestly.** When the period total is 0, the sentence says so and the
  leaderboard draws no bar (the old 2% minimum made every row look non-zero) while the rows stay
  clickable to open a canteen.
- **The action queue is ordered by what blocks a canteen.** Never signed in (the account cannot offer
  at all) comes first, then no activity for 7 days, then inactive (a deliberate state, kept last).
  Each item links to the canteen, where reactivation and password reset already live; the dashboard
  does not grow its own admin actions.
- **Inactive canteens are still ranked.** Their portions are real history, so the row keeps its place
  and its numbers, dimmed with a "Nonaktif" tag rather than hidden. Sorting inside the queue moves
  them last.
- **Two columns only from 1200px.** At 1024 the sidebar leaves about 744px, which would squeeze the
  queue to ~250px; `layout.adminBoardBreakpoint` (new token) stacks the board until each pane has
  room. The metric band stacks at the same point.
- **Motion is one pass, never a loop.** CountUp on the three totals, each bar growing from zero with
  `withTiming`/`easeOut` (transform `scaleX` with a left origin), sections fading up 8px with the
  shared stagger, and `FadeSwap` on a period change. The leaderboard remounts on a period change so
  its bars replay; reduced motion sets the final state.

## Admin canteens: Buku Kantin (2026-11-25)

- **Direction "01 Buku Kantin", extending the approved dashboard Briefing.** The owner chose it
  from three directions; the record is `design/canteens-redesign/direction-approved.md`. Scope is
  `AdminCanteenListScreen`, `AdminCanteenDetailScreen`, `CanteenFormPanel` and five presentational
  components under `src/features/admin/canteens/` (metric band, growing bar, weekly bars, top menus,
  history timeline, form section, preview). No query, RPC, table, Edge Function, route or dependency
  changed.
- **The list stays a register, not a card board.** The seed holds 52 canteens; cards would turn the
  page into a scroll and hide the comparison. Hairline rows with a column head from 1024px keep every
  canteen scannable, and stacked rows below 1024px keep the same facts instead of dropping columns.
- **Rows only scan and open.** Deactivate, reactivate, reset password and edit stay on the detail
  page, so a mis-tap on a dense list cannot run a destructive action. This differs from the dashboard
  leaderboard only because that page has one actionless row type.
- **One sentence before the numbers, and definitions on the surface.** The briefing sentence is
  assembled from the same rows as the metric band, so it cannot disagree; the update time comes from
  `dataUpdatedAt`. Every figure carries its definition permanently (the same correction that the
  dashboard needed), because "meaning" was one of the complaints.
- **No deactivated-at date and no activity claim on the list.** `CanteenRow` has no such fields;
  `created_at` and `last_sign_in_at` are the only honest dates. The list never says a canteen has
  been quiet, because only the dashboard RPC returns `last_activity_at`.
- **`pending_orders` is now shown.** It was returned by `admin_get_canteen` but unused; "Menunggu
  diambil" is the number staff actually act on, so it joins the band with the definition "Sudah
  dipesan dan belum diambil.".
- **Top menus are all-time, the bars are 7 days.** `top_items` covers every picked-up portion since
  the canteen joined, while `weekly_portions` is exactly the last 7 days. Both say so on the page;
  the chart labels today as the last column instead of guessing a weekday.
- **The notice is ordered by what blocks the canteen.** Inactive (nothing works), then no account,
  then never signed in (the login cannot be handed out), then no open offers. Only the first applies;
  the healthy state has no notice at all, so the page does not nag.
- **The add panel previews only what exists.** The preview card shows placeholders for empty fields
  and never a stock photo. The login-ID suggestion is a chip the admin must press, because silently
  rewriting an ID that becomes permanent would be worse than typing it.
- **`SidePanel` gained an optional `scrollRef`.** The failed-submit scroll-to-top already existed but
  could not reach the panel's internal ScrollView; the prop is typed with `ScrollViewInstance` (no
  ref cast), used by this form only, and changes no visual behaviour.
- **One new size token: `layout.adminShareBarHeight` (6).** The top-menu share bars needed a thinner
  track than the weekly bars; the value lives in the theme rather than as a magic number. The weekly
  bars reuse `adminChartHeight` and `adminBarMin` from the dashboard.
- **Motion is a single pass.** CountUp on every figure, `scaleX`/`scaleY` bars growing once from their
  origin, 8px FadeRise on sections and rows, FadeSwap between tabs and a 4px chevron slide on hover.
  Nothing loops; reduced motion sets the final state.

## Admin sales: Rapor Kampus (2026-11-25)

- **Direction "A Rapor Kampus", extending the approved dashboard Briefing.** The owner chose it
  from three prose directions and skipped the HTML draft gate; the record is
  `design/admin-sales-redesign/direction-approved.md`. Scope is `AdminSalesScreen` and five
  presentational pieces under `src/features/admin/sales/`; `TopMenusCard` was removed. No query,
  RPC, table, Edge Function, route or dependency changed.
- **The total is recorded sales, never profit.** The page sums two streams with different price
  bases: picked-up rescue orders at their price snapshot, and production-log sales at the menu's
  current normal price. The band labels the sum "Total tercatat" with "bukan laba" on the surface,
  and each stream carries its own definition. The screen never calls the sum revenue, profit or
  savings.
- **The composition rail has its own two fills.** Rescue uses `salesRescue` (the brand blue) and
  regular uses `salesRegular`, a warm sand (`#B07A2E` light, `#E0B070` dark) that stays clearly apart
  from the blue at 8px and is not the urgency amber. Both are indicator-only tokens in `src/theme`, so
  the rail, the dots and the legend cannot drift apart; the old neutral grey read as a disabled or
  empty track.
- **No trend chart.** `admin_canteen_sales` returns totals, a per-canteen breakdown and rankings,
  but no daily series. A line, area or sparkline would be invented; the two-source composition rail
  and the ranked ledger use what the RPC actually returns.
- **A canteen without logs says so.** `has_logs = false` means there is no production-log row in
  the period, so the UI shows "Belum ada catatan produksi" and the row's total is labelled as
  leftovers only. A zero row keeps no rank and draws no bar; the old 2% minimum fill made every
  zero look non-zero and was removed.
- **Search and status filters are client-side.** The RPC always returns every canteen (only the top
  menus follow `p_canteen_id`), and the seed already holds 52. Filtering the returned rows keeps the
  page fast, avoids a new query, and lets the filter counts be exact.
- **Master-detail starts at 1200px.** The wide ledger plus a 380px menu rail fits only once the
  sidebar leaves enough room; below that, tapping a row opens the existing admin `SidePanel` so the
  selected canteen's menus are never below the fold. Wide ledger rows resume at 1440px, because at
  1200 the four columns would otherwise squeeze. Both widths are new theme tokens
  (`salesRailWidth`, `salesRailRowBreakpoint`).
- **The selected canteen is the same query key as before.** Selecting a canteen runs
  `fetchSales(canteenId, period)` only for its top menus; the canteens array still covers every
  canteen. The rail and panel therefore show the summary from the already-loaded row and load only
  the menus.
- **The menu cap and share scope are stated.** The RPC returns at most ten menus; the panel says
  "Maksimal 10 menu teratas" and the share line names its scope ("dari porsi kampus" vs "dari porsi
  kantin ini"), which the old card left ambiguous.
- **Motion is one pass, first six rows only.** CountUp on the three figures, `scaleX` rails growing
  once from the left, FadeRise 8px staggered, FadeSwap on a period/scope change, a 4px chevron slide
  on hover and a spring check on selection. Rails past the sixth row appear at their final width so
  a long ledger never mounts dozens of animations. Reduced motion shows the final state.

## 2026-11-26 (Menu photo draft returns on Gemini Flash)

- **The "no LLM anywhere" rule is narrowed, not dropped.** Prediction stays statistical and offline
  (stat-v2 + ml-v1, no external API). The only LLM use is an explicit **"Isi dari foto"** button on
  the Tambah/Ubah menu form. Reason: an AI draft already existed in Phase 5 (`generate-listing-draft`
  on OpenRouter) and was removed in follow-up 2 with the menu redesign; the owner asked for it back,
  now on Gemini and on the menu form, and approved amending SPEC §1/§9, CLAUDE.md and DESIGN.md
  screen 10. Alternatives rejected: keeping the ban (contradicts the owner's request) and reviving
  OpenRouter (one more provider, no free-tier clarity).
- **The draft fills name, description and category only.** Price is business data; shelf life and
  active state are decisions the canteen must make, and shelf life is a food-safety parameter that
  the app never judges. The draft never saves or publishes: only the existing Simpan writes. The
  category is matched client-side against the canteen's own categories (stored name, slug and the
  current language's label, e.g. "Rice" for nasi); no match leaves the field unselected with a hint
  ("Kategorinya belum cocok, pilih sendiri"), and a category is never created.
- **`gemini-3.8-flash`, free tier, overridable with `GEMINI_MODEL`.** It is a stable Flash model with
  vision and a free tier, and it is not on the 1 Dec 2026 deprecation path of `gemini-2.5-flash`
  (which auto-routes to `gemini-3.5-flash-lite`). The free tier may use submitted content to improve
  Google products; the demo has no billing, and the prompt sends only the image and the UI language
  (never the canteen name, category list or user data). `store: false` opts out of server-side state.
  If a paid tier is ever required, only the secret changes.
- **Interactions API, not `generateContent`.** `POST /v1beta/interactions` with `x-goog-api-key` and
  `Api-Revision: 2026-05-20`, image inline as base64 (`input: [{type:'image'}, {type:'text'}]`),
  structured output through `response_format` (JSON schema), and text read from the last
  `model_output` step (`steps[].content[].text`); the SDK-only `output_text` field is not part of the
  raw REST response. `thinking_level: 'low'` keeps latency and thought tokens down; `temperature` is
  omitted because Gemini 3.6+ ignores it and warns.
- **Same safety envelope as the removed implementation.** Strict Zod output (`name` ≤ 80,
  `description` ≤ 200, `category` ≤ 24), control/bidi/zero-width characters stripped, unknown keys
  rejected, and the whole draft rejected when it contains a link, `@`, a 7+ digit run, or a
  food-safety word (aman/segar/sehat/higienis/layak/halal/bergizi/basi/kedaluwarsa/safe/fresh/…).
  The photo must be in the caller's own folder, ≤ 2 MiB, and its MIME is sniffed from the bytes.
  25 s timeout, one retry only on network/timeout/408/5xx (never on 429).
- **Daily quota is restored as `ai_usage` + `consume_ai_quota`.** Ten drafts per staff account per
  Asia/Jakarta day, counted atomically under a per-user advisory lock, callable only by the service
  role from the Edge Function. It was dropped in `20261104000100_followup2.sql`; the new migration
  re-creates it with kind `'menu_draft'`. Reason: an explicit button plus a quota prevents surprise
  cost and accidental repeated calls.
- **The photo is uploaded once and reused.** "Isi dari foto" uploads the prepared photo (the same
  `uploadMenuPhoto` path) and remembers the path, so Simpan does not upload a second copy. Replacing
  the photo resets it. Leaving without saving can leave one orphan object, which is already accepted
  and documented for menu photos (storage never deletes a referenced object).
- **Failure is always graceful.** Without a key the function answers `AI_UNAVAILABLE` (503); every
  error shows a mapped message and "Tulis manual", and the form keeps working. The response is
  re-validated with Zod on the client because the function's output is untrusted.
