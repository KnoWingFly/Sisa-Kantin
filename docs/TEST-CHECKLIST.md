# Test checklist: all features (student, canteen, admin)

Run on 2026-11-03 against the local Supabase stack (`npx supabase start`), commit `acc077c` plus the
fixes below (B1 to B3, all gates re-run and green).

Legend: ✅ pass · ❌ bug found · ⚠️ test is out of date (app is right, test is wrong) · ⬜ not tested
(UI only, check by hand)

How tested: **Auto** = existing suite (`test:db`, `test:integration`, `functions`) · **Probe** = a
rolled-back SQL script that signs in as each role and calls the real RPCs (123 cases, nothing left in the
database) · **Manual** = needs a person in the browser. Every Probe case is now also a permanent pgTAP check in
`supabase/tests/database/012_followup_rpcs.test.sql` (112 checks), so they run with `npm run test:db`.

## 1. Quality gates

| Gate | Before | After fixes |
|---|---|---|
| `npm run typecheck` | ❌ parse error (B1) | ✅ |
| `npm run lint` | ❌ 4 errors, 1 warning (B2) | ✅ 0 problems |
| `npm run web:build` | ❌ (B1) | ✅ `Exported: dist` |
| i18n parity | ✅ 4/4 | ✅ 4/4 |
| Function unit tests | ⚠️ 48/49 (B3) | ✅ 49/49 |
| pgTAP (`npm run test:db`) | ⚠️ 7/10 files, 259 checks ran (B3) | ✅ 11/11 files, 491/491 (twice in a row) |
| Integration (`npm run test:integration`) | ⚠️ 37/39 (B3) | ✅ 39/39 |
| `npm run test:backend` | ❌ | ✅ (49 + 4 + 39) |

## 2. Bugs and problems found

| ID | Severity | Where | Problem | Status |
|---|---|---|---|---|
| B1 | **High** | `src/features/canteen/PredictionsScreen.tsx:1` | Commit `acc077c` pasted a `git add …` shell line into line 1. The file did not parse, so typecheck, lint and the web build all failed (the canteen app could not be built). | **Fixed** (line 1 restored to the original import) |
| B2 | Medium | `BottomSheet.tsx:93,97`, `ResetPasswordScreen.tsx:41`, `PickupHistory.tsx:107`, `FadeIn.tsx:56` | Lint fails on React purity/immutability rules: `Date.now()` during render, `setState` directly in an effect, a Reanimated shared value written in a gesture callback, and missing effect dependencies. The app still runs, but the lint gate is red. | **Fixed**: shared values use `.get()`/`.set()`, "today" in Riwayat uses the fetch time, the reset link is checked when the screen's state is created, effect dependencies completed |
| B3 | Medium | `supabase/tests/database/003,004,010`, `tests/functions/predict-handler.test.ts`, `tests/integration/predict-surplus.test.ts`, `predict-paging.test.ts` | Tests were not updated after Follow-up 2: `create_listing` now takes `cooked_at` / `consume_by` (and a check constraint), and the predictor is `stat-v2`. About 120 reservation, reservation-guard and photo pgTAP checks **do not run at all** because the files stop at the first call. | **Fixed**: new signature in the grant checks, a past cook time for the overdue fixture, the 24-hour case given a valid shelf life, Realtime check allows own-row `notifications` (added on purpose in Follow-up 2; no codes in params), predictor tests expect `stat-v2` |
| B4 | Medium | Tests | 17 RPCs had no automated test: search, bookmarks, Favorit, the bookmark notification, categories, `update_listing`, `remove_listing`, Penawaran lists, pickup history, `delete_menu_item`, notifications inbox, `admin_canteen_sales`. All passed in the probe (sections 3 to 5), but nothing protects them from regressions. | **Fixed**: `012_followup_rpcs.test.sql`, 112 pgTAP checks |
| B5 | Low | `docs/UAT.md` | Out of date: still describes the AI photo feature (C7, C8, "The AI only drafts text"), canteen chips on Home, and no search, Favorit, Penawaran tab or categories. | Open |

No business-rule bug was found in the database: every happy and sad path below behaved as the spec says.

## 3. Student

