# UMN Canteen Leftovers (Sisa Makanan Kantin UMN): Spec

## 1. Product
An app where UMN canteens list leftover food at a discount and students reserve it for pickup before a deadline. AI predicts tomorrow's leftovers and helps create listings from a photo. Demo/course project.

## 2. Roles
- Student: browse listings, reserve, see pickup code, history, personal impact.
- Canteen: manage menu, log daily production and sales, create listings, confirm pickup by typing the code, see predictions.
- Admin: campus impact dashboard, canteen/account overview.
Anyone can sign up (no email-domain restriction); new accounts are always students. Canteen and admin roles are assigned manually (SQL documented in docs/SETUP.md; seeded locally).

## 3. Screens
Student: Home (active listings, canteen filter, countdown, remaining stock), Listing detail (photo, normal vs discount price, quantity, reserve), My orders (pickup code as large text, status, cancel), My impact (portions saved, rupiah saved), Settings (language id/en, sign out).
Canteen: Dashboard (incoming orders, listing stock, today summary), Daily log (fast form per menu item: produced, sold), Menu items (CRUD; the add/edit form holds the item's photo upload and the AI "Isi dari foto" draft), Create listing (choose a menu item, which supplies the photo and a default description; quantity, discount price, deadline; no photo upload here), Confirm pickup (type the code), Predictions (tomorrow's production and discount suggestion), Settings.
Admin: campus impact dashboard.
Photo upload component: drag-and-drop zone + file picker on web, image picker on native. No camera or QR features anywhere.

## 4. Core flows
Rescue: canteen logs leftovers, creates listing, student reserves, student picks up and pays at the cashier (online payment out of scope), canteen enters the code to confirm.
Prevention: canteen fills daily log, system computes tomorrow's predicted leftover, canteen receives production and discount suggestions.

## 5. Order status
reserved -> picked_up | expired (deadline passed) | cancelled. Reserving decrements stock atomically in one DB transaction (guarded UPDATE, no oversell). Expired/cancelled returns stock exactly once. The pickup deadline is enforced in the DB, not only the UI. Limits: max 3 portions per order, max 3 concurrent reserved orders per student.

## 6. Data model (English names, IDR integers)
profiles(id = auth uid, display_name, role student|canteen|admin default student, canteen_id nullable, preferred_language id|en default id, created_at)
canteens(id, name, location, is_active)
menu_items(id, canteen_id, name, normal_price, category, is_active, photo_path nullable (own canteen folder, "<canteen_id>/menu/<file>"), description nullable (max 200))
daily_logs(id, menu_item_id, log_date, produced, sold, leftover = produced - sold (>=0), is_simulated, unique(menu_item_id, log_date))
listings(id, menu_item_id, canteen_id, title, description (defaults to the menu item's, editable), photo_path (snapshot copied from the menu item at creation), quantity_total, quantity_available, discount_price, pickup_deadline, status draft|active|closed|expired, created_at; 0 <= available <= total; discount_price < normal_price)
orders(id, listing_id, student_id, quantity, unit_normal_price, unit_discount_price, pickup_code unique, status, created_at, picked_up_at)
predictions(id, menu_item_id, target_date, predicted_leftover, suggested_production, suggested_discount_percent, model_version, created_at, unique(menu_item_id, target_date, model_version))
ai_usage(id, user_id, kind, created_at)  -- rate limiting
Impact: portions saved = sum(quantity) of picked_up orders; rupiah saved = sum((unit_normal_price - unit_discount_price) * quantity). Exposed via RPC or security-invoker views scoped by role.
RPCs (stable error codes): reserve_listing, cancel_order, confirm_pickup, create_listing, expire_overdue (pg_cron, pure SQL, every minute), get_my_impact, get_campus_impact.
Pickup code: 8 chars from an unambiguous alphabet (no 0/O/1/I), generated in the DB from a cryptographic source, unique.

## 7. AI
A. Surplus Predictor. Baseline in a pure TypeScript module at supabase/functions/_shared/prediction (no Deno APIs, unit-tested by Jest): predicted leftover = mean leftover for the same weekday over the last 4 occurrences; if fewer than 3 same-weekday samples, use the mean of all logs; if no logs, return null ("insufficient data"). suggested_production = ceil(mean sold for the same weekday). Discount tiers by ratio r = predicted leftover / mean produced: r < 10% -> 20%, 10-25% -> 30%, 25-40% -> 40%, > 40% -> 50% (assumption, editable by the canteen). Optional stage 2 (Phase 6): walk-forward comparison of one stronger TypeScript method against the baseline (MAE); adopt only if clearly better, otherwise keep the baseline and report honestly.
B. Photo to menu draft. In the Tambah/Ubah menu form the canteen uploads a photo (dropzone) to private storage under its own folder; Edge Function generate-listing-draft (name kept) downloads it with the user's JWT, limits size/type, calls OpenRouter (vision-capable model, JSON output), validates with Zod, and returns a DRAFT (name, category, description) that fills the form. Nothing is saved until the canteen presses Save; listings later reuse the menu item's photo. AI never judges food safety. Manual form is always available. Free models may be rate-limited, unavailable, or log prompts: configurable model id, one retry, 25 s timeout, graceful error, never send personal data.

## 8. Security and quality
See CLAUDE.md hard rules. Most valuable tests: atomic stock (parallel reservations of the last portion), order status transitions, baseline prediction, RLS isolation, role-escalation attempts.

## 9. Out of scope
Online payment, delivery, push notifications, other campuses, camera/QR scanning, email-domain restriction, native store distribution.

## 10. Phases
1 Foundation, 2 Reservations, 3 Canteen tools, 4 Baseline predictor, 5 AI photo + impact + freeze, 6 Hardening/E2E/UAT, 7 Deploy/demo/report.

## 11. Demo script (3 to 4 minutes)
Canteen logs production and sales; adds a photo to a menu item, AI drafts the name, category and description, canteen confirms and saves; canteen creates a listing from that item (photo included) and it goes live; student sees it, reserves, gets a code; canteen types the code, order completes, impact rises; show tomorrow's production suggestion. Simulated data is labelled.

## 12. Risks
Little data for prediction (labelled simulated seed data). Canteens skip logging (shortest possible form). Invalid AI output (always validate, manual fallback). Free AI model instability (configurable model, fallback).