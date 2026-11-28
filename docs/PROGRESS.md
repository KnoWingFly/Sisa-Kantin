# Progress

Legend: [ ] not started, [~] in progress, [x] done and verified.

- [x] Phase 1: Foundation (scaffold, web build, auth, roles, schema, RLS, i18n, test harness)
- [x] Phase 2: Listings, reservations, pickup code, atomic stock, expiry
- [x] Phase 3: Canteen tools (menu, daily log, listings with image upload, confirm pickup, dashboard)
- [x] Phase 4: Surplus Predictor (baseline) and predictions screen
- [x] Phase 5: Photo-to-listing AI (removed in follow-up 2), impact dashboards, feature freeze
- [x] Phase 6: Hardening, E2E, UAT prep, optional model comparison
- [ ] Phase 7: Deploy readiness, demo, report, ethics reflection
- [x] Redesign (DESIGN.md + menu-owned photos): Step 0 and D1 to D4 done (see "Redesign" below)

**Next:** Phase 7 (waiting for the user to commit Phase 6 and say "continue"). Feature freeze is in effect.

## Admin sales: Rapor Kampus (2026-11-25)

- [x] Direction record: `design/admin-sales-redesign/direction-approved.md`. Owner chose **A — Rapor
  Kampus** and explicitly skipped the three HTML drafts ("Skip drafts, implement A"). Scope is
  `AdminSalesScreen` plus five presentational pieces under `src/features/admin/sales/`. No query,
  RPC, table, Edge Function, route or dependency changed; `TopMenusCard` was replaced by
  `TopMenusList`.
- [x] Briefing: one sentence for the period with the recorded total, selling canteens and rescue
  share, the honest zero sentence, the number of silent canteens and the query's update time.
- [x] Ruled three-figure band with definitions: Total tercatat ("bukan laba"), Dari sisa (picked-up
  orders at snapshot price, portions and orders) and Penjualan reguler (logs × current normal price,
  or "Belum ada catatan produksi di periode ini."). No fake zero.
- [x] "Dua sumber penjualan": a full-width two-tone composition rail (salesRescue blue, salesRegular
  warm sand) with percentage and permanent definition for each source. The rail, the metric dots and
  the legend share the two new fill tokens, so regular sales never read as a grey, empty track.
- [x] Searchable ranked ledger: search over the name, JellyRadio filters Semua / Ada penjualan /
  Tanpa penjualan with counts, rank only when the total is above zero, inactive and "Tanpa catatan"
  tags, share of the campus total or an honest no-sales line, an 8px two-tone rail with the portion
  split, Total tercatat with portions, and a Menu action. Selected rows use primarySoft + a check.
  Zero rows get no rank and no minimum bar (the old 2% fill is gone).
- [x] Master-detail: ledger and menu rail side by side from 1200px; below 1200px a row opens the
  admin SidePanel. The menu panel always states its scope, the ten-item cap and the Semua penjualan
  / Dari sisa switch; a canteen panel also shows its total and two-source split with both
  definitions, so it reads on a phone without the page behind it.
- [x] Responsive: stacked rows below 1024px; wide rows resume at 1440px in the rail layout so the
  four columns never squeeze. Two new layout tokens (`salesRailWidth` 380,
  `salesRailRowBreakpoint` 1440); no raw sizes or colours.
- [x] Motion: CountUp on the three figures, rails growing once from the left (first six rows only),
  FadeRise 8px on sections and list rows, FadeSwap on a period/scope change, hover tint with a
  sliding chevron and a selected check popping in; reduced motion shows the final state.
- [x] i18n: the whole `admin.sales` block rewritten in `id.admin.json` and `en.admin.json` with
  identical key sets and plurals; the four keys used by the Dasbor (`favoritesTitle`,
  `favoritesHint`, `topEmpty`, `topA11y`) kept.
- [x] Docs: DESIGN.md screen 10 added and the two older Penjualan follow-up lines corrected;
  DECISIONS entry added.
- [ ] Owner reviews the page manually in light/dark, Indonesian/English at 390 / 1024 / 1440. Per
  the redesign verification rules, no UI, component, e2e, screenshot or theme tests were written or
  run for this pass.

## Admin canteens: Buku Kantin (2026-11-25)

- [x] Direction record: `design/canteens-redesign/direction-approved.md`. Owner chose **01 Buku
  Kantin** from three directions: the dashboard's editorial register language applied to the list,
  detail and add panel. Scope only; no query, RPC, table, Edge Function, route or dependency changed.
- [x] `AdminCanteenListScreen`: briefing sentence with the real totals and the query's update time, a
  ruled four-metric band with permanent definitions, a search + status toolbar, and hairline register
  rows (identity with registered-since, status with its consequence, offers with ready portions,
  last sign-in with the Jakarta clock or "Belum pernah", "Buka" with a sliding chevron). Stacked
  rows below 1024px; skeleton, error, empty and no-match states.
- [x] `AdminCanteenDetailScreen`: back link and breadcrumb, identity block with health line, actions
  Ubah / Nonaktifkan (or Aktifkan kembali), ruled facts (login ID with Salin, registered since, last
  sign-in), one priority-ordered contextual notice, underlined tabs with FadeSwap, a ruled
  five-metric band (now including `pending_orders`), seven labelled weekly bars, the top three menus
  with share bars, the staff account card, and the audit log as a day-grouped timeline.
- [x] `CanteenFormPanel`: live preview, two numbered sections, login-ID suggestion from the name,
  password-strength rail, shared-account note, consequence list, one-time-password warning, sticky
  footer summary and scroll-to-first-field on a failed submit. Validation, RPCs and the credentials
  dialog are unchanged.
- [x] New presentational pieces under `src/features/admin/canteens/`: `MetricBand`, `GrowBar`,
  `WeeklyBars`, `TopMenus`, `HistoryTimeline`, `FormSection`, `CanteenPreview`.
- [x] `SidePanel` gained an optional `scrollRef` (`ScrollViewInstance`); one new layout token,
  `adminShareBarHeight` (6). No raw colours, fonts or magic numbers.
- [x] i18n: the whole `admin.list`, `admin.detail` and `admin.form` blocks rewritten in
  `id.admin.json` and `en.admin.json` (identical key sets, plurals included); keys used by
  `ResetPasswordDialog` kept; no unused keys left.
- [x] Docs: DESIGN.md screens 02, 03 and 05 rewritten; DECISIONS entry added; direction record
  created.
- [x] Verification (real output in the session): `npm run typecheck` PASS, `npm run lint` PASS except
  the two **pre-existing** stale test imports (`MenuFormSheet`, `ThemeToggle`), `npm run web:build`
  PASS, `npm run test:backend` PASS (3 function suites 51 tests, i18n parity 4 tests, 8 integration
  suites 40 tests), `npm run test:db` PASS (14 files, 540 pgTAP tests). The unit
  `no-raw-styles` test still flags the **pre-existing** font literals in `app/_layout.tsx` and
  `CredentialsDialog`; neither file was touched in this pass.
- [ ] Owner reviews the three screens manually. No UI, component, e2e, screenshot or theme tests were
  written or run for this pass.

## Admin dashboard: Briefing (2026-11-24)

- [x] Direction record: `design/admin-redesign/direction-approved.md`. Six candidates and spec in
  the same folder; owner chose the rendered draft **01 Briefing** ("implement 01 the briefing for
  its"). Drafts were reviewed as HTML (Chromium was not installed and the owner skipped the
  download); `design-demos/thumbs.html` keeps the six thumbnails.
- [x] `AdminDashboardScreen`: a plain period sentence built from the same rows as the metrics, the
  data update time, and an honest zero-period sentence; a ruled three-metric band with permanent
  definitions (picked-up orders only, normal minus discounted price, active/inactive canteens); the
  canteen leaderboard (rank, share of campus, growing bar, rupiah, inactive rows dimmed and tagged,
  whole row opens the canteen); the action queue sorted never-signed-in → no activity → inactive,
  each with its reason and "Buka kantin"; the top five 30-day menus as two ruled columns with
  "Buka Penjualan".
- [x] New presentational pieces: `dashboard/attention.ts` (reason + priority), `Leaderboard.tsx`,
  `AttentionQueue.tsx`, `FavoriteMenus.tsx`. No query, RPC, table, route or dependency added.
- [x] Motion: CountUp on the totals, bars growing once from zero (scaleX, left origin), 8px
  staggered entrance, FadeSwap on a period change, reduced-motion aware.
- [x] `layout.adminBoardBreakpoint` (1200) keeps the two-column board from being squeezed at 1024;
  everything stacks below it.
- [x] i18n: the whole `admin.dashboard` block rewritten in `id.admin.json` and `en.admin.json`
  (identical key sets, plurals included); no unused keys left.
- [x] Docs: DESIGN.md screen 01 rewritten, DECISIONS entry added, direction record created.
- [x] Verification (real output in the session): `npm run typecheck`, `npm run lint` (only the two
  pre-existing stale test imports), `npm run web:build`, `npm run test:backend`, `npm run test:db`
  and `npm run test:integration` all pass.
- [ ] Owner reviews the dashboard manually. No UI, component, e2e, screenshot or theme tests were
  written or run for this pass.

## Menu: Rak Menu (2026-11-24)

- [x] Direction record: `design/menu-redesign/direction-approved.md` (owner chose **A · Rak Menu**,
  form only, and waived the three-draft gate). Scope is the canteen menu list and the Tambah/Ubah
  menu form; no route, schema, RPC, storage rule, dependency or student screen changed.
- [x] `MenuScreen`: inset gradient header with the `?` help sheet, the canteen line, a two-tone
  active/inactive rail and its legend; search over name/description/category with a clear button;
  Semua/Aktif/Nonaktif segments and category chips, both with counts; category-grouped shelves
  (default order, then custom alphabetically, uncategorised last) with a category tile and count.
- [x] `MenuCard`: photo-first tiles from 300px (three columns at most) and 96px horizontal rows on
  phones; name, category, shelf-life chip, normal price, "Sedang ditawarkan" chip, explicit Aktif
  switch; inactive cards dashed with an explanation and a dimmed photo. No stock numbers.
- [x] Delete moved into the `⋯` sheet (Ubah / Hapus); the delete Dialog, its copy and the
  `MENU_HAS_ACTIVE_LISTING` block are unchanged. The active-offer chip reuses
  `canteenKeys.listings('active')`, the same query as Penawaran.
- [x] Optimistic Aktif toggle with cache rollback and a mapped danger notice, plus a short success
  notice; both menu and active listings are invalidated on settle.
- [x] Composed states: skeleton shelves, ErrorState, first-item empty state, filtered/search no-result
  with "Hapus pencarian" or "Tampilkan semua"; pull-to-refresh; FadeSwap on filter changes and
  FadeRise cards.
- [x] `MenuFormScreen`: live `MenuPreviewCard` from form state (honest empty-field labels), photo
  helper, Kategori marked Wajib (no validation change), "Masa tahan (jam)" with its clock example,
  status card explaining both states, dirty indicator in the top bar and sticky dock, sticky save,
  failed save scrolls to the first error, and an in-app "Buang perubahan?" dialog.
- [x] Category chips keep the pre-existing JellyRadio motion (chosen chip swells, neighbours
  shift, surface crossfades) instead of a plain Chip; each chip still carries its count through
  `menu.categoryCount`, and tapping the chosen chip clears the filter.
- [x] `CategoryPicker` takes `required`; `MenuPhotoField` shows the student-card photo helper.
- [x] i18n: the whole `menu` block replaced in both `id.canteen.json` and `en.canteen.json`
  (identical key sets, plural forms included); no unused keys.
- [x] Docs: DESIGN.md screens 09/10 rewritten, DECISIONS entry added, direction record created.
- [x] Verification (real output shown in the session): `npm run typecheck` pass; `npm run lint` has
  only the two pre-existing stale imports (`MenuFormSheet` in `tests/unit/menu-form.test.tsx`,
  `ThemeToggle` in `tests/unit/theme-persistence.test.tsx`); `npm run web:build` pass;
  `npm run test:backend` 51 + 4 + 40 pass (functions, i18n parity, integration);
  `supabase test db` 540 tests pass; `npm run test:integration` passes.
- [ ] Owner reviews the screens manually. Per the redesign verification rules, no UI/component/e2e/
  screenshot/theme tests were written or run for this pass.


## Prediksi besok: Rencana Masak (2026-11-22)

- [x] Direction record: `design/predictions-redesign/direction-approved.md` (the owner chose
  "Skip boards — build A · Rencana Masak" and "subtle and purposeful" motion; no board previews
  were made). Scope is the canteen screen only; route, backend, schema, dependencies and entry
  points are unchanged.
- [x] Header: inset radius-24 gradient card (back, target-date eyebrow, "Prediksi besok", the honest
  line "Perkiraan statistik, bukan angka pasti.", refresh IconButton) — same header language as
  Beranda, Penawaran and Kode.