| ID | Feature | Case | Type | Expected | Result | How |
|---|---|---|---|---|---|---|
| S01 | Sign up | New account with any email | Happy | Becomes `student` | ✅ | Auto |
| S02 | Sign up | Metadata asks for `admin` / `canteen` | Sad | Still `student` | ✅ | Auto |
| S03 | Search | Canteen name, case-insensitive | Happy | Matching canteens | ✅ | Probe |
| S04 | Search | Menu name | Happy | Canteen returned with matched menus | ✅ | Probe |
| S05 | Search | Canteens with open offers listed first | Happy | Open first, then A to Z | ✅ | Probe |
| S06 | Search | Favorit filter | Happy | Only canteens with bookmarked menus | ✅ | Probe |
| S07 | Search | 61 characters | Sad | `INVALID_INPUT` (QUERY_TOO_LONG) | ✅ | Probe |
| S08 | Search | `%` and `_` typed | Sad | Treated as text, not wildcards | ✅ | Probe |
| S09 | Search | No match / limit 100 | Sad | Empty / `INVALID_INPUT` | ✅ | Probe |
| S10 | Canteen detail | Semua menu with heart state | Happy | `is_bookmarked` correct | ✅ | Probe |
| S11 | Canteen detail | Unknown or deactivated canteen | Sad | `CANTEEN_NOT_FOUND` | ✅ | Probe |
| S12 | Bookmark | Toggle on, off, on | Happy | true, false, true | ✅ | Probe |
| S13 | Bookmark | Unknown menu | Sad | `NOT_FOUND` | ✅ | Probe |
| S14 | Bookmark | Direct table insert (bypass RPC) | Sad | Permission denied | ✅ | Probe |
| S15 | Bookmark | Other student reads my bookmarks | Sad | 0 rows | ✅ | Probe |
| S16 | Favorit | Bookmarked menu listed; hidden after canteen deactivated | Both | Shown, then hidden | ✅ | Probe |
| S17 | Notification | New offer of a bookmarked menu | Happy | Exactly 1 `bookmarked_menu_listed`; none for non-bookmarkers | ✅ | Probe |
| S18 | Reserve | 2 portions | Happy | 8-char code from the safe alphabet, stock −2 | ✅ | Probe |
| S19 | Reserve | 0 or 4 portions | Sad | `INVALID_QUANTITY` / `LIMIT_REACHED` | ✅ | Probe |
| S20 | Reserve | 4th open order | Sad | `LIMIT_REACHED` | ✅ | Probe + Auto |
| S21 | Reserve | Parallel requests for the last portion | Sad | Exactly one wins, no oversell | ✅ | Auto |
| S22 | Reserve | After the deadline / on a removed offer | Sad | `LISTING_CLOSED` | ✅ | Probe + Auto |
| S23 | Cancel | Cancel own order | Happy | Cancelled, stock returned | ✅ | Probe |
| S24 | Cancel | Cancel twice / in parallel | Sad | `INVALID_STATUS`, stock returned once | ✅ | Probe + Auto |
| S25 | Cancel | Another student's order | Sad | `NOT_ALLOWED` | ✅ | Probe |
| S26 | My orders | List and privacy | Both | Own orders only | ✅ | Probe |
| S27 | Expiry | Deadline passes | Happy | `expired`, stock back once, `order_expired` notification | ✅ | Probe |
| S28 | Notifications | `listing_changed`, `pickup_confirmed`, `order_cancelled_by_canteen`, `canteen_deactivated` | Happy | Each arrives once | ✅ | Probe |
| S29 | Notifications | Unread count, mark all read | Happy | Count drops to 0 | ✅ | Probe |
| S30 | Notifications | Mark another user's notifications | Sad | 0 updated | ✅ | Probe |
| S31 | Impact | After pickup | Happy | Portions 2, Rp 16.000 saved | ✅ | Probe |
| S32 | Security | Make self admin / join a canteen | Sad | Permission denied | ✅ | Probe + Auto |
| S33 | Security | Call canteen or admin RPCs | Sad | `NOT_ALLOWED` / `NOT_ADMIN` | ✅ | Probe + Auto |
| S34 | Lupa kata sandi, /reset-password, /auth-confirmed | Email flow | Both | Never reveals whether an account exists | ⬜ | Manual |
| S35 | UI | QR on ticket, countdown, chips, light/dark, id/en, phone and desktop width | Happy | Matches design | ⬜ | Manual |

## 4. Canteen staff

