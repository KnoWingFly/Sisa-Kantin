# DESIGN.md: Visual and interaction system

Single source of truth for how the app looks and moves. Read it before any UI work. All values live in `src/theme/`; screens and components never hardcode colors, font names, spacing or radii.

## 1. Brand idea
"Fresh, trustworthy, campus-fast." Blue gives trust and campus identity (UMN-inspired: a dark main blue and a lighter secondary blue; official hex values are not published, so these are approximations that can be swapped in `src/theme/tokens.ts`). Warm orange is the ONLY appetite and urgency color. Food photography is the hero of every list.
Do not use the official UMN logo. Use a text wordmark "Sisa Kantin" with a small leaf/plate icon. A project logo may be added later at `assets/brand/`.

## 2. Principles
1. Photo first: listings and menu items lead with the food image.
2. Orange has one meaning: discount or time pressure. Blue is for primary actions and navigation.
3. Numbers are heroes: price, remaining stock and time left are the largest, boldest elements on a card.
4. Calm surfaces, strong hierarchy: few borders, generous spacing, one focal point per screen.
5. Motion explains, never decorates. Reduced-motion users get no movement.
6. Same quality in Indonesian and English, light and dark, phone and desktop.

## 3. Color tokens
Two themes: `light` and `dark`. Default follows the system; Settings offers System / Light / Dark, persisted. Do not use pure black or pure white backgrounds in dark mode.

| token | light | dark | use |
|---|---|---|---|
| bg | #F4F7FD | #0A1226 | app background |
| surface | #FFFFFF | #111C36 | cards, sheets |
| surfaceAlt | #E8EFFB | #192747 | chips, inputs fill, skeleton |
| border | #D3DDF0 | #26375F | decorative dividers |
| borderStrong | #6E82A8 | #6B82B5 | input borders (must be >= 3:1; light was #7A8BB0, 2.96:1 on surfaceAlt) |
| text | #0D1B36 | #EAF0FF | primary text |
| textMuted | #475779 | #A3B3D6 | secondary text |
| primary | #15479E | #7FB0FF | buttons, links, active nav |
| primaryStrong | #0B2C6B | #B9D3FF | hero backgrounds (light), emphasis (dark) |
| primarySoft | #DCE8FF | #16305F | tinted backgrounds |
| onPrimary | #FFFFFF | #08142B | text on primary |
| accent | #C2410C | #FF8A4C | discount text, urgency text |
| accentSoft | #FFF0E5 | #3A2012 | discount badge background |
| accentBright | #F97316 | #FF8A4C | decorative fills only; text on it is #1A0B02 |
| onAccent | #FFFFFF | #1A0B02 | text on accent |
| success / successSoft | #0F7B55 / #E2F6EE | #4AD19B / #0E2E24 | picked up, saved |
| danger / dangerSoft | #C0262D / #FDE8E9 | #FF7B80 / #3A1517 | errors, cancelled |
| warning / warningSoft | #8A5300 / #FFF4D6 | #F2B24C / #3A2A0A | expiring, caution |

Hero gradient: light primaryStrong to primary; dark #0B2C6B to #15479E.
Contrast verified by script: text and textMuted on bg, surface and surfaceAlt; onPrimary on primary and primaryStrong; primary on surface and primarySoft; accent on surface; onAccent on accent; success, danger, warning on surface (light); the dark equivalents; light accent on accentSoft (4.65).
NOT yet verified: dark borderStrong, the three dark Soft backgrounds, and success/danger/warning text on their Soft backgrounds. `tests/theme-contrast.test.ts` is the authority: normal text >= 4.5:1, large text and UI borders >= 3:1. If a pair fails, change the token, never the threshold.

## 4. Typography
Font: Plus Jakarta Sans via `@expo-google-fonts/plus-jakarta-sans` (verify the package exists; fallback Inter), weights 500, 600, 700, 800, loaded with `useFonts` and the splash screen held until ready (web too). Fall back to system fonts if loading fails.

| style | size/line | weight | use |
|---|---|---|---|
| display | 32/38 | 800 | hero headline, big impact numbers |
| title1 | 24/30 | 800 | screen titles |
| title2 | 20/26 | 700 | section titles |
| title3 | 17/24 | 700 | card titles |
| body | 15/22 | 500 | text |
| bodyStrong | 15/22 | 700 | emphasis |
| caption | 13/18 | 600 | metadata |
| micro | 11/14 | 700, uppercase, letterSpacing 0.4 | badges, tab labels |
| code | 34/40 | 800, letterSpacing 6, tabular numbers | pickup code |

Prices and counts use tabular numbers. Never go below 11px; body text never below 15px.

## 5. Space, shape, elevation
- Spacing scale (px): 4, 8, 12, 16, 20, 24, 32, 40, 56. Phone side gutter 16. Desktop content max width 1120, centered.
- Radii: sm 8, md 12, lg 16, xl 24, pill 999. Cards lg, buttons md, chips pill.
- Light elevation: soft two-layer shadow (0 1 2 rgba(13,27,54,0.06) and 0 8 24 rgba(13,27,54,0.06)). Dark mode uses a 1px border instead of shadows.
- Touch targets >= 44x44 (buttons 48 high).

## 6. Motion
Durations 120 / 200 / 320 ms, ease-out. Press: scale 0.98. List entrance: fade + 8px rise, staggered 40 ms, max 6 items. Skeleton shimmer on loading. Impact numbers count up once. Success states play a short check animation. Countdown pill turns accent when under 30 minutes. Built with the animation library Expo ships (react-native-reanimated); verify it works on web in the installed version. With reduced motion on: no movement, opacity changes only or nothing. Haptics on native only, if expo-haptics is installed and verified.

