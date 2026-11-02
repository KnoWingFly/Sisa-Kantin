# UMN Canteen Leftovers (Sisa Makanan Kantin UMN): Spec

## 1. Product
An app where UMN canteens list leftover food at a discount and students reserve it for pickup before a deadline. A statistical model (no LLM, no paid model) predicts tomorrow's leftovers. Demo/course project.

## 2. Roles
- Student: browse listings, reserve, see pickup code and its QR, history, personal impact, in-app notifications.
- Canteen: manage menu (categories, shelf life, soft delete), log daily production and sales, create, edit, cancel and delete listings (Penawaran tab), confirm pickup by typing the code or scanning the QR on native phones, see pickup history and predictions, in-app notifications.
- Admin: campus impact dashboard, canteen management (add, edit name and location, deactivate and reactivate, reset the canteen password, view history), sales per canteen and top menus (Penjualan).
Anyone can sign up with any email (no email-domain rule, no SSO); new accounts are always students. A canteen has exactly one shared login account (all its staff use it) created by an admin together with the canteen. Canteen and admin staff sign in with the one field "Email atau ID login": a value without "@" gets the internal domain appended (src/config/auth.ts, same constant in the Edge Functions). The first admin account is made manually with SQL (docs/SETUP.md). Students can reset a forgotten password by email ("Lupa kata sandi" sends a Supabase recovery link to /reset-password; the reply never reveals whether an account exists). Canteen ID logins have no mailbox, so an admin resets them. Changing a password in Akun needs the current password. The sign-up confirmation link lands on /auth-confirmed, which says the email is confirmed and to go back to the app or website.

