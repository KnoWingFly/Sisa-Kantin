---
name: Obsidian Reserve
colors:
  surface: '#111317'
  surface-dim: '#111317'
  surface-bright: '#37393e'
  surface-container-lowest: '#0c0e12'
  surface-container-low: '#1a1c20'
  surface-container: '#1e2024'
  surface-container-high: '#282a2e'
  surface-container-highest: '#333539'
  on-surface: '#e2e2e8'
  on-surface-variant: '#c3c6d7'
  inverse-surface: '#e2e2e8'
  inverse-on-surface: '#2f3035'
  outline: '#8d90a0'
  outline-variant: '#434655'
  surface-tint: '#b4c5ff'
  primary: '#b4c5ff'
  on-primary: '#002a78'
  primary-container: '#618bff'
  on-primary-container: '#00246a'
  inverse-primary: '#0453da'
  secondary: '#4edea3'
  on-secondary: '#003824'
  secondary-container: '#00a572'
  on-secondary-container: '#00311f'
  tertiary: '#ffb95f'
  on-tertiary: '#472a00'
  tertiary-container: '#ca8100'
  on-tertiary-container: '#3e2400'
  error: '#ffb4ab'
  on-error: '#690005'
  error-container: '#93000a'
  on-error-container: '#ffdad6'
  primary-fixed: '#dbe1ff'
  primary-fixed-dim: '#b4c5ff'
  on-primary-fixed: '#00174b'
  on-primary-fixed-variant: '#003ea8'
  secondary-fixed: '#6ffbbe'
  secondary-fixed-dim: '#4edea3'
  on-secondary-fixed: '#002113'
  on-secondary-fixed-variant: '#005236'
  tertiary-fixed: '#ffddb8'
  tertiary-fixed-dim: '#ffb95f'
  on-tertiary-fixed: '#2a1700'
  on-tertiary-fixed-variant: '#653e00'
  background: '#111317'
  on-background: '#e2e2e8'
  surface-variant: '#333539'
typography:
  display-lg:
    fontFamily: Outfit
    fontSize: 48px
    fontWeight: '700'
    lineHeight: 56px
    letterSpacing: -0.02em
  display-lg-mobile:
    fontFamily: Outfit
    fontSize: 36px
    fontWeight: '700'
    lineHeight: 44px
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Outfit
    fontSize: 32px
    fontWeight: '600'
    lineHeight: 40px
    letterSpacing: -0.015em
  headline-lg-mobile:
    fontFamily: Outfit
    fontSize: 26px
    fontWeight: '600'
    lineHeight: 34px
    letterSpacing: -0.015em
  headline-md:
    fontFamily: Outfit
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
    letterSpacing: -0.01em
  headline-sm:
    fontFamily: Outfit
    fontSize: 20px
    fontWeight: '600'
    lineHeight: 28px
    letterSpacing: -0.005em
  title-md:
    fontFamily: Outfit
    fontSize: 18px
    fontWeight: '500'
    lineHeight: 24px
  body-lg:
    fontFamily: Hanken Grotesk
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  body-md:
    fontFamily: Hanken Grotesk
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  body-sm:
    fontFamily: Hanken Grotesk
    fontSize: 12px
    fontWeight: '400'
    lineHeight: 16px
  label-lg:
    fontFamily: Hanken Grotesk
    fontSize: 14px
    fontWeight: '600'
    lineHeight: 20px
    letterSpacing: 0.01em
  label-md:
    fontFamily: Hanken Grotesk
    fontSize: 12px
    fontWeight: '600'
    lineHeight: 16px
    letterSpacing: 0.02em
  label-sm:
    fontFamily: Hanken Grotesk
    fontSize: 10px
    fontWeight: '700'
    lineHeight: 14px
    letterSpacing: 0.04em
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  gutter: 1rem
  gutter-tablet: 1.5rem
  gutter-desktop: 2rem
  margin: 1rem
  margin-tablet: 2rem
  margin-desktop: 3rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2rem
---

## Brand & Style

This design system delivers a premium, highly intentional marketplace atmosphere for collegiate surplus dining. Rather than feeling utilitarian or like a bargain clearance bin, the aesthetic channels modern culinary curation through obsidian minimalism, crisp geometric architecture, and vibrant optical accents. 