- [x] The plan card (`FloatingSummaryCard`, the screen's one floating card): total leftover as the
  headline with a count-up, "diperkirakan tersisa", the usual range as a 6px band with a marker at
  the point estimate, "Masak sekitar n porsi", "Menu diprediksi n dari m", the insufficient-data
  line, and a "Cara membaca" link that opens the general sheet.
- [x] One decision card per menu: leftover as the hero with the range band, a soft inset row with
  production beside the suggested discount and its real price, "Buat penawaran" prefilled with the
  suggested discount, a labelled 4-bar history chart (values above, weekdays below, tomorrow's bar
  primary) and a "Kenapa angka ini?" sheet (method sentence, sample count, measured average miss,
  range caveat, the logged rows, simulated note). Items without a prediction are dashed cards with
  "Belum cukup data" and "Catat produksi".
- [x] `fetchRecentLeftovers` → `fetchRecentLogs` now returns `produced`/`sold`/`leftover` from the
  existing `daily_logs` columns (no schema change) so the why-sheet can print the real rows.
- [x] Summary totals sum the displayed rounded per-item values, so the visible numbers add up
  (display rounding only; stored and API values stay exact).
- [x] i18n: the whole `predictions` block replaced in both `id.canteen.json` and `en.canteen.json`
  (identical key sets, plural forms included); unused prediction keys removed.
- [x] Tokens: `predictionCardMin`, `predictionChartHeight`, `predictionBandHeight`,
  `predictionBandDot` in `src/theme/tokens.ts`; no raw sizes or colours in the new files.
- [x] Docs: DESIGN.md section 11 Prediksi rewritten, DECISIONS.md entry, this entry.
- [x] Verification (real output seen): `npm run typecheck` PASS. `npm run lint` reports only the two
  pre-existing stale test imports (`tests/unit/menu-form.test.tsx` → `MenuFormSheet`,
  `tests/unit/theme-persistence.test.tsx` → `ThemeToggle`); every file touched here is clean.
  `npm run web:build` PASS (exported `dist`, predictions chunk 40 KB).
  `npm run test:backend` PASS (functions 51/51, i18n parity 4/4, integration 40/40);
  `supabase test db` PASS (540 pgTAP tests in 14 files); `npm run test:integration` PASS (8 suites,
  40 tests). The first backend run returned 503/500 from `predict-surplus` because the local stack
  was stale, not because of this change: the edge runtime was stopped and the local database was two
  migrations behind (`20261120000100`, `20261121000100`). Fixed locally with
  `docker start supabase_edge_runtime_…` and `npx supabase migration up`; no backend file changed.
- [ ] `tests/unit/predictions-screen.test.tsx` still asserts copy that no longer exists; it is left
  untouched on purpose (the owner forbids UI-test work in this run).

## Prediksi ml-v1: pooled LightGBM (2026-11-20)

- [x] Second forecaster `ml-v1`: one pooled LightGBM regression model, trained offline in Python in
  `ml/`, evaluated inside `predict-surplus` in pure TypeScript. `stat-v2` stays the fallback for items
  with too little history or on any evaluation error. No LLM, no paid API, no runtime network call,
  no Python at runtime.
- [x] `ml/`: `generate_data.py` (deterministic simulated training set, seed 20261120, 48 items ×
  150 days, every row `is_simulated = true`), `features.py` (8 features over the 84-day window),
  `train.py` (chronological 80/20 split, `num_leaves=7`, `max_depth=3`, `learning_rate=0.05`,
  `min_data_in_leaf=20`, early stopping), `export_model.py` (validates numeric `<=` splits, refuses
  categorical ones, writes the TypeScript model and the parity fixture), `requirements.txt`,
  `README.md`. `ml/.venv/`, `ml/data/`, `ml/out/` are gitignored.
- [x] Data-source decision: the demo seed keeps 28 days per item, which yields only 8 valid feature
  rows — a model trained on it collapses to a constant and predicts 0 leftovers for the seeded
  canteens. The committed model is therefore trained on the larger simulated generator set;
  training on a local-database export is still documented as a smoke test. Recorded in DECISIONS and
  SPEC §7 A2.
- [x] Model: 197 trees, 80.8 KB TypeScript (limit 500 KB), validation MAE **0.9303** portions vs
  baseline `same_dow_mean4` **0.9640** on 4,684 train / 1,172 validation rows. Metadata carries
  `simulated: true`, both MAEs and the row counts.
- [x] TypeScript evaluation: `supabase/functions/_shared/lgbm.ts` (Zod-validated tree model, left on
  `<=`, sum of leaves, clamped to `>= 0`) and `ml-features.ts` (exact mirror of `features.py`).
  `predict-surplus` tries ml-v1 first, reuses the existing production/discount rules, stores
  `method = 'lightgbm'`, `model_version = 'ml-v1'` and the global validation MAE in `backtest_mae`,
  and falls back to `predictStatistical` when features are null or anything throws.
- [x] Migration `20261120000100_predictions_ml_v1.sql` widens `predictions.model_version` to include
  `ml-v1` and `method` to include `lightgbm`; `supabase/tests/database/014_predictions_ml_v1.test.sql`
  covers accept and reject cases on its own rolled-back menu item.
- [x] Tests: `tests/unit/ml-parity.test.ts` (70 fixture cases: 60 valid + 10 null, features within
  1e-9 and predictions within 1e-6 of Python), two new `predict-handler` cases (ml-v1 chosen with a
  valid feature vector and the global MAE stored; stat-v2 when same-weekday history is short),
  `tests/integration/predict-ml.test.ts` (ml-v1 for a seeded item, stat-v2 for a 2-log item), and the
  paging test now expects the ml-v1 prediction built from all 84 logs of each item (it previously
  pinned `stat-v2`). Client `predictionSchema` accepts `method = 'lightgbm'`.
- [x] Docs: CLAUDE.md (stack/layout), SPEC §7, DECISIONS (2026-11-20 entry), SETUP §5e (push,
  redeploy, optional retrain/Hub archive), `ml/README.md`, this entry. `.prettierignore` skips the
  generated model file.
- [x] Verified (real output): `npm run typecheck` PASS; `npm run lint` reports only the two
  pre-existing stale UI-test imports (`menu-form`, `theme-persistence`); `npm run web:build` PASS;
  `npm run test:backend` PASS (functions 51/51, i18n parity 4/4, integration 40/40); `supabase test db`
  PASS (531 pgTAP tests in 13 files); `npm run check:functions` PASS (Deno check + lint). Prettier clean
  on the changed TypeScript except the generated model (ignored).
- [x] Not run on purpose (owner's rule): UI, component, e2e, screenshot and theme tests. The
  predictions screen is unchanged apart from accepting the new `method` value; the owner reviews it
  manually. Nothing was committed.

## Prediksi ml-v1: quantile range + whole-number display (2026-11-20)

- [x] Quantile range (change A): `ml/train.py` now trains two extra boosters with LightGBM's
  `quantile` objective at `alpha = 0.1` and `alpha = 0.9`, same 8 features, same chronological
  80/20 split, same fixed seed and the same small parameters (`num_leaves=7`, `max_depth=3`,
  `learning_rate=0.05`, `min_data_in_leaf=20`, early stopping). Post-processing:
  `low = max(0, min(low, point))`, `high = max(high, point)`, so the interval always contains the
  point forecast. One tuning configuration was used and honestly reported (no hidden attempts).
- [x] Validation (real output): point MAE **0.9303** (unchanged), range coverage **76.02%**
  (target ~80%, inside the accepted 70–90% band), average width **3.1526 portions**. All data is
  simulated.
- [x] Export: `ml/export_model.py` writes the low/high forests into `ml-v1.model.ts` as
  `quantile.lowTrees` / `quantile.highTrees` plus metadata (`quantileAlphas`, `quantileCoverage`,
  `quantileAvgWidth`), keeps `version: 'ml-v1'` and `simulated: true`. File is **249,761 bytes
  (243.9 KB)**, under the 500 KB limit. The parity fixture now has 70 cases (60 valid + 10 null) with
  `low`/`high` (null cases stay null).
- [x] TypeScript: `lgbm.ts` gains `predictLgbmRange` (same clamp rules) and the Zod schema grows the
  quantile forests and metadata. `tests/unit/ml-parity.test.ts` checks `low`/`high` within 1e-6 and
  the bracket invariant for every case: **74 passed**.
- [x] Database: `20261121000100_predictions_quantile_range.sql` adds nullable `predicted_low` /
  `predicted_high` `numeric(10,2)` and a CHECK that both are null or both are set with
  `0 <= predicted_low <= predicted_high`; `model_version`/`method` constraints untouched. New
  `supabase/tests/database/015_predictions_quantile_range.test.sql` (9 assertions). Neither was run:
  Docker is unavailable in this environment.
- [x] Edge Function: ml-v1 items store and return `predictedLow`/`predictedHigh`; a failure inside the
  range code yields `null` for that item only. stat-v2 items get `null` for both. Point forecast,
  production, discount, method, model version and backtest MAE are unchanged. Functions suite: **51
  passed**, including `low <= point <= high` for ml-v1 and a null range for stat-v2.
- [x] UI (change B): `formatPortions` (Math.round, no Intl) shows every portion number as a whole
  number on the prediction cards (leftover, suggested production, average error). An average error
  that rounds to 0 shows "kurang dari 1 porsi" / "less than 1 portion". A range line appears only
  when both ends exist and differ after rounding. New i18n keys in `id.canteen.json` and
  `en.canteen.json`; layout, colours and components unchanged. `formatPortions` has a pure unit test.
- [x] Docs: CLAUDE.md, SPEC §7 A2, DECISIONS (quantile range vs fake confidence, display-only
  rounding, coverage on simulated data only, backtest_mae stays global), SETUP §5f (exact manual
  order: retrain/export, `db push`, `functions deploy`; migration before function), `ml/README.md`
  and this entry.
- [x] Verified (real output): `npm run typecheck` PASS; `npm run web:build -- --max-workers 2` PASS;
  unit format + i18n parity 28 passed; `npx jest --selectProjects functions` 51 passed; repository
  lint clean on every changed file (repo-wide lint still reports only the two long-standing stale
  UI-test imports).
- [ ] Not run (no Docker): `supabase test db` (pgTAP, including 015), `npm run test:integration`,
  `supabase start`/`db reset`. Not run on purpose (owner's rule): UI, component, e2e and screenshot
  tests. Nothing was committed.

## Kode: Meja Kasir (2026-11-20)

- [x] Direction A "Meja Kasir" built from the approved plan. Scope: the canteen Kode screen only
  (`ConfirmPickupScreen`, `ConfirmPickupForm`, `PickupHistory`, `CodeInput`, new
  `pickup/PickupTodayStrip`). No backend, RPC, schema or copy-semantics change; every existing
  testID and the double-submit guard stay intact.
- [x] Header: the inset gradient card (date eyebrow, "Kode", hint) replaces `PlainHeader` here. The
  separate "Hari ini" card is gone: Diambil / Menunggu / Kedaluwarsa are now the header strip, with
  count-up, a pop when a pickup lands, a skeleton while the orders load and one honest line when
  they fail (never the old false zeros); below them the nearest waiting pickup ("Antrean terdekat ·
  ambil sebelum HH.mm WIB") or "Belum ada antrean menunggu". `confirm-today` moved to the strip.
- [x] Layout: the page fills the content column (1440 desktop, 1120 tablet) instead of a 1040
  centered island — the first pass capped it at 1040, which left a phone-shaped block floating in
  the middle of a wide monitor. Once 900px of column width are free (about 1140 with the 240
  sidebar) the entry + result column splits beside a 380 history rail; below that both stack full
  width, so a 1024 tablet shows a full page and a 768 tablet a full-width single column.
- [x] Wide cards: the entry card measures itself, keeps the code field at its full 388 width on the
  left and puts "Cek kode" (and "Pindai QR") in a fixed 240 column on the right from 700 inner
  width; narrower cards keep the stacked, full-width buttons. The result card splits into facts
  (title, deadline, note) and collection (total, Pemesan, Pembayaran, deliver) on the same
  threshold, and the success confirmation is capped at 420 so it never stretches.
- [x] Header strip: from 768 it is one row — the three figures on the left, the nearest waiting
  pickup on the right — which is what makes the gradient card read as a full-width header instead
  of three numbers spread across a huge band. Skeletons follow the same widths.
- [x] Entry card: "Kode ambil" with the inline ghost "Hapus" (the orphan row is gone), CodeInput
  4+4 with real filled/focused/error states, a faint seam between the groups and a per-character
  pop, a slim indeterminate rail under the boxes while `preview_pickup` runs, then "Cek kode"
  (enabled at 8 characters) and, native only, "Pindai QR" (scanner behaviour unchanged).
- [x] Result card: a primary-tone "Siap diserahkan" chip (green is now reserved for the handover),
  "{title} x{qty}", the live deadline pill with "Ambil sebelum HH.mm WIB", the total as the big
  number, Pemesan, Pembayaran, the cashier note and "Tandai sudah diserahkan". It fades in under the
  entry card so the typed code stays readable; errors stay in the entry card.
- [x] Success: green check, "Pesanan sudah diserahkan", the order line, the amount and "Cek kode
  lain", which resets and remounts the entry card (autofocus).
- [x] Riwayat: two-line rows (time + code, then menu x qty + amount + status chip) that fit the 380
  rail and the wider single column; the range control caps at 320, FadeSwap on range, staggered
  FadeRise rows, skeletons, empty state, ErrorState with retry and "Muat lagi". Rows are static
  (there is nothing to open), so no fake hover/press.
- [x] Motion: count-up + pop on the header figures, a 1.05 box pop per character, the checking
  sweep, FadeRise on the entry/result/success cards, FadeSwap on the range; all gated by
  `useMotionEnabled`, instant with reduced motion.
- [x] Tokens: `confirmRailMinArea` (900), `confirmRailWidth` (380), `confirmCodeWidth` (388),
  `confirmActionWidth` (240), `confirmRowCardMin` (700), `confirmSuccessWidth` (420),
  `confirmTodayCellMin` (110), `confirmRangeWidth` (320), `codeBoxWide`, and `codeCharPopScale`,
  `codeCheckingSweepMs`, `codeCheckingBand` in motion. No raw sizes in the screens.
- [x] i18n: new `confirm.deadline`, `confirm.todayNext`, `confirm.todayEmpty`, `confirm.todayError`;
  `confirm.clear` shortened to "Hapus" / "Clear"; `confirm.todayTitle` removed with the card. Parity
  and placeholders hold.
- [x] Docs: DESIGN.md §8 (the old "Kode 560") and §11-12, this entry and DECISIONS.md.
- [x] Verified: `npm run typecheck` PASS; `npm run lint` reports only the two pre-existing unresolved
  stale UI-test imports (`menu-form`, `theme-persistence`); `npm run web:build` PASS;
  `npm run test:backend` PASS (functions 49/49, i18n parity 4/4, integration 39/39) with the local
  edge runtime serving the functions; `supabase test db` PASS (525 pgTAP tests); Prettier clean on
  every changed file.
- [x] Not run on purpose (owner's rule): UI, component, e2e, screenshot and theme tests. The owner
  reviews the screen manually. Nothing was committed.

## Canteen Beranda: Papan Siaga (2026-11-17)

- [x] Direction A "Papan Siaga" approved from the three boards in `design/canteen-home-redesign/`.
  Scope: the canteen staff Beranda only; the student Beranda and its offer grid are untouched.
- [x] Data: `CanteenOrder.listings.photo_path` and the order query now select the listing photo.
  `src/features/canteen/home/homeData.ts` scopes "today" to the Asia/Jakarta calendar day and splits
  the last 100 orders into waiting (nearest deadline first), done today (picked up today, expired
  with today's deadline, cancelled if created today; newest first) and orders created today. It also
  totals waiting portions and exposes `minutesUntil` with a 30-minute urgency threshold.
- [x] Live board (the screen's ONE FloatingSummaryCard): live dot + "Papan siaga" kicker, waiting
  **orders** as the metric-xl headline, the nearest pickup line (urgency inside 30 minutes), a
  two-tone handled/waiting rail with legend and a progressbar label, then three figures that name
  their unit: portions waiting, orders handled today, orders today. Skeletons while the query runs,
  and a compact "could not load" line instead of false zeros when it fails.
- [x] Queue: "Menunggu (n)" / "Selesai (n)" segmented control, deadline-sorted rows with photo,
  status chip, "n porsi · Rp total", pickup line and countdown, and a 3px urgency edge; FadeSwap on
  tab change, FadeRise rows, composed empty states, skeletons and ErrorState with retry.
- [x] Quick actions stay the shared QuickAction (2x2 on phones so no label truncates, four across
  from tablet). Active offers reuse `canteen_list_listings('active')` (up to four rows, count,
  "Lihat semua"); today's summary keeps its four real totals and production note.
- [x] Layout: main column (board, actions, queue) plus a 360px rail (offers, summary) from 1180px;
  below that the rail stacks under the queue, so the phone order is header → board → actions →
  queue → offers → summary. Header is the inset radius-24 gradient card at every width.
- [x] Tokens/i18n: `canteenRailWidth`, `canteenRailBreakpoint`, `canteenLiveDot`,
  `canteenLiveDotBox`, `canteenUrgentEdge`; new
  `canteen.live`, `canteen.queue`, `canteen.offersPanel` and `canteen.today` keys in id and en,
  plural parity kept.
- [x] Docs: DESIGN.md §11-07 and the §8 responsive notes; `design/canteen-home-redesign/`
  (`direction-approved.md`, `README.md`, boards, shots); DECISIONS.md and this entry.
- [x] Verified: `npx tsc --noEmit` PASS; `npm run lint` reports only the two pre-existing unresolved
  UI-test imports; `prettier --check` PASS on every changed file; i18n parity PASS (4 tests);
  `npm run web:build` PASS; `npm run test:backend` PASS; `supabase test db` PASS.
- [x] Not run on purpose (owner's rule): UI, component, e2e, screenshot and theme tests. The owner
  reviews the screen manually. The `app.json` edit and added `eas.json` were left untouched and
  nothing was committed.

## Canteen Penawaran + Buat penawaran: Etalase (2026-11-19)

- [x] Direction A **Etalase** approved from the written directions in
  `design/offers-redesign/direction-approved.md`; no preview boards were needed. Scope is the
  canteen Penawaran board and Buat penawaran only; student screens and the backend are untouched.
- [x] Penawaran: inset gradient header card with a live strip (available offers, portions left,
  portions reserved, nearest pickup; count-up and pop on change; one honest line on Riwayat). One
  control row (Aktif / Riwayat + Buat penawaran) with the availability chips on Aktif. Responsive
  grid of photo-first cards (16:10 photo, discount and sold-out badges, status chip, PriceTag,
  `Sisa n dari total`, three-part stock rail, live deadline with 30-minute urgency, `Habiskan
  sebelum` chip, ghost Batalkan/Hapus and secondary Ubah). Sold out dims the photo only.
- [x] Buat penawaran: guided 4-step composer with a progress rail, one decision per step and
  per-step validation: menu photo grid → portions (cap from today's leftover or 99, `Semua sisa`)
  → a 10–90% discount chip ladder with the real rupiah price in a live panel, `Pakai saran` and a
  custom field → cooked time, eat-by,
  timeline, deadline cards with computed `s/d HH.mm WIB` and a custom time. Live total and phone
  mini summary opening the real student ListingCard in a sheet; desktop keeps a preview and totals
  column. Same schema, RPC, defaults and double-submit guard; publish lands on `/canteen/offers`.
- [x] Components: `offers/OfferSummary`, `offers/StockSplit`, `offers/CanteenOfferCard`;
  `create/StepRail`, `StepCard`, `MenuStep`, `QuantityStep`, `PriceStep`, `TimeStep`,
  `OfferPreviewSheet`. `Screen` accepts an optional `scrollRef` so the composer resets scroll
  between steps. New structural tokens only (`offerStock*`, `stepRail*`, `menuTileMin`,
  `deadlineOptionMin`, `timeline*`).
- [x] i18n: new `offers.*` and `createListing.*` keys in both id and en; existing keys and every
  existing testID kept.
- [x] Follow-up: the header stats now show unit-only labels (the big count-up number carries the
  value), and `StockSplit` uses `segment.portions` so the worklets plugin no longer mistakes a
  plain object field for a shared value inside an inline style. The price step is a wrapping
  10–90% JellyRadio ladder (a chip that would price at zero is disabled) with a live price panel
  instead of the 30 / 40 / 50 cards; the exact price field and the prediction card stay. The
  composer timeline is now a single connected rail with the gap between stops printed on it
  (`34 mnt`, `3 j 26 m`), time above label, and no truncated label.
- [x] Docs: DESIGN.md section 11 (Penawaran + Buat penawaran) and the section 15 Penawaran and
  sold-out bullets; DECISIONS.md records the data and staging choices.
- [x] Verification (real output seen): `npm run typecheck` PASS; `npm run web:build` PASS;
  `npm run test:backend` PASS (functions 49/49, i18n parity 4/4, integration 39/39);
  `npm run test:db` PASS 525 tests. Full `npm run lint` reports only the two stale test imports
  recorded below (`MenuFormSheet`, `ThemeToggle`); the changed files are clean.
- Manual review by the owner is the UI gate; no UI, component, e2e or screenshot tests were written
  or run for this redesign run.

## Penawaran dari sisa: batch editor (2026-11-19)

- [x] Redesigned the bulk screen with a soft "Atur semua sekaligus" card (10–90% ladder, three
  quick deadlines, one apply button, and a result line that names skipped items), a selection row
  ("Pilih semua" / "Kosongkan", `n dari m item dipilih`), and a page meta line
  (`n menu · m porsi sisa`).
- [x] Rows: leftover and discount chips, normal price, include Switch, a summary bar
  (`n porsi · Rp ... · ambil s.d. HH:mm`) with a fold toggle, then portions, cooked time,
  Habiskan sebelum, the discount ladder with `Pakai saran` and the exact price field, and deadline
  chips with computed times (too-late chips disabled). Excluded rows say "Tidak ikut ditayangkan".
- [x] Kept behavior: per-row validation, the same `listingFormSchema` and `create_listings_bulk`
  transaction, duplicate-offer detection, the 20-offer cap (now warned about in the dock), the
  double-submit guard, and publish to `/canteen/offers`.
- [x] i18n: new `bulkListing.*` keys in both id and en, including plural forms for the batch result.
- [x] Verification (real output): `npm run typecheck` PASS; ESLint + Prettier on the changed
  files clean; i18n parity 4/4 PASS; `npm run web:build` PASS; `npm run test:backend` PASS
  (functions 49/49, parity 4/4, integration 39/39); `supabase test db` PASS. Full `npm run lint`
  still reports only the two stale test imports recorded above.

## Dampak: Kebun Kecil (2026-11-12)

- [x] Direction B (Kebun Kecil) approved from the three prototypes in `design/impact-redesign/`.
  Scope: the student Dampak page and its two entry points only.
- [x] Backend `20261112000300_student_impact.sql`: `profiles.weekly_goal_portions` (default 10,
  check 3–21), a partial index on picked-up orders, and six `security definer` RPCs that all filter
  on `student_id = auth.uid()`: `get_my_impact_overview`, `get_my_week_impact` (Mon–Sun Jakarta),
  `get_my_impact_by_canteen`, `get_my_recent_rescues(limit)`, `get_campus_impact_summary`
  (aggregate only) and `set_my_weekly_goal`. Grants: authenticated only, no anon.
- [x] pgTAP `013_student_impact.test.sql` (31 assertions): goal bounds, week start/end and
  comparison, canteen ordering, recent limit, campus aggregate delta, and student isolation.
- [x] UI: garden hero (sprout, all-time rupiah, three totals), seven stems with the goal
  rail, recent-rescue vine, per-canteen soil beds, campus card, empty garden with real steps.
  Responsive: 360px rail from 1180px, canteen + campus two-up on tablet. Skeleton, ErrorState,
  pull-to-refresh, goal sheet with toast.
- [x] Motion: sprout grows then sways, stems scaleY in sequence, goal rail and
  canteen bars fill from the left, vine draws down, rows FadeRise; all instant with reduced motion.
- [x] Entry points: Beranda hero links "Kebunmu" / "Your garden"; the Pesanan Riwayat summary now
  reads all-time `get_my_impact` (independent of the 100-row history cap) and links "Lihat kebun".
- [x] Tokens/i18n: impact garden layout and motion tokens; 71 `impact.*` keys in id and en, parity
  kept; no raw colors or magic numbers.
- [x] Docs: DESIGN.md §11-02/04/05, SPEC.md and DECISIONS.md.
- [x] Verified: `npm run typecheck` PASS; `npm run lint` PASS on every changed file (repo-wide lint
  still reports the two pre-existing unresolved UI-test imports); `npm run web:build` PASS;
  `npm run test:backend` PASS (49 functions + 4 i18n parity + 39 integration); `npm run test:db`
  PASS (12 files, 525 tests). The integration run first returned 503 because the edge runtime was
  stopped; `supabase stop && supabase start` restored it.
- [x] Hosted: `supabase db push --linked` applied `20261112000100`–`00300` to the linked project.
  The web app's 404s on the new RPCs were the hosted database missing those migrations; anon now
  gets 42501 (function exists, not granted) instead of 404.
- [x] Follow-up 2026-11-13: removed the leaf tips from the weekly stems (with their tokens and pop
  animation), and rebuilt the shared phone header as a rounded gradient sheet: a back/action bar
  only when needed, a metric-lg title as the one anchor, and a plain muted subtitle. The page icon
  tile and the subtitle pill are gone, so Pesanan no longer floats a receipt icon beside its title
  and Dampak no longer wraps "Kebun kecilmu di UMN" in a map-pin chip. Canteen detail keeps the pin
  only because its subtitle is a real location. The same header serves Dampak, Pesanan, Notifikasi,
  Favorit, Akun and canteen detail; tablet and desktop are unchanged.
- [x] Follow-up 2026-11-13 (header tuck, direction A): Dampak and Pesanan now pass `overlap="xl"`,
  so the phone gradient continues 24px behind the first real card. `HeroBand` adds that padding and
  gives it back as an equal negative margin, so the card does not move; the band drops its bottom
  radius and the card's top corners own the seam. Dampak gates it on `overview.data`; Pesanan gates
  it on tickets, the no-active card, or the Riwayat green summary, and its body loses the old
  negative margin so the visible tuck is exactly 24px. Loading, error and bare empty states keep
  the rounded sheet; tablet and desktop ignore the prop. Other student pages are unchanged.
- [x] Re-verified after the tuck: `npm run typecheck` PASS; lint PASS on every changed file
  (repo-wide lint still reports only the two pre-existing unresolved UI-test imports);
  `npm run web:build` PASS; `npm run test:backend` PASS (49 functions + 4 i18n parity + 39
  integration); `npm run test:db` PASS (12 files, 525 tests). The integration suite ran against the
  local stack in one pass, no 503 this time.
- [x] Not run on purpose (owner's rule): UI, component, e2e, screenshot and theme tests. The owner
  reviews the screen manually.

## Pesanan: tiket + lini masa (2026-11-12)

- [x] Active tab: tickets sorted by nearest pickup deadline; "Riwayat terakhir" always follows them
  (3 compact rows + "Lihat riwayat"); with no active order, a composed card ("Tidak ada pesanan
  aktif", "Lihat penawaran", "Lihat riwayat (n)") replaces the blank page.
- [x] Deadline-triggered refetch: one timer at the nearest active deadline moves the ticket to history
  on time instead of waiting for the 30s poll. Cancel keeps its dialog and adds a success toast.
- [x] Riwayat tab: soft green summary (portions + hemat from picked_up orders, link to Dampak),
  status filter chips with counts, Jakarta-day groups (Hari ini / Kemarin / date), two-line compact
  rows with icon + text status, and a composed filter-empty state ("Tampilkan semua").
- [x] History context: `get_my_orders` now returns `photo_path`, `category`, `canteen_id`,
  `canteen_location`, `canteen_active`, `listing_status` and `quantity_available`
  (`20261112000100_orders_history_context.sql`); `listing_photos_select` also lets a student read the
  photo of a listing they ordered after it closes (`20261112000200_order_photo_access.sql`).
  `fetchOrderExtras` stays for Dampak. `MyOrder` widens `photo_path` / `category` to nullable.
- [x] UI: ticket shows the snapshot thumbnail, canteen + location and a two-line urgency strip; history
  rows show thumbnail, title + amount, then portions · canteen · time + status.
- [x] Responsive canvas: desktop pairs the main column with a 360px rail
  (`layout.ordersRailWidth`) — "Riwayat terakhir" + impact card on Aktif, status filters (vertical
  radio rows with the same counts) + impact summary on Riwayat; the composed empty card turns into a
  horizontal row. Tablet keeps one column and drops the reading-column cap, so rows reach both edges.
- [x] Tokens/i18n: one layout token; new `orders.*` keys in id and en (no raw colors, parity kept).
- [x] Docs: DESIGN.md §11-04, DECISIONS.md and this entry.
- [x] Verified: `npm run typecheck` PASS; `npm run lint` PASS on every changed file (repo-wide lint still
  reports the two pre-existing stale UI-test imports); `npm run web:build -- --max-workers 2` PASS;
  `npm run test:backend` PASS (49 functions + 4 i18n parity + 39 integration); `supabase test db` PASS
  (494/494, including the new RPC-context and order-photo assertions).
- [x] Not run on purpose (owner's rule): UI, component, e2e, screenshot and theme tests. The owner
  reviews the screen manually.

## Beranda: desktop and tablet canvas (2026-11-12)

- [x] Dropped `cap={layout.homeContentWidth}` (1200) from `StudentHomeScreen`; Beranda now uses the
  shared 1440 desktop / 1120 tablet content width, so its edges line up with Pesanan and the rest of
  the app. The `homeContentWidth` token is deleted.
- [x] Canteen results: phones keep the single flat card of rows; from tablet up the same row becomes
  its own card in a `ResponsiveGrid` (2-up tablet, 3-up desktop, 3 max). The card text grows so the
  chevron sits at the card's end, and the card stretches to the row height.
- [x] Offers keep their 1–3 column grid and the featured split card; no new sections, no invented
  content.
- [x] Hero impact tile: dropped the 200px `minWidth` on the desktop "Dampak" stat tile so it hugs its
  content (link, sparkline, caption) instead of leaving a wide empty right side; the desktop bars are
  slightly wider with a larger gap so they fill the card. Phone/tablet keep the thin floating
  sparkline.
- [x] Docs: DESIGN.md §11-02 and the responsive notes, DECISIONS.md and this entry.
- [x] Verified: `npx tsc --noEmit` PASS; `npx eslint` PASS on `StudentHomeScreen.tsx`,
  `CanteenResultRow.tsx`, `tokens.ts`; `prettier --check` PASS; `npm run web:build -- --max-workers 2`
  PASS.
- [x] Not run on purpose (owner's rule): UI, component, e2e, screenshot and theme tests.


## Reserve page: hybrid Dapur ke Meja × Papan Live (2026-11-10)

- [x] Student reserve page rebuilt as the owner-approved hybrid: C's 480px cinematic photo and hanging
  price tag, B's rescue board (kicker, heart, title, canteen, chips, stock ring, large countdown,
  location/payment), and **no stock pips**. The record is `design/reserve-redesign/direction-approved.md`.
- [x] New `StockRing` (number inside, "dari N", urgency tone at ≤20%, pulses on Realtime changes) and
  `DeadlineCountdown` (urgency chip, one largest live unit, pickup time, tier-change pop). `PriceTag`
  gained a `stacked` layout; `PickupCode` gained a compact QR-less mode for the dock's success ticket.
- [x] `ReservePanel`: quantity + total on one line, full-width "Pesan N porsi · Rp ..." CTA, cashier
  note, and a compact inline success ticket with the code, copy control, pickup deadline and
  "Lihat pesanan saya". Test IDs and reserve logic unchanged.
- [x] Desktop: back bar ("Detail penawaran" + canteen), photo/tag/description left, board + reserve card
  right. Phones keep the sticky dock.
- [x] Tokens: `detailHero`/`detailHeroWide` 480, `detailTagOverlap` 36, `detailTagTuck` 14, `stockRing`
  96, `stockRingStroke` 8, `reserveStepperWidth` 150; motion `detailPhotoZoom`, `detailPhotoZoomMs`,
  `countdownPopScale`, `successCodeFrom`. DESIGN.md §11-03 and DECISIONS.md updated.
- [x] Verified: `npm run typecheck` PASS, `npm run web:build -- --max-workers 2` PASS,
  `npm run test:backend` PASS (49 functions + 4 i18n parity + 39 integration), `npm run test:db`
  PASS (491/491), `npm run test:integration` PASS (39/39). `npm run lint` passes on every changed file;
  repo-wide lint still reports two **pre-existing** stale UI-test imports
  (`tests/unit/menu-form.test.tsx` → `MenuFormSheet`, `tests/unit/theme-persistence.test.tsx` →
  `ThemeToggle`). Those tests were not touched or run, per the owner's rule.
- [x] Not run on purpose: UI, component, e2e, screenshot and theme tests. The owner reviews the screen
  manually.


## Motion pass (2026-11-03)

- [~] Motion only (no layout, copy, data, RLS or function changes). Tokens in `src/theme/motion.ts`; a live
  reduced-motion hook; primitives `PressableScale`, `FadeRise` (was `FadeIn`), `FadeSwap`, `SelectionFill`,
  `PopOnChange`, `CheckSuccess`, `CountUp`, shimmer `Skeleton`, and `useOverlayTransition`.
- Applied: press feedback; once-only list entrances (Beranda offers, Pesanan/Riwayat, Penawaran, Menu, Catatan,
  Prediksi, canteen Beranda orders, admin table rows); shimmer in skeletons; count-up on student Beranda savings,
  Dampak, canteen Beranda (orders today and the four summary columns), admin Dasbor metrics; success check on
  order reserved, pickup confirmed, Akun siap and success toasts (Catatan saved etc.); Dialog fade/scale,
  SidePanel slide, BottomSheet tokens; floating toast enter/exit; badge pop; Switch, SegmentedControl indicator,
  Chip and sidebar fills, bottom-bar icon settle; search clear-button fade; search/offers crossfade; heart pop
  on theme springs; scanner modal respects reduced motion.
- Fixed: `ResponsiveGrid` keyed cells by index (a reorder replayed entrances); the retry busy state could update
  after unmount.
- Verified (real output): `npm run typecheck` PASS, `npm run lint` PASS, `npm run web:build` PASS (run with
  `-- --max-workers 2`: the default 8 workers ran this 7 GB machine out of memory, exit 137), `npx supabase test
  db` 491/491 PASS, `npm run test:backend` 49 + 4 + 39 PASS, `npm run test:integration` 39/39 PASS.
- Not run on purpose (owner's instruction): UI, component, e2e, screenshot or animation tests. The owner reviews
  motion by hand; the motion itself was not run in a browser or on a device in this session.

## Full test pass and gate fixes (2026-11-03)

- `docs/TEST-CHECKLIST.md`: per-role happy/sad checklist with results (82 cases; a rolled-back SQL probe covered
  the 17 RPCs that had no test, 114/123 matched and the other 9 were wrong guesses of error names).
- Fixed: stray `git add` line in `PredictionsScreen.tsx` (commit acc077c) that broke typecheck, lint and build;
  React purity/immutability lint errors in BottomSheet, FadeIn, ResetPasswordScreen, PickupHistory.
- Tests brought up to date (not weakened): pgTAP 003/004/010 use the 8-argument `create_listing`, the overdue
  fixture has a cook time, the 24-hour case has a valid shelf life, the Realtime check allows own-row
  notifications; predictor tests expect `stat-v2`.
- New `supabase/tests/database/012_followup_rpcs.test.sql` (112 checks): search, Semua menu, bookmarks and their
  limit and notification, categories, Penawaran edit/remove/lists, preview/confirm, pickup history, inbox,
  pickup reminder (once), 30-day cleanup, admin sales, inactive canteen hidden from browse RPCs.
- Verified: typecheck, lint, web:build PASS; `test:db` 491/491 (11 files, twice in a row); `test:backend`
  49 + 4 + 39 PASS.
- Open: `docs/UAT.md` is out of date; the 50-active-offers limit has no test.

## Follow-up 3: search, Semua menu, bookmarks (2026-11-03)

- [~] Migration `20261105000100_followup3.sql`: pg_trgm, trigram indexes on canteen and menu names,
  `listings(menu_item_id, status)` index, `canteens.is_simulated`, `menu_bookmarks` (RLS own select/delete, no
  insert policy), RPCs `search_canteens`, `student_canteen_menu`, `student_favorite_menus`, `toggle_bookmark`
  (BOOKMARK_LIMIT 50), menu-photo read for students, `bookmarked_menu_listed` notification trigger with a unique
  partial index.
- [~] Beranda search (debounced, 2+ characters, Favorit and category chips, paginated canteen list with infinite
  scroll), student canteen detail (Penawaran | Semua menu, menu detail sheet), heart on menu rows / sheet /
  penawaran detail, Favorit screen from Akun, inbox type with tap routing.
- [~] Seed: 52 simulated canteens (`supabase/seed-simulated-canteens.sql`).
- Run: `npm run typecheck` PASS, `npx supabase db reset` PASS (local), `npm run db:types` to regenerate types.
  Not run on purpose (owner's instruction): lint, unit, pgTAP, integration, web build, reviews. The RPCs and the
  trigger were not exercised by a test; the owner checks manually.

## Student page headers (2026-11-02)

- [~] Split student headers by screen class: compact gradient treatment on phones; surface-based page-heading rows on tablet and desktop. Wide home/impact summaries sit below the heading; notification actions reflow on phones. Listing detail keeps its photo-first header. Owner visual review is pending.
- `npm run typecheck`, `npm run web:build`, and targeted ESLint on changed files passed. The owner reviews the UI manually; no UI or screenshot tests were run.
- `npm run lint` remains blocked by existing errors in `BottomSheet.tsx`, `ResetPasswordScreen.tsx`, and `PickupHistory.tsx` (plus a `FadeIn.tsx` warning).
- Backend checks remain blocked by existing failures: the predictor test expects `baseline-v1`; integration times out in `admin-canteens.test.ts`; pgTAP fails stale reservation/menu-photo tests (`003`, `004`, `010`).

## Responsive student home (2026-11-01)

- [x] Expanded the student home to use available tablet/desktop width, and made its offer grid gap-aware and responsive to the number of offers.
- `npm run typecheck`, `npm run web:build`, and targeted ESLint on the changed TypeScript files passed.
- `npm run lint` is blocked by existing errors in `BottomSheet.tsx`, `ResetPasswordScreen.tsx`, and `PickupHistory.tsx`.
- `npm run test:backend` is blocked by a predictor test expecting the removed `baseline-v1` response; `npm run test:integration` timed out in `admin-canteens.test.ts`.
- `npm run test:db` is blocked by existing reservation tests using obsolete listing constraints and a removed `create_listing` signature.

## Responsive layouts and listing detail (2026-11-01)

- [x] Expanded shared tablet and desktop content widths for student, canteen, and admin pages; retained explicit caps for focused forms.
- [x] Made the listing-detail hero edge-to-edge on phones, inset its back button below the status bar, and keep the compact reserve dock controls/total grouped opposite the action.
- `npm run typecheck`, `npm run web:build`, and targeted ESLint on all modified TypeScript files passed. Full lint remains blocked by the previously recorded unrelated errors.
- No UI, screenshot, theme, or E2E tests were run.

## Responsive Catatan steppers and pickup updates

- [x] Constrain shared +/- controls to their field width and keep numeric inputs shrinkable.
- [x] Display Terjual as manually entered sales plus confirmed pickups, while storing those counts separately; pickup confirmation refreshes Catatan and reduces leftovers.
- [x] Keep discount chips at intrinsic width with equal gaps by displaying the recommended percent in a separate localized badge below the row.
- Passed: `npm run typecheck`, `npm run web:build`, targeted ESLint, i18n parity (4 tests), and the focused `005_canteen_tools` pgTAP file (49 assertions). The database security review found no remaining issue.
- Existing full-suite failures: `npm run lint` reports violations in `BottomSheet.tsx`, `ResetPasswordScreen.tsx`, and `PickupHistory.tsx` (plus a `FadeIn.tsx` warning); `npm run test:backend` fails a predictor test expecting `baseline-v1` instead of `stat-v2`; `supabase test db` fails stale reservation/menu-photo tests (`003`, `004`, `010`); `npm run test:integration` passes 5/7 suites, with two predictor tests still expecting `baseline-v1`.
- No mobile, UI, component, screenshot, theme, or E2E tests were run.

## Follow-up 2 (2026-10-30)

- [x] A. Android admin crash: `Intl.RelativeTimeFormat` removed; `src/lib/format.ts` has no Intl at all (UTC+7 arithmetic, i18n names); repo audited (app, src, supabase/functions).
- [x] B. OpenRouter/LLM removed: generate-listing-draft, `_shared/ai`, AI draft UI and keys, `ai_usage` + `consume_ai_quota` (dropped in the new migration).
- [x] C. Migration `20261104000100_followup2.sql` (applies with `npx supabase db reset`); `database.types.ts` regenerated.
- [x] D. Menu: categories (defaults + custom), shelf life, soft delete; Buat penawaran: Dimasak pukul / Habiskan sebelum; student chip.
- [x] E. Canteen bar: six equal tabs with Penawaran (Aktif / Riwayat, edit sheet, cancel/delete dialog).
- [x] F. Kode: Riwayat (today / 7 days, load more, broadcast refresh).
- [x] G. Prediction stat-v2 (no LLM) with method + backtest MAE, new caption.
- [x] H. Admin Penjualan tab and "Menu paling disukai".
- [x] I. Notifications inbox for all roles (bell, badge, realtime, mark read).
- [x] J. QR on the ticket; native-only scanner on Kode (preview only, never auto-confirm).
- [x] K. CLAUDE.md, DESIGN.md (section 15), SPEC, DEMO, SETUP (§5c manual steps), DECISIONS.
- Verified this run: `npm run typecheck` PASS, `npx supabase db reset` PASS. Not run by request: lint, unit, pgTAP,
  integration, e2e, web build, reviews. Native camera/QR not tried on a device.

## Follow-up 2d (2026-10-30)

- [x] Penjualan: regular (logs) + rescue + total per canteen; "Belum ada catatan" when no logs; top menus for both.
- [x] Catatan: centered steppers; form resets after 00:00 WIB.
- [x] Sheets: slide-up + swipe-down on phones, centered modal on tablet/desktop.
- [x] Discount price capped below the normal price in all offer forms.
- [x] Change password needs the current password.
- [x] Placeholders on every input.
- [x] Sold-out offers greyed; availability filters (canteen Penawaran, student Beranda).
- [x] Forgot password by email; sign-up confirmation landing page.
- Verified: typecheck PASS, `npx supabase db reset` PASS. Not tried in a browser or on a phone; email links untested.

## Follow-up 2c (2026-10-30)

- [x] CORS: local dev origins allowed by predict-surplus (needs a redeploy of the hosted function).
- [x] Catatan produksi: Terjual capped at Dibuat; labels no longer truncated.
- [x] Admin: no gradient header, readable colors, phone-safe layouts on account, list, detail and dashboard.
- Verified: typecheck PASS. Not tried in a browser or on a phone.

## Follow-up 2b (2026-10-30)

- [x] Prediksi network error: local edge runtime was stopped (restart documented); client tolerates the old response.
- [x] Raw i18n keys on Hermes: `_one` plural forms added everywhere.
- [x] Camera option for menu photos on native; image-picker camera permission text.
- [x] "Tahan sampai" explanation with a 16.00 example.
- [x] Dot-grouped price inputs.
- [x] Bulk offers from Catatan produksi (`create_listings_bulk`, migration 20261104000200).
- Verified: typecheck PASS, `npx supabase db reset` PASS, predict-surplus answered 200 (stat-v2) via curl after the
  restart. Not run: tests, lint, web build; nothing tried on a device.

## Redesign v2 (2026-10-30) checklist

- [x] Step 0 preflight (baseline before changes: typecheck, lint, 309 pgTAP, 32 integration all PASS; verifications in DECISIONS)
- [x] Step 1 admin backend (migration 20261103000100_admin.sql, 3 Edge Functions, pgTAP 011_admin, integration admin-canteens, db-security-reviewer run and its Medium findings fixed)
- [x] Step 2 design foundation (v2 tokens, src/config/{auth,campus}.ts, component library; old typography names kept as aliases of the new ones)
- [x] Step 3 navigation and shell (ColumnShell 480, student/canteen bottom bars with raised Kode button, admin sidebar from 1024 with bottom-bar fallback, document titles)
- [x] Step 4 student screens, Masuk/Daftar, Akun incl. Ubah kata sandi
- [x] Step 5 canteen screens
- [x] Step 6 admin screens
- [x] Step 7 demo data (seed: Kantin A to D, Admin UMN, Mahasiswa Demo, simulated logs/offers, picked-up history; docs/DEMO.md)
- [x] Step 8 docs (SPEC, SETUP, DEMO, DECISIONS) and final run

Final run (real output seen): `npm run typecheck` PASS; `npm run lint` PASS; `npm run web:build` PASS;
`npm run test:backend` PASS (functions 105, i18n parity 4, integration 45); `npm run test:db` PASS (388 pgTAP in 11 files);
`npm run check:functions` PASS. i18n-auditor run: 48 unused keys removed, "Semua aman" reworded, parity clean.
The UI was NOT viewed in a browser by me; the owner reviews it manually.

### Second pass (2026-10-30): redo from design/stitch_sisa_kantin_app
Student, canteen and admin screens were rebuilt a second time against the new Stitch exports (code.html + screen.png;
DESIGN.md section 0 points to them). Re-run after it: typecheck, lint, web:build, test:backend (105 + 4 + 45) and test:db (388) all PASS.
Admin screens were opened once in a browser (dark, desktop and phone) by the admin fork; everything else is unviewed.
Not built on purpose (section 12 or no data): bell, shift/on-duty chips, tips cards, trend deltas, CO2, QRIS, SSO, KTM, order code suffix.
Dark variants follow our obsidian tokens; the navy staff-home dark export (7._beranda_staf_kantin_1) differs and was not built.

### Stale UI tests (not touched, per the run rules)
These unit tests target the old components or strings and fail (70 failing tests in 14 suites of the unit run; the other
18 suites pass). The first seven plus language-toggle no longer type-check and are listed in tsconfig.json `exclude`
so `npm run typecheck` still gates src, app and the backend tests; remove them from the exclude list when the tests are rewritten.
ai-draft-panel, confirm-pickup, create-listing, daily-log, impact-screens, menu-form, order-card, predictions-screen,
reserve-panel, route-guards-router, student-redesign, theme-contrast, theme-persistence, language-toggle (all under tests/unit).
Also stale and not run: tests/e2e and tests/shots (they target the old UI).
`tests/unit/auth-schemas.test.ts` was updated because the sign-in schema API changed (login field).

### Known gaps
- Order rows on the canteen Beranda omit "...{last 4 of code}": the pickup code is not readable by canteen staff.
- Translations hardcode "10" (minimum password length) in a few messages; the constant lives in code.
- Old typography names (display, title1, caption, ...) still exist as aliases; HeroCard, StatTile, StockMeter, Title and
  CampusImpactScreen may be dead code to delete once the stale tests are rewritten.
- No pgTAP test for the deactivate-vs-reserve lock (reviewed, not reproduced).

## Redesign

Stages: [x] Step 0 preflight · [x] D1 design system, shell, auth, settings · [x] D2 student screens ·
[x] D3 menu photo feature · [x] D4 canteen/admin screens, polish. Commit bodies use `Refs: redesign-Dn`.

### Baseline before any redesign change (2026-10-29)

| gate | result |
|---|---|
| `npm run typecheck` | PASS |
| `npm run lint` | PASS |
| `npm test` | PASS, 281 tests in 22 suites |
| `npm run test:db` | PASS, 274 pgTAP tests in 9 files |
| `npm run test:integration` | PASS, 32 tests in 7 suites (see note) |
| `npm run web:build` | PASS |
| `npm run e2e` | PASS, 10 tests (2.5 min) |

Note: the first integration run failed 10 Edge Function tests with HTTP 503 because the local stack had
been started without its edge runtime container. After `npx supabase stop && npx supabase start` all 32
passed. Not a code regression; if it recurs, check `docker ps` for `supabase_edge_runtime_*`.

Tooling: `.claude/commands/desgin-check.md` renamed to `design-check.md`; `/resume` now also reads
DESIGN.md; `/commit-msgs` writes `Refs: redesign-Dn` for redesign stages.

### D3: menu-owned photos (2026-10-29) — done, waiting for commit

**Built**

- SPEC §3, §6, §7B and §11 were updated first.
- Migration `20261102000100_menu_photos.sql`:
  - `menu_items.photo_path` and `menu_items.description`, with CHECKs (own canteen folder; at most
    200 characters, clean text) and column grants;
  - a backfill from each item's latest listing photo;
  - `create_listing` without a photo parameter: it snapshots the menu photo, and the menu
    description is the editable default;
  - storage allows `<canteen>/menu/`, and a referenced object can no longer be deleted, renamed or
    overwritten.
- `generate-listing-draft` accepts `menu/` paths; every check is unchanged.
- **Menu screen:** 56 px thumbnails, an inline active switch, and "Tambah menu" opening a Sheet
  (photo first with Replace and Remove, "Isi dari foto", name, price, category, description,
  active). Nothing is saved until Save.
- **Create listing:** no upload. It shows the item's photo, prefills the description, and has a live
  "Hemat X%" preview and a sticky Publish bar.
- `npm run seed:photos` (local only; `supabase/seed-images/`).

**Verified:** see the final verification below (D3 and D4 were closed together).

### D4: canteen and admin screens, brand, polish (2026-10-29) — done, waiting for commit

**Built**

- **Dashboard:** StatTiles, incoming orders, and offers with thumbnails, a stock meter and a
  countdown.
- **Daily log:** thumbnails, −/+ number fields, a leftover chip, and a sticky Save bar with the
  unsaved count.
- **Confirm pickup:** a large code field, an error box, and a success card with a check animation.
- **Predictions:** cards with View-based bars, a discount badge, and the simulated and
  low-confidence notes.
- **Admin impact:** StatTiles and per-canteen bars.
- **Brand mark:** a leaf on a plate (`assets/brand/*.svg`, rendered by
  `scripts/generate-brand-assets.sh`) for the icon, adaptive icon, splash and favicon. iOS uses the
  PNG icon.
- **Docs:** README.md and docs/DEMO.md (new), plus docs/SETUP.md (§0 seed photos and the stack
  restart, §2a the menu-photo migration and deploy order, §5c the smoke test) and docs/UAT.md
  (C2, C5, C7, C8).

**Final verification (real output seen, after all D3/D4 fixes)**

| gate | result |
|---|---|
| `npm run typecheck` | PASS |
| `npm run lint` | PASS |
| `npm test` | PASS, 401 tests in 31 suites (D2: 383) |
| `npm run test:db` | PASS, 309 pgTAP tests in 10 files (new `010_menu_photos`: 35) |
| `npm run test:integration` | PASS, 32 tests (Storage API delete/move of referenced photos, the snapshot copy, foreign `menu/` upload) |
| `npm run check:functions` | PASS |
| `npm run web:build` | PASS; `dist/` has no service-role, `sk-or-` or OpenRouter key strings (one supabase-js library prefix check only) |
| `npm run e2e` | PASS, 10 tests: the photo is dropped in the menu form, the offer is created with no upload ("Hemat 43%"), the student sees the real photo, reserve, confirm and impact |

**Not run, by owner instruction:** `npm run shots`, the design-reviewer and /design-check for D3/D4
(the owner reviews the UI personally).

**Reviews**

- security (D3): every invariant passes after the fixes. Rename and overwrite of referenced
  objects are now blocked as well, with behavioural Storage API tests. Accepted risks are in
  DECISIONS.
- spec-guardian (D3/D4): the three must-fix items (positional daily-log rows, SETUP §5c, PROGRESS)
  and the smaller ones are fixed; the magic-number lint is recorded as deferred.
- `npm audit --omit=dev` (report only): 3 high and 11 low, all transitive through the Expo CLI and
  config chain, Zod (memory use with oversized constrained collections) and deepmerge. Fixing them
  needs dependency bumps; left for the owner to decide.

**Known limitations**

- Photos that were replaced, removed or uploaded only for the AI become orphans in storage
  (accepted for the demo).
- A canteen racing its own delete against create_listing can leave a listing without its object
  (the student sees the placeholder).
- The shared description blacklist misses a few invisible code points; see DECISIONS for which.
- Magic numbers are not lint-enforced yet.
- After `supabase db reset` the local edge runtime container can stop; restart the stack.
- Playwright's Chromium had to be reinstalled during this run because the cache was removed.

**Manual steps for you (outside the repo)**

1. Push the new migration to the hosted project (docs/SETUP.md §2 and §2a).
2. Redeploy the `generate-listing-draft` Edge Function (§5c) so it accepts `menu/` photo paths.
3. Redeploy the web app on Vercel. Do this together with steps 1 and 2: an old build calls
   create_listing with the removed photo parameter.
4. Optional: add real food photos (local demo: `supabase/seed-images/` + `npm run seed:photos`;
   hosted: upload them in the app's Menu form).
5. Fix the typo in your own uncommitted edit of `supabase/demo/hosted-demo.sql` line 97
   (`student1@dem1o.test`).

### D2: student screens (2026-10-29) — done, waiting for commit

**Built**

- **Home** (`src/features/listings/StudentHomeScreen.tsx`):
  - a greeting and a hero card with saved portions and rupiah;
  - canteen filter chips;
  - a responsive grid of 1 to 3 columns of photo-first `ListingCard`s, each with a discount badge,
    countdown pill, PriceTag and stock meter;
  - skeleton loading, empty ("Belum ada penawaran hari ini") and error states;
  - pull to refresh on native.
- **Listing detail** (`ListingDetailScreen.tsx`):
  - a hero photo (4:3 on phones, 16:10 on desktop) or the category placeholder;
  - a large PriceTag and a savings callout;
  - a pickup card with the deadline, countdown and stock meter;
  - the description;
  - a sticky reserve bar (Stepper plus Reserve button with the total) that becomes the pickup ticket
    on success.
- **My orders:** Active and History sections of ticket cards with the large code, Copy, a countdown
  and confirmed cancel.
- **My impact:** count-up portions and rupiah on the hero card, a leaf visual, the orders StatTile and
  a short cheer.
- **New ui pieces:**
  - `CountUp`;
  - `StockMeter` (pulses when Realtime changes the stock);
  - Stepper options for custom button names and value testIDs.
- The listings query also reads the menu category (for placeholder icons).

**Verified (real output seen)**

- `npx tsc --noEmit` PASS · `npm run lint` PASS.
- `npm test` PASS: 383 tests in 30 suites. `student-redesign.test.tsx` covers:
  - PriceTag maths: whole-percent rounding down from integer IDR, no badge without a saving;
  - the no-photo fallback, both with no path and when no signed URL can be made;
  - the ListingCard content and sold-out state;
  - grid columns and the active/history split.
- `ui-logic` covers the countdown urgency thresholds (29:59 is urgent, 30:00 is not). The reserve,
  order-card and impact suites pass with their existing assertions; the impact suite now waits for the
  count-up.
- `npm run web:build` PASS · `npm run e2e` PASS, 10 tests (2.6 min): the rescue flow runs through the
  new Home, detail reserve bar, Orders ticket and Impact count-up; the layout audit covers every
  student screen at 375 and 1280 (overflow, names, 44px targets, sidebar or tab bar).
- Reviews: the security, i18n and spec-guardian subagents were not run for D2 (UI-only stage; the
  owner reviews it). The i18n parity test in `npm test` passes.
- Not run, by owner instruction: `npm run shots`, the design-reviewer and /design-check. Not rerun:
  test:db and test:integration, because nothing under `supabase/` changed.

**Known limitations**

- No 360px overflow check was run (the owner reviews the UI); layouts use wrapping rows and `minWidth: 0`.
- The success ticket shows in the sticky footer, which can be tall on short phones (it scrolls with
  the page content area above it).
- The duplicate feature `PriceTag`/`CountdownText` were removed in D4.

### D1: design system, shell, auth, settings (2026-10-29) — done, waiting for commit

**Built**

- `src/theme/`:
  - `tokens.ts` holds the DESIGN.md §3 colours for light and dark, the spacing, radius and type scale,
    elevation, motion, opacity, and layout values (1120 content, 640 form, 480 auth, 1024 breakpoint,
    240 sidebar).
  - `ThemeProvider` offers System/Light/Dark, saved as `app.theme`.
  - `makeStyles` and `useTheme`; `ThemeScope` is used by the gallery.
  - Plus Jakarta Sans is loaded with the splash screen held until it, the language and the theme are
    ready, so the first frame never shows the wrong theme.
  - On web the provider sets theme-color, the page background and the focus-ring colour.
  - `app.json` now has `userInterfaceStyle: automatic` and the brand theme-color.
- `src/components/ui/`:
  - Controls: Button, IconButton, Chip, Badge, Card, TextField, Switch, SegmentedControl, Stepper.
  - States and feedback: Toast, Skeleton/SkeletonCard, EmptyState/ErrorState/Loading, Sheet.
  - Food and data: PhotoThumb (no-photo placeholder), CountdownPill, PriceTag, StatTile.
  - Layout and brand: HeroCard, Wordmark, ScreenHeader, Screen, TabBar, Sidebar.
  - The single `Icon` wraps Lucide (`@react-native-vector-icons/lucide`).
  - Press and entrance animations are skipped under reduced motion.
- Every existing screen was migrated to themed styles, so dark mode works everywhere; the screens
  themselves are redesigned in D2 to D4.
- Shell:
  - a bottom tab bar with a pill below 1024px, and a sidebar with language and theme controls at
    1024px and up;
  - listing detail, create listing and predictions are hidden tabs (same URLs), so the navigation
    stays visible, and `FreshOnFocus` mounts them fresh on each visit;
  - each route sets its own browser tab title.
- The auth screens use one centred card with a hero header. Settings has a profile card, language and
  theme SegmentedControls, and sign-out.
- `/dev/gallery` shows every component in light and dark. It works in development and in the shots
  build only.
- `npm run shots` writes design-shots/ at 390 and 1280, light and dark, plus English and a keyboard
  focus check.

**Verified (real output seen)**

- `npm run typecheck` PASS · `npm run lint` PASS.
- `npm test` PASS: 373 tests in 29 suites (281 at baseline). New suites:
  - `theme-contrast`: every pair DESIGN.md §3 lists, plus the pairs the components actually use.
  - `no-raw-styles`: no hex, rgb or font names outside src/theme.
  - `theme-persistence`.
  - `ui-components`: Button, TextField, Switch, EmptyState, ErrorState.
  - `ui-logic`: the countdown 30-minute threshold and Stepper bounds.
  - `hidden-routes`.
  - `dev-gallery-guard`.
  - Extra router-guard cases.
- `npm run test:db` PASS: 274 pgTAP tests in 9 files. Nothing under `supabase/` changed.
- `npm run test:integration`:
  - PASS, 32/32, in the qa-verifier run during the phase close.
  - The final rerun had 10 failures, all Edge Function HTTP 503, because the local
    `supabase_edge_runtime_*` container had stopped. That is an environment issue, not a regression.
- `npm run web:build` PASS. The production bundle compiles the gallery flag to false.
- `npm run e2e` PASS: 10 tests, including the layout audit (now 1120 cap plus a sidebar / tab bar
  check) and the keyboard focus-ring test.
- `npm run shots`: 26/26 in the design-check run; the final rerun was stopped by the user.
- Reviews:
  - design-reviewer: three passes, ending with no high or medium D1 findings.
  - security: no blocking issues. Guard tests and the e2e-prepare output allowlist were added.
  - i18n: parity is fine. Five unused keys were removed and three strings were translated.
  - spec-guardian: a stale-state regression in hidden routes was fixed and tested; the smaller gaps
    were fixed or recorded in DECISIONS.md.

**Known limitations**

- The magic-number lint (spacing, size and opacity literals) is enforced only from D4 on. The feature
  screens still contain some literal values until D2 to D4.
- The "focus ring never clipped" check is a screenshot plus a computed outline style, not a geometry
  check.
- `EXPO_PUBLIC_DEV_GALLERY` is a third public variable (not a secret). The owner kept it, and CLAUDE.md
  rule 2 now allows it.
- The Jest worker force-exit warning is still there (known since Phase 6).
- The local edge runtime container can stop after `supabase db reset`. If integration tests return
  503, run `npx supabase stop && npx supabase start`.

**Manual steps for you**

- Run `npm run shots` and `npm run test:integration` yourself (restart the stack first if the
  Edge Functions return 503).
- Never set `EXPO_PUBLIC_DEV_GALLERY` on Vercel.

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
- (Resolved in Phase 2) Students read their pickup code through the `get_my_orders` RPC.
- Hosted password policy relies on the dashboard step in docs/SETUP.md §3.
- Storage DELETE policy is not SQL-testable (Supabase blocks direct deletes); covered later via the API.
- `npm audit` reports 8 advisories in transitive dev/tooling deps (report-only; reviewed in Phase 7).

**Manual steps for the user**

- The folder is not a git repository yet: run `git init` before the Phase 1 commits.
- To run the app locally: `cp .env.example .env` and fill in the values from `npx supabase status`
  (Claude is not allowed to write `.env`).
- Hosted setup (Supabase project, `db push`, auth settings, roles, Vercel env vars) is in docs/SETUP.md;
  nothing remote has been done.

### Phase 2: Reservations (2026-10-29) — done

**Built**

- Migrations `20261029000100_reservations.sql` and `20261029000200_reservation_guards.sql`:
  - `reserve_listing` (one transaction, guarded UPDATE, DB-generated 8-char CSPRNG pickup code, 3 portions
    per order, 3 active orders, plus abuse throttles: 10 orders/24 h, 5 cancels/24 h, pause after 3
    no-shows/7 days), `cancel_order` (owner only, stock returned exactly once), `create_listing` (canteen
    only, ownership, price, quantity, 10 min–24 h deadline, cleaned text, photo must exist, max 50 active
    listings), `get_my_orders` (only path to a pickup code; live orders first).
  - `private.expire_overdue` + pg_cron job `expire-overdue` every minute (pure SQL): expires overdue orders,
    returns stock once, expires overdue listings. Verified running locally (`cron.job_run_details`: succeeded).
  - Order and listing status machines as triggers; stable error codes with hints; EXECUTE revoked from
    PUBLIC/anon and granted to `authenticated`; Realtime publication on `listings` only.
- Student UI: Stack + `(tabs)` (Home, Orders, Settings) + `listing/[id]`. Home with canteen filter, live
  countdown, stock, discount badge and simulated badge; Detail with signed-URL photo, prices, Jakarta
  date/time, Reserve panel (quantity stepper capped by 3 and stock, double-tap safe, translated errors,
  success with the pickup code); My orders with status, large grouped pickup code + copy, cancel with
  confirmation. Loading, empty and error states on every screen. Realtime stock on Home and Detail with
  channel cleanup; Detail also polls every 30 s.
- Helpers: `src/lib/format.ts` (IDR, Asia/Jakarta time, countdown, discount %, code grouping),
  `src/lib/rpcErrors.ts` (code + hint -> i18n key). English plural keys.
- Seed: 5 active simulated listings across both canteens.
- `npm run typecheck` now regenerates typed routes first (`expo customize tsconfig.json`).

**Verified (real output seen)**

- `npm run typecheck` PASS · `npm run lint` PASS · prettier check PASS
- `npm test` PASS: 9 suites, 70 tests (format/countdown/error mapping, Reserve panel states incl. limits,
  busy state, double tap, language switch; OrderCard code/copy/cancel; rendered router incl. detail route)
- `npm run test:db` PASS: 4 files, 175 pgTAP tests (every RPC, all illegal order and listing transitions,
  expiry with fixtures and no sleeps, throttles with hints, text/photo rules, grants, publication)
- `npm run test:integration` PASS: 7 tests, stable over 3 runs (10-way race for the last portion -> exactly
  one success and 9 INSUFFICIENT_STOCK, stock 0; oversell race; same-student limit race; parallel cancel
  returns stock once)
- `npm run web:build` PASS
- Browser (local static build + local stack): Home lists seeded offers; stock changed in the DB updated on
  screen live (6 -> 4, no reload); detail -> reserve last portion -> code shown, stock "Habis"; My orders ->
  cancel -> "Dibatalkan" and stock back to 1 in the DB; 4th active order shows the translated limit
  message; invalid listing id shows "not found"; phone width checked.
- Reviews: security (no Critical/High; Medium + Lows fixed in the guards migration), i18n (all findings
  fixed), spec-guardian (gaps fixed). Secret grep of repo and dist/: clean.

**Known limitations**

- Seeded listings expire a few hours after `db reset` (documented in docs/SETUP.md).
- Cancellation cap uses the order creation time as a proxy (no cancellation timestamp column).
- Supabase does not RLS-filter Realtime DELETE events (primary key only); listing deletes are rare.
- Canteen screens (create listing UI, confirm pickup, dashboard) come in Phase 3.

**Manual steps for the user**

- None new for local use. Hosted: pushing migrations now also enables pg_cron and schedules the expiry job
  (see docs/SETUP.md §2 if the extension must be enabled in the dashboard first).

### Phase 3: Canteen tools (2026-10-30) — done

**Built**

- Migrations `20261030000100_canteen_tools.sql` and `20261030000200_canteen_guards.sql`:
  - `upsert_daily_logs` (the only write path to `daily_logs`: Jakarta today or up to 7 days back, ≤ 200
    entries, ≤ 64 KB, integers ≥ 0, sold ≤ produced, no duplicates, own items only; clears `is_simulated` on
    edit), `confirm_pickup` (code compared in the DB, normalised; `INVALID_CODE` for wrong or other-canteen
    codes, `ALREADY_PICKED_UP`, `DEADLINE_PASSED`, `INVALID_STATUS`), `get_canteen_today_summary`.
  - Menu items: no hard delete, column-limited updates, text CHECK. Storage INSERT/UPDATE require
    `<canteen>/<name>.<jpg|jpeg|png|webp>`.
- Canteen UI: Stack + `(tabs)` — Dashboard (today summary tiles, incoming orders without codes, active offers
  with draft/simulated labels, Realtime on own listings + 30 s polling), Daily log (two numeric fields per
  item, Enter moves to the next field and saves on the last, live leftover, prefilled with today's values,
  one batch save, "Offer N leftover" shortcut), Confirm pickup (one field, uppercase/space/dash-insensitive,
  amount due, cashier-specific errors, ready for the next code), Menu (add/edit/deactivate), Create listing
  (menu chips, quantity prefilled from today's leftover, discount with % hint, quick deadlines or WIB clock
  time, optional title/description/photo).
- ImageDropzone: `ImageDropzone.web.tsx` (DOM drop zone + keyboard/click file chooser, no capture),
  `ImageDropzone.tsx` (expo-image-picker library only; HEIC accepted and converted), shared validation,
  resize to ≤ 1280 px and JPEG re-encode (EXIF dropped), preview + remove, upload to `<canteen>/<uuid>.jpg`,
  cleanup if listing creation fails. `expo-image-picker` plugin with camera and microphone permissions off.

**Verified (real output seen)**

- `npm run typecheck` PASS · `npm run lint` PASS · prettier check PASS
- `npm test` PASS: 139 tests in the `unit` and new `web` projects (daily-log math/validation and form,
  listing form schema and Jakarta deadline helpers, menu form, confirm flow incl. every error, native
  dropzone incl. HEIC/missing MIME/pixel limit, web dropzone with real DOM drop and keyboard events)
- `npm run test:db` PASS: 6 files, 233 pgTAP tests (confirm_pickup: wrong canteen, expired, overdue, already
  picked up, wrong/malformed code, students; upsert rules and RPC-only writes; summary scoping; cross-canteen
  RLS for daily_logs/menu_items/listings/orders; storage name rule; simulated flag cleared on edit)
- `npm run test:integration` PASS: 10 tests (log -> upload photo -> create listing -> student reserves ->
  canteen B gets INVALID_CODE -> canteen A confirms lowercase/dashed code -> second confirm
  ALREADY_PICKED_UP; storage cross-canteen write/read/delete blocked; > 2 MiB and non-image MIME rejected)
- `npm run web:build` PASS
- Browser (local static build + local stack): dashboard summary; daily log keyboard flow, sold > made
  error, save, "offer leftover" prefill; dropping a text file and an 11 MB file show translated errors; a
  2400×1800 JPEG with an injected EXIF segment became a 1280×960 JPEG with no EXIF, and the stored object
  (downloaded as a student) has none; publish; a student reservation appeared on the dashboard live;
  confirming a mixed-case dashed code shows the amount due; confirming again shows "already picked up";
  menu add/validation; phone width (all five tab labels fit).
- Reviews: security (Medium: direct `daily_logs` writes — fixed; Lows fixed except a confirm throttle,
  documented in DECISIONS), i18n (all findings fixed), spec-guardian (gaps fixed). Secret grep: clean.

**Known limitations**

- No failed-attempt throttle on `confirm_pickup` (see DECISIONS for the risk estimate).
- Native EXIF stripping relies on expo-image-manipulator re-encoding; verified on web only.
- Pickups refresh the dashboard by 30 s polling (orders are not published to Realtime by design).

**Manual steps for the user**

- None new for local use. Native builds pick up the `expo-image-picker` plugin settings automatically.

### Phase 4: Surplus predictor (2026-10-31) — done

**Built**

- `supabase/functions/_shared/prediction/baseline.ts`: pure TS implementation of SPEC §7A (same-weekday window
  of 4, fallback to all logs below 3 samples, `null` with no logs, ceil(mean sold), tiers 20/30/40/50 with
  documented boundaries), deterministic. Imported unchanged by Jest and by the Edge Function.
- `_shared/prediction/handler.ts` + `predict-surplus/index.ts` (Deno.serve): verify_jwt + in-handler user and
  canteen-role check, byte-capped JSON body with Zod strict schema, default target = tomorrow in Asia/Jakarta,
  RLS-scoped reads with paging past PostgREST's 1000-row cap, server-side idempotent upsert on
  (menu_item_id, target_date, model_version), 20 s request deadline, CORS allowlist via `ALLOWED_ORIGINS`.
- Migration `20261031000100_predictions.sql`: API users can only read predictions (own canteen/admin); CHECKs
  bound values (tiers, samples, model version, target window); stored rows can't be re-keyed.
- Predictions screen (Dashboard > "Prediksi besok"): estimated leftover, suggested production, suggested
  discount, sample count and fallback note, low-data caution, "not enough data", simulated badge, recalculate;
  "use the suggested discount" opens Create offer with the price prefilled (never published automatically).

**Verified (real output seen)**

- `npm run typecheck` PASS · `npm run lint` PASS · prettier check PASS · `npm run check:functions` PASS
  (`deno check` + `deno lint` of the function and shared modules)
- `npm test` PASS: 196 tests in the `unit`, `web` and new `functions` projects (baseline fixtures: same-weekday
  window, exactly-3 boundary, < 3 fallback, no data, outliers, zero production, tier boundaries 10/25/40%,
  rounding, determinism; handler: 401/403 for missing/invalid token, student, admin, canteen without
  canteen; body schema, content type, byte cap on a chunked body, impossible dates; stored rows; screen states)
- `npm run test:db` PASS: 7 files, 250 pgTAP tests (predictions: read scoping, no API writes, CHECKs, no re-key)
- `npm run test:integration` PASS: 15 tests against the real function (401, 403 for student/admin, 400,
  reproducible and idempotent results, scoping; > 1000 log rows give the same result as the baseline over all logs)
- `npm run web:build` PASS
- Browser: canteen dashboard -> predictions for tomorrow (Jakarta date, "3,75" decimals, simulated badges) ->
  "use suggested discount" prefilled Rp 12.600 (30% of Rp 18.000) with a note; nothing published.
- Reviews: security (no Critical/High; body limit, forgeable stored predictions and the 1000-row truncation bug
  fixed), i18n (all findings fixed), spec-guardian (gaps fixed; two interpretations listed below for the user).

**Known limitations / open questions**

- Interpretations to confirm (DECISIONS.md, Phase 4): suggested production uses the same sample set as the
  leftover (all logs in the fallback case); "all logs" means the last 12 weeks; the discount tiers are fixed
  (canteens adjust the prefilled price instead).
- No rate limit on predict-surplus (not an AI call; cached 5 min in the app).
- `npm test` caps Jest at 2 workers: the default (one per core) ran out of memory on a 7 GB machine.

**Manual steps for the user**

- Deploy the function and set `ALLOWED_ORIGINS` (docs/SETUP.md §5b; required since Phase 5, see below).
- Local: after changing `supabase/functions/_shared`, restart the stack so the edge runtime reloads it.

### Phase 5: AI photo-to-listing, impact, feature freeze (2026-11-01) — done

**Built**

- OpenRouter docs checked (chat completions, image input as a base64 data URL, `openrouter/free`, errors and
  429 behaviour); verified facts and the request shape are in DECISIONS.md.
- Edge Function `generate-listing-draft` (`_shared/ai/listingDraft.ts` + `generate-listing-draft/index.ts`):
  - Checks: verify_jwt plus its own user and canteen-role check, a strict 1 KB body, and a photo path that must
    be in the caller's canteen folder.
  - The photo is downloaded with the user's own client, so storage RLS applies. The size is checked before
    the bytes are copied, and the type is sniffed from the bytes.
  - The AI daily limit is atomic: `public.consume_ai_quota`, migration `20261101000200_ai_quota.sql`,
    service role only.
  - OpenRouter calls have a 25 s timeout and are retried once on transient errors only (a 429 is not
    retried). The response read is capped at 64 KiB.
  - Model output: strict Zod with caps; control and bidi characters stripped. Drafts containing links,
    domains, e-mail addresses, phone numbers or food-safety/quality words are rejected.
  - Stable error codes with hints. Nothing is logged.
- `_shared/http.ts` is now shared by both functions. CORS fails closed on a hosted project when
  `ALLOWED_ORIGINS` is unset.
- Create offer:
  - After a photo is added, "Isi dari foto (AI)" shows loading, then fills the editable title and
    description (an empty AI description never wipes typed text).
  - An unsaved category suggestion is shown, with a note that the AI can be wrong, nothing is published
    automatically, and the AI does not judge food safety.
  - Every failure shows a translated error and the manual form keeps working.
  - Publish and the photo picker are disabled while a draft is being generated. The photo is uploaded once
    and reused at publish.
- Impact, migration `20261101000100_impact.sql`:
  - `get_my_impact` and `get_campus_impact` are security invoker. The campus RPC is admin only
    (`NOT_ALLOWED` for anyone else).
  - Both use the price snapshots on picked-up orders.
  - New student "Dampak" tab and an admin campus dashboard (totals plus per-canteen rows with correct
    English plurals).

**Verified (real output seen)**

- `npm run typecheck` PASS · `npm run lint` PASS · `npm run check:functions` PASS (deno check of both
  functions + deno lint).
- prettier: all project files pass. It warns only on `assets/expo.icon/icon.json`, an untouched scaffold
  asset that is not part of any gate.
- `npm test` PASS: 265 tests in 20 suites (unit, web, functions). New tests:
  - Function, with a mocked OpenRouter: valid output; malformed JSON; extra or missing keys; oversized fields;
    links, domains, e-mails, phone numbers and safety claims; injection-like output (cleaned and returned only
    as a draft).
  - Function, failures and retries: a timeout (a deadline signal on each attempt) gets one retry; a 429 is
    not retried; in-body errors are retried only when transient; an oversized response is refused; no key
    means no call and no quota used.
  - Function, auth and limits: 401/403 cases, the photo-folder check, the daily limit, photo hints, and no
    logging.
  - CORS fail-closed.
  - Draft panel: success, every error, upload failure, double tap. The client's limit number matches
    `AI_DAILY_LIMIT`.
  - Real Create offer screen: publishing works after an AI failure and reuses the single upload; a draft
    fills the fields but nothing is published before Publish is pressed.
  - Impact screens: fixture numbers, singular/plural rows, refusal message.
- `npm run test:db` PASS: 9 files, 274 pgTAP tests.
  - Impact: each student sees only their own numbers; staff and students get `NOT_ALLOWED` from the campus
    RPC; anon has no execute; the functions are security invoker; snapshots stay fixed after a menu price
    change. Fixture numbers: S1 3 / Rp 22.000 / 2, S2 3 / Rp 24.000 / 1, per canteen A 5 / 40.000 / 2,
    B 1 / 6.000 / 1, C zeros.
  - AI quota: only the service role may take slots; the limit holds and older days don't count; a refused
    call records nothing.
- `npm run test:integration` PASS: 20 tests.
  - The real function on the local stack: 401 anon, 403 student, 403 for another canteen's photo, 400 path
    traversal, `PHOTO_MISSING`.
  - With a real upload and no key, the function returns `AI_UNAVAILABLE`, and `create_listing` with the same
    photo still succeeds.
  - Quota: 20 parallel claims give exactly 10 slots; a signed-in user cannot call the quota RPC.
- `npm run web:build` PASS.
- Acceptance grep of the fresh `dist/` found none of: OPENROUTER, openrouter.ai, SERVICE_ROLE, service_role,
  SUPABASE_DB_URL, JWT_SECRET, `sk-or-`, JWTs. `sb_secret_` occurs only in supabase-js's own key-prefix check,
  with no value after it. No OpenRouter or service-role references in `app/` or `src/`.
- Browser, before the review fixes: with no local key, the AI panel shows "Layanan AI sedang tidak tersedia"
  and the fallback note; manual publish reused the one uploaded photo; a real reserve and pickup moved
  student and admin impact to 2 / Rp 16.000 / 1.
- Reviews:
  - Security: two Mediums fixed (non-atomic daily limit; retry wasting quota). Low items fixed: output
    filter, response and download size caps, CORS fail-closed. EXIF on direct uploads and inactive canteens
    accepted and documented.
  - i18n: plurals, wording, gateway 401 mapping and photo hints fixed.
  - Spec-guardian: screen-level fallback test, timeout signal test and the quota test against the real DB
    added; draft overwrite and Publish-during-AI fixed.

**Feature freeze.** No new features from here on. Phases 6–7 only harden, test, document and prepare the demo.

**Known gaps (at freeze)**

- AI step:
  - A photo uploaded for an AI draft stays in the canteen's private folder if the form is left without
    publishing (no cleanup job).
  - No live OpenRouter call has been tested: there is no key locally, so only mocked replies and the real
    no-key path were exercised. Free models vary in quality and availability.
  - The content filter can reject harmless drafts (e.g. "segar"); the canteen then types the text.
  - The client has no timeout of its own; the worst case is about 50 s of spinner.
  - EXIF is stripped only by the client re-encode. Inactive canteens can still request drafts.
- Impact: the screens show no simulated-data badge (orders on simulated listings count). The admin role has
  only the impact dashboard, with no account overview.
- Carried over:
  - no failed-attempt throttle on `confirm_pickup`; no rate limit on predict-surplus;
  - Realtime DELETE events are not RLS-filtered;
  - the cancellation cap uses order creation time;
  - native EXIF stripping is verified on web only;
  - `npm audit` dev-dependency advisories, reviewed in Phase 7.

**Manual steps for the user**

- Hosted: push the two new migrations (docs/SETUP.md §2). Set the `OPENROUTER_API_KEY` and, optionally,
  `OPENROUTER_MODEL` secrets. Deploy `generate-listing-draft`. **Set `ALLOWED_ORIGINS`**, now required for
  browsers to call either function. See docs/SETUP.md §5b and §5c.
- Local AI testing: put the key in `supabase/functions/.env` and serve the functions with that env file
  (docs/SETUP.md §5c). After adding a function or changing `_shared`, restart the stack.

### Phase 6: Hardening, E2E, UAT prep (2026-11-02) — done

**Built (no new features)**

- E2E with Playwright 1.64.1, run by `npm run e2e`:
  - `scripts/e2e-prepare.mjs` builds `dist-e2e/` against the local stack only.
  - Global setup resets the local DB, after refusing any non-local stack.
  - `rescue-flow.spec.ts`: log production → offer with a photo **dropped** on the dropzone → student
    reserves 2 → cashier types the code in lowercase → impact 2 / Rp 14.000 / 1.
  - `layout-a11y.spec.ts`: every route of every role, including listing detail and not-found, at 375 and
    1280 px. Checks: no sideways scroll, named controls, 44 px targets, 720 px content cap. Plus a
    keyboard-only sign-in that checks the focus ring.
- Bug bash fixes:
  - Touch targets: chips were 40 px.
  - Visible 3 px keyboard focus ring (web).
  - "Setelan" replaces "Pengaturan" everywhere, so five tabs fit at 375 px and the spoken name matches the
    label.
  - Confirm-code placeholder reads "mis. ABCD 2345".
  - Every screen's error view shows the mapped message.
  - Wording: deadline term unified, rolling-window limits phrased accurately, unused keys removed.
- Resilience:
  - Requests time out: 30 s (database/auth), 120 s (storage), with per-call budgets for Edge Functions
    (predictions 30 s, AI draft 60 s).
  - Offline banner (web); slow-loading hint after 8 s.
  - Actions fail fast offline (`networkMode: 'always'`).
  - Ref-based double-tap guards on reserve, confirm and publish.
  - After a connection drop, reserve and publish refresh the data and say "check before retrying"; publish
    keeps the photo.
  - No optimistic UI.
  - Session expiry: "Sesi kamu sudah berakhir" on sign-in. The cache is cleared on sign-out and on an
    account change.
- Security: `tests/integration/security-negative.test.ts` attacks the real HTTP API with signed-in clients,
  with positive controls and exact error reasons:
  - role/canteen escalation by a student, through sign-up metadata, and by staff;
  - students calling canteen/admin RPCs and writing tables directly;
  - cross-tenant orders, pickup codes, daily logs and AI usage; anon refused (42501);
  - expired deadline for reserve and confirm; replayed code; cancel after pickup;
  - uploads: oversized, non-image, another canteen's folder, student;
  - functions with no token, the anon key, a forged token, or a signed-out token.

  Also added: `.vercelignore`, and a recommendation to set JWT expiry to 900 s (SETUP §3).
- Model comparison (`npm run eval:predictor`): a walk-forward test over the last 14 days of the seed.
  Baseline MAE 1.675 vs recency-weighted weekday average 1.619 (3.3% lower, better on 4 of 7 items). That
  misses the rule fixed in advance (≥ 10% lower MAE and a majority of items), so the **baseline is kept**.
  All data is simulated (DECISIONS.md).
- `docs/UAT.md`: student, canteen and admin cases (steps, expected on-screen text, P/F/? column) and a
  feedback form. `npm run demo:reset` resets local demo data (local only).

**Verified (real output seen)**

- `npm run typecheck` PASS · `npm run lint` PASS · `npm run check:functions` PASS.
- prettier: all files pass except the untouched scaffold asset `assets/expo.icon/icon.json` (not a gate).
- `npm test` PASS: 279 tests in 22 suites. New: resilience (timeout, expired-session mapping, offline
  banner, slow hint, session-expired notice on its own and after a normal sign-out); evaluator (no peeking,
  trend case, adoption rule); confirm Enter+tap double press; settings label.
- `npm run test:db` PASS: 9 files, 274 pgTAP tests.
- `npm run test:integration` PASS: 32 tests in 7 suites (12 new in security-negative).
- `npm run web:build` PASS. The `dist/` grep found no OpenRouter, service-role, DB URL, JWT secret, `sk-or-`
  or JWT strings, and no local stack URL.
- `npm run e2e` PASS headless: 10 tests (1.9 min). **Run twice in a row, both passed**, so it is
  deterministic and re-runnable.
- Visual pass: screenshots of every screen at 375 and 1280 px were reviewed. The 40 px chips and the
  truncated settings tab were fixed. Focus ring confirmed in the browser (3 px #1B5E9E on keyboard focus).
- Reviews:
  - security: **no Critical/High**. Fixed: one Medium (negative tests could pass falsely) and the Lows
    (write timeouts, cache keyed to the user, fetch wrapper URL/signal, global-setup check,
    `.vercelignore`). Content-type sniffing in storage and the token window are accepted and documented.
  - i18n: all findings fixed.
  - spec-guardian: all gaps fixed (real drop event; listing detail and not-found audited; keyboard/focus
    test; confirm double-tap test; UAT cases C6, C12, S7–S9, S11 and the hosted line corrected; evaluator
    pages past 1000 rows).

**Known limitations**

- Not automated:
  - real screen-reader checks (UAT S12);
  - colour contrast measurement (theme pairs estimated ≥ 4.5:1);
  - error/empty/offline variants in the layout audit.
- The offline banner is web only (no NetInfo on native; requests still time out).
- No idempotency key: a write that times out may have succeeded. The app says to check first, and the
  3-order limit, stock and one-time codes bound any duplicates.
- A signed-out token works against PostgREST until it expires (shorten JWT expiry on hosted).
- The predictor comparison uses simulated data only. Rerun on real logs.
- Phase 5 gaps carried over (orphan AI photo, no live OpenRouter test, confirm_pickup throttle, etc.).

**Manual steps for the user**

- Once: `npx playwright install chromium` (downloads Playwright's Chromium, about 120 MB).
- Before `npm run e2e`: the local stack must be running (`npx supabase start`).
- Before a demo or UAT session: `npm run demo:reset`.
- Hosted (recommended): JWT expiry 900 s (docs/SETUP.md §3).

**Follow-up fixes (2026-10-29, after the Phase 6 close)**

- Sign-in/sign-up rate-limit messages now say how long to wait: 5 minutes for attempts, 60 minutes for
  confirmation e-mails, per network. Unit-tested in id and en.
- Hosted demo data: `supabase/demo/hosted-demo.sql` (docs/SETUP.md §4b) gives the deployed app the same demo
  accounts and data, with a password you choose. `npm run demo:reset` stays local-only. Tested end to end on
  the local stack.
- Manual step for you: run the script in the hosted project's SQL Editor after setting your password.
- Verified: typecheck, lint PASS; `npm test` 281/281 on two consecutive full runs. One earlier full run had
  a single timeout (5 s) in `resilience.test.tsx` › session expiry, and that run also reported a
  force-exited worker. The file passes in 1.6 s in isolation (3/3). Known flaky under memory pressure; the
  root cause is not found yet. `test:db` 274/274 PASS. `web:build` PASS.

## Isi dari foto: menu photo draft (2026-11-28)

- [x] Optional Gemini Flash helper on the Tambah/Ubah menu form, under the photo field. The canteen
  presses **Isi dari foto**; the Edge Function returns a draft of `name`, `description` and `category`
  only. Price, shelf life, active state and the photo are never touched, nothing is saved or published,
  and the manual form keeps working after any failure.
- [x] `supabase/migrations/20261126000100_ai_menu_draft.sql` restores `ai_usage` + `consume_ai_quota`
  (kind `menu_draft`, service-role only, RLS with no policies, per-user advisory lock, Asia/Jakarta day,
  10 calls per staff account). pgTAP: `016_ai_menu_draft.test.sql` (20 assertions).
- [x] `supabase/functions/_shared/ai/menuDraft.ts`: prompt (image + UI language only), Interactions API
  request (`gemini-3.8-flash`, `store: false`, `thinking_level: low`, JSON schema), strict parse
  (80/200/24 caps, no unknown keys, control/bidi/zero-width stripped, links, e-mail, long digit runs and
  food-safety claims rejected), 25 s timeout with one retry on network/408/5xx only, no retry on 429.
- [x] `supabase/functions/generate-menu-draft/index.ts`: JWT + canteen role + active canteen, path must be
  `<own canteen>/menu/<file>`, caller-JWT storage download, quota before the model call, `GEMINI_API_KEY`
  and `GEMINI_MODEL` as function secrets only.
- [x] Client: `src/features/canteen/aiDraft.ts` (invoke + Zod re-validation + code/hint mapping),
  `MenuAiPanel.tsx` (button, loading/ready/error, overwrite dialog, category-not-matched notice) and
  `MenuFormScreen.tsx` (one upload shared by the draft and Save, reset when the photo changes,
  `matchCategoryId` in `menuForm.ts` never creates a category).
- [x] i18n in both languages: `aiDraft.*` (id/en canteen) and `errors.AI_*`,
  `errors.LIMIT_REACHED_AI_DAILY`, `errors.INVALID_INPUT_PHOTO_TOO_LARGE|PHOTO_TYPE`.

**Verified (real output seen)**

- `npm run typecheck` PASS · `npm run check:functions` PASS (deno check, 14 files).
- `npm run lint`: only the two stale pre-existing files `tests/unit/menu-form.test.tsx` and
  `tests/unit/theme-persistence.test.tsx` fail, because they import `MenuFormSheet` / `ThemeToggle`, which
  the redesign removed. They are untouched by this change and were already failing before it.
- `npm run test:backend` PASS: functions 109/109 (58 new in `tests/functions/menu-draft.test.ts`),
  i18n parity 4/4, integration 45/45 (5 new in `tests/integration/menu-draft.test.ts`).
- `npm run test:db` PASS: 15 files, 560 pgTAP tests.
- `npm run web:build` PASS ("Exported: dist").
- `npx supabase db reset` applied all 25 migrations and the seed cleanly; `npm run db:types` regenerated
  `src/lib/database.types.ts` (`ai_usage`, `consume_ai_quota`, the quantile columns).

**Known limitations**

- No `GEMINI_API_KEY` is configured locally, so the live model path is exercised only by the mocked
  function tests; the integration test asserts the graceful 503 and that the menu can still be saved.
- The free tier may use submitted content to improve Google products (DECISIONS.md, 2026-11-26). Only the
  photo and the UI language are sent.
- A photo uploaded for a draft and then abandoned stays in storage (the same accepted orphan as before);
  storage objects referenced by listings are never deleted.