## 3. Screens
Student: Home (active listings, canteen filter, countdown, remaining stock, "Habiskan sebelum" chip), Listing detail (photo, normal vs discount price, quantity, reserve, "Habiskan sebelum"), My orders (pickup code as large text plus a QR whose payload is exactly the code, status, cancel), Notifications (inbox), My impact (portions saved, rupiah saved), Settings (language id/en, sign out).
Canteen (six tabs: Beranda, Catatan, Penawaran, Kode, Menu, Akun): Dashboard (incoming orders, listing stock, today summary), Daily log (fast form per menu item: produced, sold), Penawaran (Aktif / Riwayat offers with counts, edit sheet, cancel or delete), Menu items (create, edit, soft delete; photo upload, category chips with custom categories, "Tahan sampai (jam)" shelf life), Create listing (choose a menu item, which supplies the photo and a default description; quantity, discount price, "Dimasak pukul" and the computed "Habiskan sebelum", deadline that may not pass it; no photo upload here), Kode (type or, on native phones, scan the QR; preview then confirm; Riwayat for today / 7 days), Predictions (tomorrow's production and discount suggestion), Notifications, Settings.
Admin: Dasbor (campus impact by period, per-canteen bars, "Perlu perhatian", "Menu paling disukai"), Penjualan (7 / 30 days / all: revenue, portions and orders per canteen, top menus; picked-up orders only), Daftar kantin, Detail kantin (Ringkasan, Akun, Riwayat perubahan), Tambah and Ubah kantin panels, Reset kata sandi, Nonaktifkan and Aktifkan dialogs, Akun admin.
Photo upload component: drag-and-drop zone + file picker on web, image picker on native; no AI processing. Camera is used only by the canteen QR scanner on native builds (expo-camera, QR only); it fills the code and previews, never confirms.

## 4. Core flows
Rescue: canteen logs leftovers, creates listing, student reserves, student picks up and pays at the cashier (online payment out of scope), canteen enters the code to confirm. Confirming pickup updates that menu item's Catatan count for the pickup's Jakarta date; pickups remain separate from staff-entered sales.
Prevention: canteen fills daily log, system computes tomorrow's predicted leftover, canteen receives production and discount suggestions.

## 5. Order status
reserved -> picked_up | expired (deadline passed) | cancelled. Reserving decrements stock atomically in one DB transaction (guarded UPDATE, no oversell). Expired/cancelled returns stock exactly once. The pickup deadline is enforced in the DB, not only the UI. Limits: max 3 portions per order, max 3 concurrent reserved orders per student.

## 6. Data model (English names, IDR integers)
profiles(id = auth uid, display_name, role student|canteen|admin default student, canteen_id nullable, preferred_language id|en default id, created_at)
canteens(id, name, location, is_active, login_id unique lowercase, created_at; login_id is not readable by API roles)
menu_items(id, canteen_id, name, normal_price, category (text, kept in step with category_id by a trigger), category_id -> menu_categories (same canteen), shelf_life_hours 1..24 default 4, is_active, deleted_at nullable (soft delete), photo_path nullable (own canteen folder, "<canteen_id>/menu/<file>"), description nullable (max 200))
menu_categories(id, canteen_id, name 2..24, slug (defaults only), is_default, created_at; unique (canteen_id, lower(name)); five defaults per canteen seeded by a trigger; at most 12 custom; defaults cannot be renamed or deleted; a custom one only when no non-deleted menu uses it)
daily_logs(id, menu_item_id, log_date, produced, sold, picked_up, leftover = max(produced - sold - picked_up, 0), is_simulated, unique(menu_item_id, log_date))
listings(id, menu_item_id, canteen_id, title, description (defaults to the menu item's, editable), photo_path (snapshot copied from the menu item at creation), quantity_total, quantity_available, discount_price, pickup_deadline, cooked_at, consume_by (cooked_at + shelf life, editable 1..24 h after cooked_at), cancelled_at, status draft|active|closed|expired, created_at; 0 <= available <= total; discount_price < normal_price; pickup_deadline <= consume_by)
orders(id, listing_id, student_id, quantity, unit_normal_price, unit_discount_price, pickup_code unique, status, created_at, picked_up_at, status_changed_at, reminder_sent_at)
predictions(id, menu_item_id, target_date, predicted_leftover, suggested_production, suggested_discount_percent, model_version (stat-v2), method, backtest_mae, created_at, unique(menu_item_id, target_date, model_version))
notifications(id, user_id, type, params jsonb (no rendered text), created_at, read_at)  -- users read their own and set read_at only; rows are written only by definer functions and triggers; deleted after 30 days (pg_cron)
admin_audit_log(id, actor_id, action canteen_created|canteen_updated|canteen_deactivated|canteen_reactivated|password_reset, canteen_id, details jsonb without secrets, created_at)  -- admins read only; written by definer functions and Edge Functions
One canteen has at most one profile with role canteen (partial unique index).
Impact: portions saved = sum(quantity) of picked_up orders; rupiah saved = sum((unit_normal_price - unit_discount_price) * quantity). Exposed via RPC or security-invoker views scoped by role.
RPCs (stable error codes): reserve_listing, cancel_order, update_listing, remove_listing ('deleted' when it never had an order, else 'cancelled': closed, reserved orders cancelled and notified, history kept), canteen_list_listings(active|history), canteen_pickup_history, delete_menu_item (MENU_HAS_ACTIVE_LISTING), canteen_categories, add_menu_category, delete_menu_category, list_notifications, unread_notification_count, mark_notifications_read, mark_all_notifications_read, admin_canteen_sales(canteen, 7d|30d|all), preview_pickup (read-only twin of confirm_pickup: same checks, returns title, quantity, total, student name, deadline), confirm_pickup, create_listing, expire_overdue (pg_cron, pure SQL, every minute), get_my_impact, get_my_weekly_impact (7 days), get_campus_impact(period week|month|all, per canteen with attention fields).
Admin RPCs (NOT_ADMIN for non-admins; CANTEEN_NOT_FOUND, VALIDATION_ERROR): admin_list_canteens, admin_get_canteen, admin_canteen_history, admin_update_canteen, admin_deactivate_canteen (closes active listings, cancels reserved orders and returns their stock once, audits), admin_activate_canteen (only sets active; listings stay closed, orders stay cancelled).
Admin Edge Functions (service role only inside them; JWT + admin role, Zod, no-store): admin-create-canteen (canteen + login account in one call, cleans up on failure), admin-reset-canteen-password, admin-set-canteen-active (RPC first, then ban or unban the login).
An inactive canteen has no staff identity: every canteen policy, RPC and Edge Function rejects it, and students never see it or its listings.
Pickup is two steps: the canteen types the code, preview_pickup shows the order, confirm_pickup completes it.
Pickup code: 8 chars from an unambiguous alphabet (no 0/O/1/I), generated in the DB from a cryptographic source, unique.

## 7. Prediction (statistical, no LLM)
A. Surplus Predictor (stat-v2, supabase/functions/_shared/prediction/statistical.ts). Per menu item, the same-weekday leftover series; candidates mean of the last 4, recency-weighted mean (0.6^age, last 8) and simple exponential smoothing (alpha 0.5), chosen by walk-forward MAE (needs at least 4 points, else the mean of the last 4); fewer than 3 same-weekday samples: mean of all logs; no data: null. Stores method and backtest_mae. The UI states the typical miss ("Rata-rata meleset sekitar X porsi") or "Perkiraan kasar", never "AI" and never a promise of accuracy. Earlier baseline-v1 rules, kept for production and discount suggestions: Baseline in a pure TypeScript module at supabase/functions/_shared/prediction (no Deno APIs, unit-tested by Jest): predicted leftover = mean leftover for the same weekday over the last 4 occurrences; if fewer than 3 same-weekday samples, use the mean of all logs; if no logs, return null ("insufficient data"). suggested_production = ceil(mean sold for the same weekday). Discount tiers by ratio r = predicted leftover / mean produced: r < 10% -> 20%, 10-25% -> 30%, 25-40% -> 40%, > 40% -> 50% (assumption, editable by the canteen). Optional stage 2 (Phase 6): walk-forward comparison of one stronger TypeScript method against the baseline (MAE); adopt only if clearly better, otherwise keep the baseline and report honestly.
B. Notifications: in-app inbox only (no push, no OS permission). Types: order_cancelled_by_canteen, listing_changed, canteen_deactivated, order_expired, pickup_confirmed, pickup_reminder (15 minutes before the deadline, pg_cron every 5 minutes, once per order) for students; new_reservation, order_cancelled_by_student for canteens. Rendered from type + params with i18n in both languages.

## 8. Security and quality
See CLAUDE.md hard rules. Most valuable tests: atomic stock (parallel reservations of the last portion), order status transitions, baseline prediction, RLS isolation, role-escalation attempts.

## 9. Out of scope
Online payment, delivery, push notifications, LLM features, other campuses, QR scanning on web/desktop, email-domain restriction, SSO, per-staff canteen accounts, native store distribution.

## 10. Phases
1 Foundation, 2 Reservations, 3 Canteen tools, 4 Baseline predictor, 5 Photos + impact + freeze, 6 Hardening/E2E/UAT, 7 Deploy/demo/report. Follow-up 2: AI removed, menus/categories/shelf life, Penawaran tab, Kode riwayat, stat-v2, admin sales, notifications, QR.

## 11. Demo script (3 to 4 minutes)
Canteen logs production and sales; adds a photo, category and shelf life to a menu item; creates a listing from it (photo included, "Habiskan sebelum" computed) and it goes live; student sees it, reserves, gets a code and QR; canteen edits the offer (the student is notified) and then scans or types the code, previews and confirms; impact rises; show tomorrow's statistical prediction and the admin Penjualan page. Simulated data is labelled.

## 12. Risks
Little data for prediction (labelled simulated seed data). Canteens skip logging (shortest possible form). Camera permission denied or no camera (manual entry always works). Realtime drops (refetch on focus and polling).