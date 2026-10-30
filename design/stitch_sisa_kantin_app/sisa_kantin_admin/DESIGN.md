---
name: Sisa Kantin Admin
colors:
  surface: '#f7f9ff'
  surface-dim: '#d7dae1'
  surface-bright: '#f7f9ff'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f1f4fb'
  surface-container: '#ebeef5'
  surface-container-high: '#e5e8ef'
  surface-container-highest: '#dfe2e9'
  on-surface: '#181c21'
  on-surface-variant: '#434655'
  inverse-surface: '#2d3136'
  inverse-on-surface: '#eef1f8'
  outline: '#747686'
  outline-variant: '#c4c5d7'
  surface-tint: '#2251da'
  primary: '#0037b1'
  on-primary: '#ffffff'
  primary-container: '#1f4fd8'
  on-primary-container: '#ccd4ff'
  inverse-primary: '#b7c4ff'
  secondary: '#4b5b99'
  on-secondary: '#ffffff'
  secondary-container: '#a8b8fe'
  on-secondary-container: '#374785'
  tertiary: '#004f35'
  on-tertiary: '#ffffff'
  tertiary-container: '#006a48'
  on-tertiary-container: '#8be8ba'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#dce1ff'
  primary-fixed-dim: '#b7c4ff'
  on-primary-fixed: '#001551'
  on-primary-fixed-variant: '#0039b5'
  secondary-fixed: '#dce1ff'
  secondary-fixed-dim: '#b7c4ff'
  on-secondary-fixed: '#001552'
  on-secondary-fixed-variant: '#324380'
  tertiary-fixed: '#98f5c6'
  tertiary-fixed-dim: '#7cd9ac'
  on-tertiary-fixed: '#002113'
  on-tertiary-fixed-variant: '#005236'
  background: '#f7f9ff'
  on-background: '#181c21'
  surface-variant: '#dfe2e9'
typography:
  display-num-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 34px
    fontWeight: '700'
    lineHeight: 40px
  display-num:
    fontFamily: Plus Jakarta Sans
    fontSize: 28px
    fontWeight: '700'
    lineHeight: 34px
  title-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 20px
    fontWeight: '700'
    lineHeight: 26px
  title-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 17px
    fontWeight: '600'
    lineHeight: 22px
  body-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 15px
    fontWeight: '400'
    lineHeight: 22px
  body-semibold:
    fontFamily: Plus Jakarta Sans
    fontSize: 15px
    fontWeight: '600'
    lineHeight: 22px
  label-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 13px
    fontWeight: '500'
    lineHeight: 18px
  label-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 12px
    fontWeight: '600'
    lineHeight: 16px
    letterSpacing: 0.02em
rounded:
  sm: 0.5rem
  DEFAULT: 1rem
  md: 1.5rem
  lg: 2rem
  xl: 3rem
  full: 9999px
spacing:
  gutter: 1.5rem
  margin: 2rem
  space-xs: 0.5rem
  space-sm: 0.75rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2rem
---

## Brand & Style

This design system establishes an administrative interface inspired by established Indonesian fintech and consumer super-apps. The visual personality balances institutional financial confidence with approachable utility. It eliminates bureaucratic density in favor of high legibility, calm color zoning, and generous white space tailored for merchant and canteen administrative operations.

### Visual Aesthetic & Principles
- **Corporate Fintech Modernism:** Anchored by crisp blue surfaces, expansive cards, and deliberate contrast rather than decorative clutter.
- **Friendly & Approachable:** Soft radii, tactile pill components, and balanced typographic weights mitigate cognitive fatigue during prolonged operational shifts.
- **Uncluttered Hierarchy:** Strict rules on depth—avoiding nested cards, excessive borders, or gratuitous dividers—ensure the UI remains frictionless and readable on 1280x800 desktop viewports.

## Colors

The palette leverages an atmospheric Indonesian fintech blue spectrum paired with high-clarity status cues and high-legibility typographic tokens.

### Surface and Canvas
- **Page Canvas:** `#F4F7FE` serves as the primary canvas tint, providing a clean, non-glare foundation.
- **Gradient Top Band:** Linear gradient transitioning from `#0B1F5C` to `#1F4FD8` positioned across the top viewport/content header, fading gracefully into `#F4F7FE`.
- **Card Surface:** Pure white (`#FFFFFF`) with strict perimeter isolation against the canvas.
- **Active Selection Tints:** Soft blue pill surface `#EBF1FF` with `#1F4FD8` active foreground.

### Text & Content
- **Primary Text:** `#0D1B36` — high contrast, rich navy-black for headers, data values, and active items.
- **Secondary Text:** `#475779` — slate blue for descriptive copy, metadata, and supporting labels.
- **Muted Text / Placeholder:** `#8F9CAE` — neutral guide text and disabled indicators.

### Status Palette
- **Success / Active:** `#0F7B55` paired with background tint `#E8F8F0`.
- **Warning / Action Needed:** `#C2410C` paired with background tint `#FFF4ED`.
- **Neutral / Inactive:** `#64748B` paired with background tint `#F1F5F9`.

## Typography

Typographic scale is constructed for fast financial scanning. `Plus Jakarta Sans` provides open apertures and rounded geometric clarity.

