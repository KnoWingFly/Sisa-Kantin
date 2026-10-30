---
name: Sisa Kantin Dark
colors:
  surface: '#0b1226'
  surface-dim: '#0b1226'
  surface-bright: '#32384e'
  surface-container-lowest: '#060d21'
  surface-container-low: '#141b2f'
  surface-container: '#181f33'
  surface-container-high: '#23293e'
  surface-container-highest: '#2d344a'
  on-surface: '#dbe1fe'
  on-surface-variant: '#c4c6d2'
  inverse-surface: '#dbe1fe'
  inverse-on-surface: '#293045'
  outline: '#8d909c'
  outline-variant: '#434751'
  surface-tint: '#afc6ff'
  primary: '#b8ccff'
  on-primary: '#002d6c'
  primary-container: '#8db0ff'
  on-primary-container: '#154189'
  inverse-primary: '#375ca5'
  secondary: '#ffb690'
  on-secondary: '#542100'
  secondary-container: '#7b3401'
  on-secondary-container: '#ffa16f'
  tertiary: '#f7c552'
  on-tertiary: '#3f2e00'
  tertiary-container: '#d9aa39'
  on-tertiary-container: '#574000'
  error: '#ffb4ab'
  on-error: '#690005'
  error-container: '#93000a'
  on-error-container: '#ffdad6'
  primary-fixed: '#d9e2ff'
  primary-fixed-dim: '#afc6ff'
  on-primary-fixed: '#001a43'
  on-primary-fixed-variant: '#1a448c'
  secondary-fixed: '#ffdbca'
  secondary-fixed-dim: '#ffb690'
  on-secondary-fixed: '#341100'
  on-secondary-fixed-variant: '#783200'
  tertiary-fixed: '#ffdf9e'
  tertiary-fixed-dim: '#f1c04d'
  on-tertiary-fixed: '#261a00'
  on-tertiary-fixed-variant: '#5b4300'
  background: '#0b1226'
  on-background: '#dbe1fe'
  surface-variant: '#2d344a'
typography:
  display-lg:
    fontFamily: Outfit
    fontSize: 3.5rem
    fontWeight: '700'
    lineHeight: 4rem
    letterSpacing: -0.02em
  display-lg-mobile:
    fontFamily: Outfit
    fontSize: 2.25rem
    fontWeight: '700'
    lineHeight: 2.75rem
    letterSpacing: -0.01em
  headline-lg:
    fontFamily: Outfit
    fontSize: 2rem
    fontWeight: '600'
    lineHeight: 2.5rem
    letterSpacing: -0.01em
  headline-lg-mobile:
    fontFamily: Outfit
    fontSize: 1.5rem
    fontWeight: '600'
    lineHeight: 2rem
    letterSpacing: -0.01em
  headline-md:
    fontFamily: Outfit
    fontSize: 1.25rem
    fontWeight: '600'
    lineHeight: 1.75rem
    letterSpacing: 0em
  body-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 1.125rem
    fontWeight: '400'
    lineHeight: 1.75rem
  body-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 1rem
    fontWeight: '400'
    lineHeight: 1.5rem
  body-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 0.875rem
    fontWeight: '400'
    lineHeight: 1.25rem
  label-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 0.875rem
    fontWeight: '600'
    lineHeight: 1.25rem
    letterSpacing: 0.01em
  label-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 0.75rem
    fontWeight: '600'
    lineHeight: 1rem
    letterSpacing: 0.02em
  price-display:
    fontFamily: Outfit
    fontSize: 1.25rem
    fontWeight: '700'
    lineHeight: 1.5rem
rounded:
  sm: 0.125rem
  DEFAULT: 0.25rem
  md: 0.375rem
  lg: 0.5rem
  xl: 0.75rem
  full: 9999px
spacing:
  gutter-desktop: 1.5rem
  gutter-mobile: 1rem
  margin-desktop: 2rem
  margin-mobile: 1rem
  space-2xs: 0.25rem
  space-xs: 0.5rem
  space-sm: 0.75rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2rem
  space-2xl: 3rem
---

## Brand & Style

This design system delivers a focused, premium dark-mode interface built specifically for food ordering and canteen surplus management. The visual tone is technical, disciplined, and utilitarian, balanced by clean geometric typography that ensures immediate clarity during high-frequency lunchtime ordering runs.

The aesthetic blends Modern Minimalist structure with subtle tonal layering:
- Deep oceanic and midnight navy surfaces form a low-strain visual baseline.
- Crisp ice-blue accents provide high-legibility directional guidance.
- Vibrant warm accents (apricot/peach) highlight urgency, discounts, and real-time inventory thresholds without relying on jarring alert patterns.
- Restrained 1px structural outlines replace heavy drop shadows to create a tactile, well-engineered screen presence.

## Colors

The palette is tuned specifically for low-light legibility and quick scanning of dynamic meal counts:
- **Base Canvas (`#0B1226`):** Deep navy background that reduces battery draw and eye fatigue while maintaining deep contrast.
- **Surface Elevation (`#121C36`, `#1A2749`):** Controlled tiering for cards, modular panels, sheets, and interactive containers.
- **Primary Action (`#8DB0FF`):** Soft periwinkle/electric blue for primary touch targets, interactive states, selection markers, and active filters.
- **Functional Accent (`#FF9A62`):** Warm apricot orange reserved exclusively for surplus alerts, discount badges, inventory warnings, and time-sensitive promotions.
- **Typography Tokens:** Primary content uses crisp ice-white (`#EAF0FF`), while supporting metadata, nutritional specs, and stall locations utilize slate periwinkle (`#A3B3D6`).
- **Dividers & Strokes (`#26375F`):** Subtle structural frame ensuring clean separation across adjacent deep surfaces. No pure white outlines or oversaturated glows are permitted.

