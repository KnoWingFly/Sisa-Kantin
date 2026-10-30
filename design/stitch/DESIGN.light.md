---
name: Sisa Kantin Design System
colors:
  surface: '#faf9ff'
  surface-dim: '#cddafe'
  surface-bright: '#faf9ff'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f1f3ff'
  surface-container: '#e9edff'
  surface-container-high: '#e1e8ff'
  surface-container-highest: '#d8e2ff'
  on-surface: '#0d1b36'
  on-surface-variant: '#434655'
  inverse-surface: '#23304c'
  inverse-on-surface: '#edf0ff'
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
  background: '#faf9ff'
  on-background: '#0d1b36'
  surface-variant: '#d8e2ff'
typography:
  metric-xl:
    fontFamily: Plus Jakarta Sans
    fontSize: 34px
    fontWeight: '800'
    lineHeight: 40px
    letterSpacing: -0.02em
  metric-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 28px
    fontWeight: '700'
    lineHeight: 34px
    letterSpacing: -0.01em
  title-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 20px
    fontWeight: '700'
    lineHeight: 26px
    letterSpacing: -0.01em
  title-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 17px
    fontWeight: '600'
    lineHeight: 22px
  body-default:
    fontFamily: Plus Jakarta Sans
    fontSize: 15px
    fontWeight: '400'
    lineHeight: 21px
  body-medium:
    fontFamily: Plus Jakarta Sans
    fontSize: 15px
    fontWeight: '500'
    lineHeight: 21px
  label-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 13px
    fontWeight: '600'
    lineHeight: 17px
  label-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 12px
    fontWeight: '500'
    lineHeight: 16px
  caption-xs:
    fontFamily: Plus Jakarta Sans
    fontSize: 11px
    fontWeight: '600'
    lineHeight: 14px
    letterSpacing: 0.02em
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  gutter: 0.75rem
  margin: 1.25rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 0.75rem
  space-lg: 1rem
  space-xl: 1.25rem
  space-2xl: 1.5rem
---

## Brand & Style
The design system establishes an accessible, high-trust digital wallet and campus marketplace aesthetic tailored for Indonesian university students and canteen vendors. It balances the urgency of rescuing surplus meals with the familiarity and security of top-tier Indonesian financial applications.

### Design Movement & Core Philosophy
The visual direction fuses **Modern Indonesian FinTech** and **Functional Utility**:
- **Confidence & Credibility:** High-contrast deep royal blue and electric cobalt convey institutional reliability, ensuring users treat food reservations with financial accountability.
- **Friendly Approachability:** Soft contours, generous padding, and high-readability geometric sans typography deliver a smooth, low-friction mobile experience.
- **Strict Clarity:** Minimal decorative clutter, strictly avoiding harsh lines or skeuomorphic bevels. Visual segmentation relies on subtle tonal contrasts, whitespace, and focused color accents.

## Colors
The color system reflects modern payment apps: deep financial navies paired with electric action blues, crisp light surfaces, and functional feedback accents.

### Color Tokens & Usage
- **Primary Action (`#1F4FD8`):** Electric blue for primary buttons, active chip fills, active bottom tab bars, and core interactive states.
- **Deep Navy / Brand Anchor (`#0B1F5C`):** Used in conjunction with `#1F4FD8` to produce the signature top header gradient (`linear-gradient(135deg, #0B1F5C 0%, #1F4FD8 100%)`).
- **Canvas Background (`#F4F7FE`):** Cool-tinted slate white that separates clean white cards without requiring heavy borders.
- **Card Surface (`#FFFFFF`):** Pure white container surfaces.
- **Primary Text (`#0D1B36`):** Midnight navy for high-contrast titles, metrics, and labels.
- **Secondary Text / Muted (`#475779`):** Slate blue-grey for secondary captions, timestamps, vendor locations, and metadata.
- **Discount & Urgency Accent (`#C2410C`):** Deep amber-orange reserved exclusively for discount badges (e.g., `-50%`), expiring countdowns, and low-stock alerts.
- **Success & Savings Accent (`#0F7B55`):** Emerald green indicating money saved, confirmed orders, and verified status tags.
- **Borders & Dividers:** Never use hard grey borders. Use transparent washes (`rgba(13, 27, 54, 0.06)`) or purely margin-based separation.

## Typography
All typography leverages **Plus Jakarta Sans** for both display metrics and body text to deliver geometric clarity and legibility on 390pt mobile viewport widths.