### Audience & Mood
Engineered for university students, campus faculty, and artisan food vendors across Indonesia who value speed, sustainability, and quality. The interface evokes:
- **Precision & Speed:** Fast-paced campus logistics transformed into an effortless, curated discovery experience.
- **Gastronomic Respect:** Treating surplus canteen inventory as delicious, prime-time meals through dark background staging and high-definition photography.
- **Eco-Conscious Pride:** Quantifying environmental and economic impact without moralizing—visualizing rescued meals with elevated badge treatments and understated metric styling.

### Design Movement
**Minimalist Architectural Dark:** Built upon deep neutral obsidian layers, structural razor-thin delineation, and restrained, high-impact splashes of vivid sapphire blue, emerald rescue green, and warm citrus amber. Surfaces reject oversaturated navy hues in favor of neutral, low-refraction charcoal tones that let warm food photography anchor the screen.

## Colors

The palette establishes an obsidian stage engineered specifically for gastronomic imagery. Deep neutral charcoal grounds the UI, avoiding cold blue-light exhaustion while delivering strict chromatic contrast.

### Palette Architecture
- **Primary (`#4378FF` - Electric Sapphire):** Used for primary conversion funnels, checkout action buttons, active navigation states, and brand verification marks. Paired strictly with `#FFFFFF` text to maintain WCAG AAA compliance.
- **Secondary (`#10B981` - Impact Emerald):** Dedicated to surplus preservation metrics, portions rescued, merchant eco-tier badges, and positive balance indicators.
- **Tertiary (`#F59E0B` - Warm Amber):** Reserved for temporal urgency—flash discounts, stock countdown thresholds (e.g., "Sisa 2 Porsi"), and pickup window timers.
- **Neutral Canvas (`#0F1115` - Obsidian Core):** A neutral dark slate that serves as the root viewport surface.

### Surface Tonal Roles
- **Base Canvas:** `#0F1115`
- **Elevated Surface (Cards, Sheets):** `#1A1D24`
- **Interactive Surface (Hover, Active, Inputs):** `#222631`
- **Structural Border / Hairline:** `rgba(255, 255, 255, 0.08)` (fallback `#2D323F`)
- **Text Primary:** `#F3F4F6` (High contrast, crisp legibility)
- **Text Secondary / Muted:** `#9CA3AF` (Secondary meta-labels, vendor location, pickup windows)

## Typography

The typographic hierarchy pairs the structured geometry of **Outfit** for headlines with the clarity of **Hanken Grotesk** for marketplace navigation, transactional line items, and product metadata.

### Typesetting Rules
- **Headline Rhythm:** Outfit is set with tight letter tracking (`-0.01em` to `-0.02em`) to produce a confident, premium editorial posture across vendor names and campaign banners.
- **Data & Pricing Legibility:** Numerical readouts (IDR currency, stock tallies, pickup countdown clocks) utilize tabular figures within Hanken Grotesk to avoid layout jitter during live stock updates.
- **Capitalization:** Use `label-sm` in full uppercase tracking for category micro-pills (e.g., `HALAL`, `SISA 3`, `VEGAN`) to ensure quick recognition on mobile viewports.

## Layout & Spacing

Layouts follow a modular fluid rhythm tuned for dense discovery without cognitive fatigue.

### Responsive Breakpoints & Grid Structure
- **Mobile (< 640px):** 4-column fluid layout with `margin: 1rem` and `gutter: 1rem`. Component density remains high to ensure single-thumb browsing through food listings.
- **Tablet (640px - 1024px):** 8-column layout with `margin-tablet: 2rem` and `gutter-tablet: 1.5rem`. Enables side-by-side canteen stall feeds and campus floor plan views.
- **Desktop (> 1024px):** 12-column layout max-width constrained to `1280px` with `margin-desktop: 3rem` and `gutter-desktop: 2rem`.

### Spatial Constraints
- Padding inside cards and actionable modular blocks must not drop below `space-md` (1rem).
- Micro-spacing (`space-xs` and `space-sm`) is strictly reserved for internal badge nesting, icon-to-label offsets, and inline pricing deltas.

## Elevation & Depth