### Usage Hierarchy
- **Metric Figures (`display-num-lg` / `display-num`):** Scaled at 34px and 28px bold. Exclusively applied to transactional totals, currency figures (IDR), and key counting metrics.
- **Section Titles (`title-lg`):** Fixed at 20px bold for top-level operational modules, table headers, and modal headings.
- **Body Text (`body-md`, `body-semibold`):** Tuned to 15px with proportional line heights to preserve comfortable reading density across wide horizontal layouts.
- **Microcopy & Labels (`label-md`, `label-sm`):** Sized at 12–13px for table headers, metadata badges, and form labels.

## Layout & Spacing

The design system enforces a strict 8px spatial grid designed explicitly for 1280x800 desktop web viewports.

### Grid & Canvas Structure
- **Global Canvas:** Fixed 1280px minimum canvas width; desktop content layout utilizes a persistent 240px navigation bar alongside a fluid primary content zone (1040px wide at 1280px).
- **Outer Margin:** 32px (`2rem`) padding framing the primary workspace.
- **Column Gutter:** 24px (`1.5rem`) spacing between operational cards and analytical grids.
- **Interior Element Spacing:** Increments of 8px (`0.5rem`, `1rem`, `1.5rem`, `2rem`) manage vertical component stack spacing.

### Layout Rules
- **No Line Dividers:** Structural separation relies on whitespace steps (`space-md` or `space-lg`) and background tone transitions, avoiding 1px line clutter across views.
- **Horizontal Alignment:** Data summaries align flush with card edges using symmetric 24px internal card padding.

## Elevation & Depth

This design system avoids multi-layer skeuomorphism and heavy drop shadows, employing flat tonal differentiation combined with controlled ambient depth.

### Surface Hierarchy
1. **Background Layer (Level 0):** `#F4F7FE` base with the top band `#0B1F5C` to `#1F4FD8` gradient.
2. **Standard Surface (Level 1):** Solid white `#FFFFFF` cards, resting directly on the canvas without drop shadows. Edge separation is maintained purely through tonal contrast between the white card surface and the `#F4F7FE` ground.
3. **Floating Summary Surface (Level 2):** A maximum of one floating summary card is permitted per screen view. This card carries a diffused ambient shadow: `box-shadow: 0 12px 32px -4px rgba(13, 27, 54, 0.08)`.
4. **Overlay Modals & Menus (Level 3):** Dropdown elements and popovers use `box-shadow: 0 16px 40px -8px rgba(11, 31, 92, 0.16)`.

## Shapes

The shape system communicates friendly, modern fintech ergonomics through soft geometric profiles.

### Geometry Specifications
- **Cards & Data Containers:** Standardized at an explicit `20px` border radius.
- **Primary CTA & Inputs:** Sized with a dedicated `14px` border radius for tactile touch and mouse targets.
- **Badges, Filter Chips, and Selection Items:** Full pill form (`9999px` radius).
- **Floating Modals:** Formed with `24px` radius to reflect higher elevation.

## Components

### Buttons
- **Primary CTA:** Height is strictly 48px with a 14px corner radius. Filled with `#1F4FD8`, featuring white text (`#FFFFFF`) in `Plus Jakarta Sans` 15px Semibold. Padding is 20px horizontally. Active hover transition shifts to `#163FB8`.
- **Secondary Action:** Height is 48px, 14px radius, filled with `#EBF1FF`, `#1F4FD8` text, borderless.
- **Icon Buttons:** 40x40px or 48x48px circle or 14px rounded rectangle with subtle `#F4F7FE` fill.

### Cards
- **Structural Integrity:** Formed with solid white `#FFFFFF` fill and a 20px border radius.
- **Nesting Constraint:** Hard restriction—never place a card inside another card. Subordinate sections use flat background fills (`#F4F7FE`) or pill groupings instead of nested bordered containers.
- **Floating Summary Card:** Limited to one per page. Used strictly for core operational metrics (e.g., total settlement balance, active orders count).

### Chips & Active Navigation Pills
- **Active Navigation Items:** Soft blue pill with background `#EBF1FF`, text `#1F4FD8`, 9999px radius, 8px vertical and 16px horizontal padding.
- **Status Chips:** Full pill radius. Active/Success items use `#E8F8F0` background with `#0F7B55` text and a 6px status dot. Warning items use `#FFF4ED` background with `#C2410C` text. Inactive items use `#F1F5F9` background with `#64748B` text.

### Form Inputs
- **Input Fields:** 48px height, 14px corner radius. Background `#FFFFFF` with a 1px subtle resting border `#E2E8F0`. Focus state replaces border with a 2px `#1F4FD8` ring and no displacement. Typography is 15px `#0D1B36`.
- **Input Labels:** Sized at 13px Semibold `#475779`, spaced 8px above the field.

### Data Tables & Lists
- **Structure:** Clean rows separated strictly by 12px or 16px whitespace intervals or alternating row fills (`#FAFBFD`), without 1px horizontal line dividers.
- **Header Row:** Sized at 12px Semibold `#475779` uppercase, tracking 0.02em.
- **Checkboxes & Radios:** 20px footprint, 6px radius for checkboxes, full circle for radios. Active fill `#1F4FD8` with clean white internal glyphs.