| ID | Feature | Case | Type | Expected | Result | How |
|---|---|---|---|---|---|---|
| C01 | Daily log | Log production and sales | Happy | Saved, leftover computed | ✅ | Auto |
| C02 | Daily log | Read other canteens' logs | Sad | Only own canteen | ✅ | Auto |
| C03 | Categories | Add custom category | Happy | Created | ✅ | Probe |
| C04 | Categories | Duplicate (other case), 1 char, 25 chars | Sad | `CATEGORY_EXISTS` / `CATEGORY_NAME_INVALID` | ✅ | Probe |
| C05 | Categories | 13th custom category | Sad | `CATEGORY_LIMIT` | ✅ | Probe |
| C06 | Categories | Delete default / another canteen's | Sad | `CATEGORY_DEFAULT_LOCKED` / `CATEGORY_NOT_FOUND` | ✅ | Probe |
| C07 | Categories | Delete unused custom | Happy | Deleted | ✅ | Probe |
| C08 | Menu | Delete menu with an active offer | Sad | `MENU_HAS_ACTIVE_LISTING` | ✅ | Probe |
| C09 | Photos | Upload to own folder | Happy | Stored | ✅ | Auto |
| C10 | Photos | Oversized, non-image, other canteen's folder | Sad | Rejected | ✅ | Auto |
| C11 | Buat penawaran | Valid offer | Happy | Created, title and photo copied from the menu | ✅ | Probe + Auto |
| C12 | Buat penawaran | Price ≥ normal, quantity 0 | Sad | `INVALID_PRICE` / `INVALID_QUANTITY` | ✅ | Probe |
| C13 | Buat penawaran | Deadline past, < 10 min, after "Habiskan sebelum" | Sad | `DEADLINE_PASSED` / `INVALID_INPUT` | ✅ | Probe |
| C14 | Buat penawaran | Another canteen's menu | Sad | `NOT_ALLOWED` | ✅ | Probe |
| C15 | Penawaran | Aktif list shows it; bad filter | Both | Listed / `INVALID_INPUT` | ✅ | Probe |
| C16 | Penawaran | Edit price and portions | Happy | Saved, reserved portions kept, students notified | ✅ | Probe |
| C17 | Penawaran | Portions below reserved, price ≥ normal | Sad | `INVALID_QUANTITY` / `INVALID_PRICE` | ✅ | Probe |
| C18 | Penawaran | Remove offer with no orders | Happy | `deleted` | ✅ | Probe |
| C19 | Penawaran | Remove offer with orders | Happy | `cancelled`, in Riwayat, orders cancelled and notified | ✅ | Probe |
| C20 | Penawaran | Another canteen edits or removes | Sad | `NOT_ALLOWED` | ✅ | Probe |
| C21 | Kode | Preview with lowercase and a trailing space | Happy | Correct total (Rp 24.000) | ✅ | Probe |
| C22 | Kode | Confirm | Happy | Picked up, Catatan `picked_up` updated, in Riwayat | ✅ | Probe + Auto |
| C23 | Kode | Confirm twice | Sad | `ALREADY_PICKED_UP` | ✅ | Probe + Auto |
| C24 | Kode | Wrong code / another canteen's code | Sad | `INVALID_CODE` (no data leaked) | ✅ | Probe |
| C25 | Kode | Overdue order | Sad | Rejected | ✅ | Auto |
| C26 | Notifications | `new_reservation` | Happy | Arrives | ✅ | Probe |
| C27 | Prediksi | Tomorrow per menu, own canteen only, reproducible | Happy | Stored once per day | ✅ | Auto |
| C28 | Prediksi | No token / student / admin / bad body | Sad | Rejected | ✅ | Auto |
| C29 | Security | Change own role or canteen | Sad | Permission denied | ✅ | Probe + Auto |
| C30 | Deactivated canteen | Create an offer | Sad | `NOT_ALLOWED` | ✅ | Probe |
| C31 | UI | QR scan on native, Catatan steppers, Penawaran sheet, desktop sidebar | Happy | Matches design | ⬜ | Manual |

## 5. Admin

| ID | Feature | Case | Type | Expected | Result | How |
|---|---|---|---|---|---|---|
| A01 | Tambah kantin | Create canteen and login (generated or chosen password) | Happy | Created, password shown once and never echoed | ✅ | Auto |
| A02 | Tambah kantin | Duplicate login id, weak password, bad input | Sad | Rejected, no orphan rows | ✅ | Auto |
| A03 | Tambah kantin | Auth user creation fails | Sad | Canteen cleaned up | ✅ | Auto |
| A04 | Ubah kantin | Edit name and location | Happy | Saved and audited | ✅ | Probe |
| A05 | Ubah kantin | Empty name / unknown canteen | Sad | `VALIDATION_ERROR` / `CANTEEN_NOT_FOUND` | ✅ | Probe |
| A06 | Nonaktifkan | Deactivate | Happy | Offers closed, orders cancelled, stock back once, students notified, audit row, login blocked | ✅ | Probe + Auto |
| A07 | Nonaktifkan | Student view afterwards | Happy | Hidden in search, menu, offers and Favorit | ✅ | Probe |
| A08 | Aktifkan | Reactivate | Happy | Active, offers stay closed, login restored | ✅ | Probe + Auto |
| A09 | Reset kata sandi | Reset | Happy | Old password stops working, new one works | ✅ | Auto |
| A10 | Reset kata sandi | Weak password, unknown canteen, non-admin | Sad | Rejected | ✅ | Auto |
| A11 | Riwayat perubahan | History list | Happy | Entries shown | ✅ | Probe |
| A12 | Penjualan | 7d sales include picked-up order | Happy | Rp 24.000 counted | ✅ | Probe |
| A13 | Penjualan | Bad period / unknown canteen | Sad | `VALIDATION_ERROR` / `CANTEEN_NOT_FOUND` | ✅ | Probe |
| A14 | Dasbor | Campus impact (week); bad period | Both | Rows / `INVALID_INPUT` | ✅ | Probe |
| A15 | Access | Student or canteen calls admin RPCs and functions | Sad | `NOT_ADMIN` / 403 | ✅ | Probe + Auto |
| A16 | UI | Panels, dialogs, desktop layout, `/admin` as a student redirects | Both | Matches design | ⬜ | Manual |

## 6. Not covered here

- UI, component, e2e and screenshot tests were not run (project rule for the redesign run). The owner checks
  the ⬜ rows by hand.
- The 50-active-offers limit was not filled up. (The pickup reminder, its once-only rule, the 30-day
  notification cleanup and the 50-bookmark limit are now covered in `012`.)