This system intentionally eliminates blurred neon glows, fuzzy drop shadows, and heavy skeuomorphic shading. Depth is constructed through **tonal layering** and **hairline edge definition**.

### Layering Hierarchy
1. **Canvas Level 0 (`#0F1115`):** The primary view base. Houses global navigation bars, background scroll expanses, and structural section headers.
2. **Surface Level 1 (`#1A1D24`):** Cards, list containers, bottom sheets, and sticky header modules. Each level-1 surface features a crisp perimeter border: `1px solid rgba(255, 255, 255, 0.08)`.
3. **Surface Level 2 (`#222631`):** Nested sub-cards (e.g., breakdown of portion pricing inside a meal drawer), search text input fields, and hover/active states.
4. **Overlays & Drawers:** Modal sheets layer above an obsidian scrim (`rgba(15, 17, 21, 0.75)` backdrop filter blur of `12px`), maintaining spatial focus without darkening the visual experience into pure black.

### Shadow Profiles
- **Standard Depth:** Soft ambient grounding only: `0 4px 20px -2px rgba(0, 0, 0, 0.45)`. Shadows are color-neutral and never carry chromatic blue or green casts.

## Shapes

The design system employs **Roundedness Level 2** (0.5rem base radius), projecting a tailored, structured feel that fits clean architectural surfaces while maintaining tactile comfort on touch devices.

### Radius Assignments
- **Base Inputs, Badges, Buttons:** `0.5rem` (`rounded-md`).
- **Listing Cards, Content Containers, Banner Images:** `1rem` (`rounded-lg`).
- **Action Drawers, Checkout Sheets, Campus Selector Modals:** `1.5rem` (`rounded-xl` top corners).
- **Interactive Micro-Chips & Badges:** May utilize a fully rounded pill style (`9999px`) only when indicating transient state filters or eco verification.

## Components

### Buttons
- **Primary Action:** Solid `#4378FF` background with `#FFFFFF` text (`label-lg`), `0.5rem` border radius, padding `0.75rem 1.5rem`. On hover/active, transitions to `#3666DE`.
- **Secondary Action:** Transparent fill with `1px solid rgba(255, 255, 255, 0.12)` and `#F3F4F6` text. Active state fills with `#222631`.
- **Destructive/Urgent:** `#F59E0B` tint at 12% fill with solid amber text for time-critical reserve actions.

### Food & Canteen Listing Cards
- **Architecture:** Background `#1A1D24`, `1px solid rgba(255, 255, 255, 0.08)`, radius `1rem`.
- **Image Staging:** 16:9 ratio photo wrapper with an inner inset border to prevent dark dishes from blending into the card edge.
- **Price Tagging:** Strikethrough original price in `#9CA3AF` body-sm; surplus price highlighted in bold Outfit `headline-sm` with `#F3F4F6`.
- **Urgency Indicator:** Absolute-positioned top-left chip: background `rgba(245, 158, 11, 0.15)`, text `#F59E0B`, border `1px solid rgba(245, 158, 11, 0.3)`.

### Chips & Badges
- **Eco Surplus Badge:** Background `rgba(16, 185, 129, 0.12)`, text `#10B981`, border `1px solid rgba(16, 185, 129, 0.25)`. Displays rescued meal units.
- **Filter Chips:** Inactive: `#1A1D24` background, border `1px solid rgba(255, 255, 255, 0.08)`, text `#9CA3AF`. Active: `#4378FF` background, text `#FFFFFF`, border `#4378FF`.

### Input Fields
- **Container:** Background `#222631`, border `1px solid rgba(255, 255, 255, 0.08)`, radius `0.5rem`, text `#F3F4F6`. Placeholder text `#9CA3AF`.
- **Focus State:** Border transitions to `#4378FF` with an inner subtle ring of `rgba(67, 120, 255, 0.2)`.

### Checkboxes & Radios
- **Frame:** `#1A1D24` base with `1px solid rgba(255, 255, 255, 0.2)`.
- **Selected State:** Checked with `#4378FF` fill, crisp white check/dot icon.

### Live Countdown Pill (App-Specific)
- **Urgency Bar:** Positioned across active checkout drawers to signal closing canteen pickup windows. Background `#0F1115` with a hairline `#F59E0B` border, monospaced tabular figures, and an animated pulsating status indicator dot.
