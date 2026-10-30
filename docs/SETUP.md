# Setup (manual steps for the project owner)

Claude never runs remote Supabase commands, git commits, or deploys. Every step below is run by you.
This file is extended in later phases (Edge Functions, secrets, pg_cron) and finalised in Phase 7.

## 0. Local development

Requirements: Node 20+ (tested on Node 26), npm, Docker running.

```bash
npm install
```

```bash
npx supabase start
```

```bash
npx supabase db reset
```

`db reset` applies `supabase/migrations/` and the **local-only** `supabase/seed.sql` (demo accounts below).

Create a local `.env` from the example and fill in the values printed by `npx supabase status`
(`API URL` and `anon key`):

```bash
cp .env.example .env
```

Then run the web app:

```bash
npx expo start --web
```

Seeded listings have deadlines relative to the reset time (20 min to 4 h), so run `npm run demo:reset`
(a local-only wrapper around `npx supabase db reset` that prints the demo accounts) before a demo or a UAT
session (docs/UAT.md).

End-to-end tests (needs the local stack running; downloads Playwright's Chromium once):

```bash
npx playwright install chromium
```

```bash
npm run e2e
```

Local demo accounts (seed only, password `DemoPass123!`): `student1@demo.test`, `student2@demo.test`,
`kantin-a@canteen.test` (Kantin Demo A), `kantin-b@canteen.test` (Kantin Demo B), `admin@demo.test`.

Optional real food photos for the local demo: put files named after the menu items in
`supabase/seed-images/` (see the README there), then run the following after every `demo:reset`.
It is local only and downloads nothing:

```bash
npm run seed:photos
```

If the Edge Function integration tests return HTTP 503 after a `db reset`, the local edge runtime
container stopped; restart the stack:

```bash
npx supabase stop
```

```bash
npx supabase start
```

## 1. Create the hosted Supabase project

1. Create a project at https://supabase.com/dashboard (region close to Jakarta, e.g. Singapore).
2. Note the **Project ref**, **Project URL**, and the **anon (or publishable) key** from
   Project Settings > API. Never copy the service-role/secret key into the app or Vercel.

## 2. Link and push migrations

```bash
npx supabase login
```

```bash
npx supabase link --project-ref <your-project-ref>
```

```bash
npx supabase db push
```

`db push` applies migrations only. The Phase 2 migration enables `pg_cron` and schedules the
`expire-overdue` job; if the push fails on `create extension pg_cron`, enable **pg_cron** under
Database > Extensions (or Integrations > Cron) in the dashboard and push again. **Do not** run `supabase/seed.sql` against the hosted project
(it creates demo accounts with a published password). For demo accounts on the hosted project, see §4b.

### 2a. Redesign migration: menu photos (`20261102000100_menu_photos.sql`)

The push above also applies this migration. It:

- adds `menu_items.photo_path` and `menu_items.description`;
- copies each menu item's most recent listing photo into its menu photo;
- changes `create_listing`: there is no photo parameter any more, because the photo comes from
  the menu item;
- allows uploads to `<canteen_id>/menu/`, and blocks deleting a photo that a listing or menu item
  still uses.

Deploy order:

1. push the migration;
2. redeploy the `generate-listing-draft` Edge Function (§5c), which now accepts `menu/` paths;
3. redeploy the web app.

An old web build calls `create_listing` with `p_photo_path` and would fail between steps 1 and 3,
so do them together.

## 3. Auth settings (dashboard)

Authentication > Sign In / Providers > Email:

- Turn **off** "Confirm email" for the demo (users can sign in immediately after sign-up). Before any real
  use, turn it **on**: without it, throwaway accounts can reserve stock (the database throttles each account,
  but not the number of accounts).
- Authentication > Policies (or Providers > Email): set minimum password length to **8** (the app enforces 8
  client-side; the server must too) and enable **Secure password change**.
- Recommended: set the access token (JWT) expiry to **900** seconds (Project Settings > JWT, or
  Authentication > Sessions, depending on the dashboard version). After sign-out, an already-issued token
  keeps working against the database API until it expires; a shorter expiry shortens that window. The app
  refreshes tokens automatically.

Authentication > URL Configuration:

- **Site URL**: your Vercel production URL, e.g. `https://<your-app>.vercel.app`
- **Redirect URLs**: add the same URL (and preview URLs if you use them, e.g. `https://*-<team>.vercel.app`).

## 4. Create the first admin, then canteens from the app

Roles are never self-selected. Only the **first admin** is made by hand; every canteen and its single
shared login is then created by that admin in the app (Kantin > + Tambah kantin). There is no
forgot-password flow and no email service is needed: nothing in the app sends email, and an admin resets a
canteen's password.

First admin: sign up in the app with your own email (you become a student), then run in
Dashboard > SQL Editor (a privileged role, so the protection trigger allows it):

```sql
update public.profiles
set role = 'admin', canteen_id = null
where id = (select id from auth.users where email = 'admin@example.com');
```

Canteen accounts sign in with an **ID login** (for example `kantin-a`); the app appends the internal
domain `canteen.test` (src/config/auth.ts and the Edge Functions use the same constant). A canteen account
must have a `canteen_id`, other roles must not (a database constraint), and a canteen has at most one account.

### 4a. Redesign v2: migration and admin Edge Functions (you run these)

1. Push the migration `20261103000100_admin.sql` with `npx supabase db push` (adds `canteens.login_id`, the
   audit log, the admin RPCs, `preview_pickup` and the inactive-canteen rules). Existing canteens get a login
   id derived from their name.
2. Deploy these five Edge Functions, each with `npx supabase functions deploy <name>`: `admin-create-canteen`,
   `admin-reset-canteen-password`, `admin-set-canteen-active`, `predict-surplus`, `generate-listing-draft`.
   The service-role key is injected by the platform; do not set it as a secret. `ALLOWED_ORIGINS` must
   include your Vercel URL, as for the other functions.
3. **Test the canteen ID login on the HOSTED project.** `canteen.test` works on the local stack but is
   untested on hosted Auth, which may reject reserved or non-resolving domains. After deploying: sign in as the
   admin, add a test canteen with an ID login and a generated password, then sign in with that ID login. If
   creation fails (AUTH_CREATE_FAILED) or the login is rejected, change `CANTEEN_LOGIN_DOMAIN` in
   `src/config/auth.ts` and `supabase/functions/_shared/admin/common.ts` (a Jest test keeps them equal) to a
   domain you control, redeploy, and recreate the canteen.
4. Known limit: after a password reset an already-issued access token stays valid until it expires (set the JWT
   expiry to 900 seconds, section 3); refresh tokens die at once. After a deactivation the database rejects the
   account immediately.

## 4b. Demo data on the hosted project (optional, for demos and UAT)

`npm run demo:reset` only resets the **local** database. For demo accounts on your deployed app, use
`supabase/demo/hosted-demo.sql` instead. Never use `supabase/seed.sql` on the hosted project: its password
is public.

1. Open `supabase/demo/hosted-demo.sql` and copy its contents.
2. Dashboard > SQL Editor > New query, then paste.
3. On the line marked `CHANGE ME`, replace `CHANGE-ME-to-your-own-password` with a password of your own
   (12+ characters). The script refuses to run until you do.
4. Press **Run**. The result shows "Demo data ready: 5 accounts, 2 canteens, 7 menu items, 5 offers."
5. Sign in on your web app with `student1@demo.test`, `student2@demo.test`, `kantin-a@canteen.test`,
   `kantin-b@canteen.test` or `admin@demo.test` and the password you chose.

It creates Kantin Demo A and B with their menus and 28 days of simulated logs (shown with the
"Data simulasi" badge), five offers that expire 20 minutes to 4 hours after the run, and the five accounts.
The canteen accounts get their canteen and the admin gets the admin role.

**Before each demo, run the same script again.** It closes the old demo offers (their orders and impact
stay), adds five fresh ones, fills in missing logs up to yesterday, and sets the password again. Nothing is
duplicated. Everything runs in one block, so if a check fails nothing changes.

Anyone who knows that password can sign in to your public site as these accounts, including **admin**.
Don't reuse a personal password, and don't save the edited query with the password in it. To remove the demo
accounts after the course, delete them under Authentication > Users.

## 5. Vercel project

1. Import the Git repository in Vercel. `vercel.json` sets the build command
   (`npx expo export --platform web`), the output directory (`dist`) and the SPA rewrite.
2. Project Settings > Environment Variables (Production and Preview):
   - `EXPO_PUBLIC_SUPABASE_URL` = Project URL
   - `EXPO_PUBLIC_SUPABASE_ANON_KEY` = anon (or publishable) key
   These are the only variables the web app needs. Never add server secrets with an `EXPO_PUBLIC_` prefix.
3. Deploy, then open the site, refresh a deep link such as `/sign-in`, and sign up a test student.

## 5b. Edge Function: predict-surplus

The canteen "Prediksi besok" screen calls this function. It needs no secrets of your own: Supabase gives
every function `SUPABASE_URL`, `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` automatically. The
service-role key stays on the server; the function uses it only to store the predictions it computed.

1. Deploy it (after `npx supabase link`, see §2):
   ```bash
   npx supabase functions deploy predict-surplus
   ```
   `supabase/config.toml` sets `verify_jwt = true` for it, so the platform rejects calls without a JWT. The
   function also checks the user and the canteen role itself.
2. **Required:** list the websites that may call the functions (comma-separated, no trailing slash):
   ```bash
   npx supabase secrets set ALLOWED_ORIGINS=https://<your-app>.vercel.app
   ```
   Without it, a hosted project sends no CORS allow header, so the browser blocks every call ("Prediksi
   besok" and "Isi dari foto" then fail with a network error). Only the local stack allows any origin.
3. If your project uses the new API keys and you disabled the legacy JWT-based keys, check in the dashboard
   (Edge Functions > predict-surplus > Details) that JWT verification still applies. The function's own
   `auth.getUser` check applies either way.
4. Smoke test: sign in as a canteen account, open Dasbor > "Prediksi besok". With no daily logs yet, every
   item shows "Belum cukup data"; after a few days of logs, numbers appear.

Local development: `npx supabase start` serves functions too. After changing files in
`supabase/functions/_shared`, restart it (`npx supabase stop`, then `npx supabase start`), because the edge
runtime caches imported modules. `npm run check:functions` type-checks and lints the function with Deno
(install Deno 2 to run it).

## 5c. Edge Function: generate-listing-draft (AI photo-to-listing)

1. Create an API key at https://openrouter.ai (Keys). Free models work with the free router. Never put the
   key in `.env`, Vercel, or anything starting with `EXPO_PUBLIC_`.
2. Store it as a Supabase function secret, plus the model (optional; default `openrouter/free`):
   ```bash
   npx supabase secrets set OPENROUTER_API_KEY=<your-openrouter-key>
   ```
   ```bash
   npx supabase secrets set OPENROUTER_MODEL=openrouter/free
   ```
   To pin a specific vision model, set `OPENROUTER_MODEL` to its id (for example one ending in `:free`).
3. Deploy:
   ```bash
   npx supabase functions deploy generate-listing-draft
   ```
   `ALLOWED_ORIGINS` (§5b) applies to this function too.
4. Smoke test: as canteen staff, open **Menu** → "Ubah" (or "Tambah menu"), add a photo, and press
   "Isi dari foto (AI)". A draft fills the name, category and description; nothing is saved until you
   press "Simpan perubahan" (or "Tambah"). Without a key the button shows "Layanan AI sedang tidak
   tersedia" and the form still saves by hand. Create offer has no photo upload: it uses the menu photo.

Data note: free models may be run by providers that log or train on inputs. The function sends only the
photo and the UI language (no names, emails or ids); don't use photos that show people or private notes.
Each staff account can request 10 drafts per day (`AI_DAILY_LIMIT` in
`supabase/functions/_shared/ai/listingDraft.ts`).

Local development: put `OPENROUTER_API_KEY=...` in `supabase/functions/.env` (gitignored; create it yourself)
and serve the functions with it:
```bash
npx supabase functions serve --env-file supabase/functions/.env
```
Without a key, the AI step fails gracefully ("Layanan AI sedang tidak tersedia") and the form still works.

## 6. Smoke test after deploy

- Open `/sign-up`, create a student account, confirm you land on the student home.
- Switch the language in Settings and reload: the choice persists.
- Sign in with a canteen account (after step 4) and confirm you land on the canteen dashboard.
- As canteen staff, open "Prediksi besok" and confirm the screen loads (see §5b).