### Formatting & Editorial Rules
- **Currency & Pricing:** All prices must follow realistic Indonesian Rupiah notation: `Rp 14.000`, `Rp 10.800` (period as thousand separator, single space between `Rp` and the numeral). Strikethrough original prices use `body-medium` with `#475779`.
- **Numerical Hierarchy:** Balance amounts and total savings must use `metric-xl` or `metric-lg` with tight tracking (`-0.02em`).
- **Hierarchy of Headings:** Section titles must strictly use `title-lg` with `#0D1B36`. Avoid all-caps headers; maintain sentence casing for natural readability.

## Layout & Spacing
Optimized specifically for the mobile form factor (390×844 base canvas).

### Grid & Canvas Structure
- **Screen Margins:** Fixed `20px` (`1.25rem`) padding on horizontal screen edges. All top-level cards align cleanly within this 350px active content width.
- **Rhythm Multiplier:** Strict 8px increment baseline (`8px`, `16px`, `24px`, `32px`), with a 4px half-step used exclusively for inline badge padding and compact icon gaps.
- **Internal Card Padding:** Default card containers use `16px` (`space-lg`) or `20px` (`space-xl`) internal padding.
- **Scroll Alignment:** Horizontal category carousels must bleed to screen edges using negative margins (`-20px`) with corresponding `20px` internal scroll padding to preserve alignment.

## Elevation & Depth
Depth in this system is deliberately flat and content-first, emulating modern mobile banking applications where surface tinting replaces heavy drop shadows.

### Shadow Policies
- **Flat Ground Plane:** Standard cards, list items, and filter chips rest directly on `#F4F7FE` with a pure `#FFFFFF` fill and zero shadow.
- **Single Floating Summary Card (Constraint):** Maximum of ONE elevated card is permitted per screen (e.g., active cart summary, current order pickup tracker, or digital student wallet pass):
  - `box-shadow: 0 10px 25px -5px rgba(11, 31, 92, 0.08);`
- **Bottom Action Dock:** Pinned checkout or reserve buttons use a blurred ground barrier:
  - `background: rgba(244, 247, 254, 0.92); backdrop-filter: blur(12px); border-top: 1px solid rgba(13, 27, 54, 0.04);`

## Shapes
Shapes emphasize soft, organic rectangles and pill elements that feel approachable while maintaining crisp interface density.

### Radius Scale
- **Cards & Primary Surfaces:** Exact `20px` corner radius.
- **Primary & Secondary Action Buttons:** Exact `14px` corner radius.
- **Filter Chips & Status Tags:** Full pill radius (`9999px`).
- **Input Fields:** `14px` corner radius.
- **Modal Sheets:** `24px` radius applied only to top-left and top-right corners.

## Components

### Buttons
- **Primary Button:** Fixed `52px` height, `14px` border radius, solid `#1F4FD8` fill, `#FFFFFF` text (`15px`, bold), no border. Active state: `#153EAE`.
- **Secondary Button:** Fixed `52px` height, `14px` radius, background `#EEF2FF`, text `#1F4FD8` (`15px`, bold).
- **Disabled State:** Background `#E2E8F0`, text `#94A3B8`, cursor not-allowed.

### Pill Chips
- **Dimensions:** Height `36px`, padding `8px 16px`, corner radius `9999px`.
- **Inactive:** Background `#FFFFFF` or `#EAEFFD`, text `#475779` (`13px`, medium).
- **Active:** Background `#1F4FD8`, text `#FFFFFF` (`13px`, semibold).

### Cards & Food Item Listings
- **Standard Card:** Background `#FFFFFF`, border-radius `20px`, padding `16px`. Zero border, zero shadow.
- **Discount Badge:** Displayed over food item images with background `#C2410C`, text `#FFFFFF`, border-radius `6px`, padding `4px 8px`, typography `caption-xs`.
- **Floating Summary Card:** Background `#FFFFFF`, border-radius `20px`, padding `16px 20px`, elevated with `0 10px 25px -5px rgba(11, 31, 92, 0.08)`.

### Input Fields
- **Container:** Height `50px`, border-radius `14px`, background `#FFFFFF`, border `1px solid rgba(13, 27, 54, 0.08)`.
- **Focus State:** Border `1.5px solid #1F4FD8`, background `#FFFFFF`.
- **Placeholder:** Text `#475779` at 40% opacity.

### Iconography Rules
- **Type:** Clean, geometric 2-color duotone or monochrome SVG lines.
- **Sizing:** Strict uniform bounds of `20px` or `24px`.
- **Strict Prohibition:** Never use emoji characters as UI icons, badge markers, or category labels.