## Typography

The typography pairings establish clear operational roles:
- **Headings (`Outfit`):** Geometric, contemporary, and confident. Outfit handles section titles, food stall identifiers, order numbers, and display totals with structured balance.
- **Interface & Text (`Plus Jakarta Sans`):** Selected for its high x-height, open counter spaces, and exceptional legibility at micro scales. It drives dish ingredients, dietary tags, pickup timeframes, and interactive form labels.
- **Hierarchy Scale:** Mobile overrides ensure headers scale down smoothly on handheld terminals without overflowing menu cards or modal banners. Numerical quantities and pricing adopt heavier weights in Outfit for instant visual calculation.

## Layout & Spacing

The layout is built upon an 8-point base grid system with responsive constraints:
- **Mobile Handheld (320px - 767px):** Single-column stack or 2-column food grid. Uses `1rem` margins and `1rem` gutters for maximized screen space during active navigation.
- **Tablet & POS Terminals (768px - 1023px):** Fluid 8-column layout with split ordering pan and active catalog view.
- **Desktop & Management Dashboard (1024px+):** Structured 12-column layout capped at 1280px max-width, using `2rem` screen margins and `1.5rem` gutters.
- **Vertical Rhythm:** Tight component gaps (`space-xs` and `space-sm`) bind item titles to meal descriptions, while larger structural spacing (`space-lg` and `space-xl`) clearly demarcates distinct stall categories, daily menus, and checkout steps.

## Elevation & Depth

To preserve the deep navy ambience and maintain crisp legibility in dark environments, this design system strictly eliminates ambient white halos, colored neon glows, and diffuse drop shadows.

Hierarchy is articulated exclusively through **tonal elevation and low-contrast borders**:
1. **Base Layer (Canvas):** `#0B1226` sits furthest back.
2. **Layer 1 (Containers, Panels, Cards):** `#121C36` bounded by a strict `1px solid #26375F` stroke.
3. **Layer 2 (Hover States, Nested Trays, Floating Bars):** `#1A2749` with `1px solid #26375F`.
4. **Overlay Elements (Modals, Slide-overs, Tooltips):** Uses `#1A2749` with a subtle deep-black contact shadow (`rgba(0, 0, 0, 0.45)` with 0px blur spread and 12px blur distance) strictly for light occlusion, never glowing or frosted white.
5. **Separation Rule:** Whenever a container borders the page canvas or another elevated element, the `1px #26375F` hairline ensures crisp edge definition.

## Shapes

The design uses a restrained, compact corner geometry:
- Standard interactive elements (input fields, buttons, counter modules, and meal item cards) use `0.25rem` (4px) corner radii.
- Larger sheet containers, dialogs, and hero banners scale to `rounded-lg` (`0.5rem` / 8px).
- Badges, status chips, and quantity pills adopt a full-radius or refined pill format (`rounded-full`) to immediately signal categorical tags and stock counts.
- This tight curvature delivers a precise, compact handheld software experience fitting high-volume POS systems and ordering clients.

## Components

### Buttons
- **Primary:** Solid `#8DB0FF` background with `#061330` text in semi-bold Plus Jakarta Sans. Border-radius `0.25rem`. Hover transitions to `#A5C2FF`. Active downscales subtly by 0.98.
- **Secondary / Ghost:** Transparent or `#121C36` background, `1px solid #26375F`, text `#EAF0FF`. On hover, background shifts to `#1A2749`.
- **Accent (Urgent / Flash Deal):** Solid `#FF9A62` with `#3B1803` text. Used exclusively for "Claim Last Portion" or fast-checkout actions.

### Cards (Menu Items & Stalls)
- Built on `#121C36` with a uniform `1px solid #26375F` border and `0.25rem` radius.
- Images feature an inner 1px border separator from content text.
- Metadata (calories, preparation time, remaining stock) sits at the bottom in `#A3B3D6` using `body-sm`.

### Chips & Stock Indicators
- **Standard Tag:** `#1A2749` background, `1px solid #26375F`, text `#A3B3D6`.
- **Surplus Alert Chip:** `#FF9A62` tinted surface (`rgba(255, 154, 98, 0.15)`), `1px solid #FF9A62`, text `#FF9A62` in `label-sm`. Denotes items with limited quantities (e.g., "3 left").

### Inputs & Select Fields
- Background `#121C36`, border `1px solid #26375F`, text `#EAF0FF`, placeholder `#A3B3D6` at 50% opacity.
- Focus state replaces the border with `#8DB0FF` without glowing drop shadows or outer blur halos.

### Selection Controls (Checkboxes & Radios)
- Unchecked: `#121C36` frame with `1px solid #26375F`.
- Checked: `#8DB0FF` fill with `#061330` checkmark icon or center dot. Radius is `2px` for checkboxes and circular for radios.

### Cart & Quantity Steppers
- Segmented control styling within a compact `#1A2749` pill container with `1px solid #26375F`.
- Stepper buttons are borderless inside the container; number count appears in bold Outfit typography.