## 7. Iconography
One `Icon` component wraps the chosen icon package (verified at install time per current Expo docs). Outline style, 22px default, color from tokens. Navigation icons: home, ticket/receipt (orders or pickup), leaf/heart (impact), settings; canteen: grid/dashboard, clipboard (daily log), key/hash (pickup code), utensils (menu), settings.

## 8. Navigation and layout
- Phone/tablet (< 1024px): bottom tab bar, icon above label, active item shown as a primarySoft pill with primary icon and label. Safe-area aware.
- Desktop (>= 1024px): left sidebar 240px with wordmark, nav items, and language/theme controls at the bottom; content in a centered column (max 1120).
- Keyboard focus: a 2px primary ring with 2px offset, shown only for keyboard focus (focus-visible), never clipped by parent bounds. The blue clipped rectangle on the Menu tab seen in the old UI is a bug to eliminate.
- Every route sets a meaningful document title on web; web theme-color matches the theme.

## 9. Components (all in src/components/ui, all themed, all with states)
Button (primary, secondary, ghost, danger; loading; disabled), IconButton, Chip (filter, selected), Badge (discount, status), Card, PhotoThumb, ListingCard, StatTile, Stepper (large +/-), TextField (label above, helper/error text, 48 high, 2px focus ring), Switch (brand colored in both themes, thumb and track consistent), SegmentedControl (language, theme), Toast, Skeleton, EmptyState (icon in a tinted circle, title, body, action), ErrorState (retry), Sheet/Modal, ImageDropzone, CountdownPill, PriceTag (strikethrough normal price, bold discount price, "Hemat X%" badge), TabBar, Sidebar, ScreenHeader.
Every component supports light and dark, has accessibility labels, and has loading/empty/error variants where relevant.

## 10. Imagery
- Listing card photo 16:10; list thumbnails 1:1 (56px); detail hero 4:3 on phone, 16:10 on desktop. `contentFit: cover`.
- No photo: a tinted gradient with the category icon (never a broken image or blank box). Photo accessibility label = item name.
- Photos load through the existing signed-URL helper with caching; loading shows a skeleton; expired URLs refresh.
- Uploads: drag-and-drop zone on web (dashed border, icon, hint text; drag-over highlights primary; shows preview with Replace and Remove), file picker on native. No camera.

## 11. Screens
Student
- Home: greeting + a short hero card on the hero gradient with the user's saved portions and rupiah (from get_my_impact), canteen filter chips (horizontal scroll), responsive grid of ListingCards: photo, top-left discount badge ("-40%"), bottom-right CountdownPill, canteen name, title, PriceTag, a stock meter ("Sisa 3"). Skeleton, empty ("Belum ada penawaran hari ini"), error states. Pull to refresh on native.
- Listing detail: hero image, title, canteen, PriceTag, savings callout, pickup deadline with countdown; sticky bottom reserve bar with Stepper, total price and Reserve button.
- My orders: ticket-style cards: status Badge, large pickup code (code style) with Copy, countdown, listing summary, Cancel for reserved. Tabs or sections: active, history.
- My impact: display-size count-up numbers (portions, rupiah), friendly short copy, simple icon-based visual (no chart library required).
- Settings: profile card, language SegmentedControl (Bahasa Indonesia / English), theme SegmentedControl (System / Light / Dark), sign out.
Canteen
- Dashboard: 2x2 StatTiles (logged, listed, reserved, picked up), incoming orders list with status badges.
- Daily log: compact rows with item thumbnail, produced and sold Steppers, live leftover chip; sticky Save bar showing unsaved count.
- Menu: list of rows with thumbnail, name, price, category, active Switch, Edit; "Tambah menu" as a prominent button opening a form (full-screen sheet on phone, side panel or modal on desktop). Form order: photo (ImageDropzone) first with "Isi dari foto" (AI) action, then name, normal price, category, description, active.
- Create listing (Buat penawaran): choose menu item (shows its photo), quantity, discount price with live "Hemat X%" preview, deadline. NO photo upload here: the listing uses the menu item's photo.
- Confirm pickup (Kode): large single code input (uppercase, ignores spaces and dashes), clear result card with order summary; success check animation; error states by stable error code.
- Predictions: cards per menu item with predicted leftover, suggested production, suggested discount, sample-count caption, "Data simulasi" badge, "Belum cukup data" state; simple bar comparison built from View elements.
Admin
- Campus impact: StatTiles, per-canteen horizontal bars, empty state.
Auth
- Sign in and sign up on a centered card (desktop) or full screen (phone) with the hero gradient header, wordmark, clear inline errors.

## 12. Copy and tone
Indonesian first: friendly, short, polite informal ("kamu"). Examples: "Selamatkan makanan, hemat uang." / "Belum ada penawaran hari ini. Cek lagi nanti ya!" / "Pesananmu sudah siap diambil." English mirrors the tone. Error messages say what happened and what to do next. All strings stay in i18n files for both languages.

## 13. Accessibility
Contrast per section 3; labels on all controls; logical focus order; visible keyboard focus; screen-reader names for icon-only buttons; reduced-motion support; text scales with system font size without clipping; status never conveyed by color alone (icon or text too).

## 14. Do and don't
Do: reuse components; keep one focal point per screen; show real photos; keep prices large.
Don't: hardcode colors, sizes or font names in screens; use orange for ordinary buttons; stack more than two shadows; use pure black; let any element be clipped or overflow horizontally at 360px width.

## 15. Definition of design done
Tokens-only styling (enforced by test); both themes and both languages checked; screenshots at 390x844 and 1280x800 in light and dark reviewed for every screen; no horizontal overflow; no clipped focus rings; all gates green.