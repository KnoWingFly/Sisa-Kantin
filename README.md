# Sisa Kantin: UMN Canteen Leftovers

Canteens list discounted leftover food; students reserve it and pick it up before a deadline.
A statistical model (no LLM) predicts tomorrow's leftovers. The only LLM use is an
optional "Isi dari foto" helper on the canteen menu form, which drafts a menu name,
description and category from the uploaded photo (Gemini Flash through an Edge Function;
it never fills price, shelf life or active state and never saves). This is a course/demo
project (Expo for web and native, with the web app on Vercel as the main target), not a
production service.

- **Students:**
  - browse photo-first offers with a countdown and the stock left;
  - reserve up to 3 portions;
  - show a large pickup code and its QR;
  - get in-app notifications (reminders, changes, cancellations);
  - follow their impact (portions and rupiah saved).
- **Canteens:**
  - manage the menu (photo, an optional "Isi dari foto" draft, categories, shelf life, soft delete);
  - log production and sales;
  - create offers from a menu item (the photo comes with it);
  - edit, cancel or delete offers in the Penawaran tab;
  - confirm pickups by typing the code or scanning the QR (native phones);
  - see tomorrow's prediction.
- **Admins:** see campus-wide impact, manage canteens and see sales and top menus.

Indonesian is the default language, with English in Settings. There are light and dark themes
(System / Light / Dark). It works on phones (bottom tab bar) and on desktop (sidebar).

## Stack

- Expo (SDK 58), Expo Router and TypeScript (strict).
- Supabase: Postgres with RLS, Auth, private Storage, Realtime, Edge Functions and pg_cron.
- i18next, Zod and TanStack Query.
- Tests: Jest and Testing Library, pgTAP, integration tests against the local stack, and Playwright.

## Run it locally

You need Node and Docker. Install dependencies:

```bash
npm install
```

Start the local Supabase stack:

```bash
npx supabase start
```

Load the migrations and the demo seed:

```bash
npm run demo:reset
```

Copy `.env.example` to `.env` and fill in the URL and anon key from `npx supabase status`:

```bash
cp .env.example .env
```

Start the web app:

```bash
npx expo start --web
```

Demo accounts (local seed only, password `DemoPass123!`): `student1@demo.test`,
`canteen.a@demo.test`, `canteen.b@demo.test` and `admin@demo.test`.

Real food photos for the demo are optional. Put files named after the menu items in
`supabase/seed-images/` (see the README there), then run:

```bash
npm run seed:photos
```

## Quality gates

| command                    | what it checks                                                                                               |
| -------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `npm run typecheck`        | TypeScript strict                                                                                            |
| `npm run lint`             | ESLint (Expo config and React Compiler rules)                                                                |
| `npm test`                 | unit, web and Edge Function logic, including WCAG contrast from the theme tokens and the no-raw-styles guard |
| `npm run test:db`          | pgTAP: RLS, privileges, storage, RPC rules                                                                   |
| `npm run test:integration` | against the local stack, including the Edge Functions                                                        |
| `npm run web:build`        | static web export                                                                                            |
| `npm run e2e`              | Playwright: the full rescue flow plus a layout and accessibility audit                                       |
| `npm run shots`            | design screenshots, light and dark, at 390 and 1280, into `design-shots/`                                    |

## Docs

- `docs/SPEC.md`: what the app does (the source of truth).
- `DESIGN.md`: look, tokens and motion.
- `docs/SETUP.md`: manual and hosted steps (migrations, Edge Functions, Vercel).
- `docs/DEMO.md`: a 3 to 4 minute demo script.
- `docs/UAT.md`: user acceptance test cases.
- `docs/PROGRESS.md`: build state and verified results.
- `docs/DECISIONS.md`: non-obvious choices.
