// Design tokens: the only place raw colors, font names and scale numbers live (DESIGN.md sections 3-6).
// tests/theme-contrast.test.ts checks the color pairs; if a pair fails, change the token here.
//
// Neumorphic shadow pattern (light mode): two-layer shadow — highlight top-left + shadow bottom-right.
// Usage in makeStyles: boxShadow: '4px 4px 12px rgba(163,177,198,0.6), -4px -4px 12px rgba(255,255,255,0.9)'

// Design tokens v2: the only place raw colors, font names and scale numbers live (DESIGN.md sections 2-6).
// Values are exactly the ones in DESIGN.md; if a pair fails a contrast check, change DESIGN.md first.

export type ColorTokens = {
  bg: string;
  surface: string;
  /** Inactive chips, skeletons, inputs in dark, nested areas. */
  surfaceAlt: string;
  primarySoft: string;
  /** Decorative hairline only. */
  border: string;
  /** Visible edge of inputs and outlined controls. */
  borderInput: string;
  text: string;
  textMuted: string;
  placeholder: string;
  primary: string;
  primaryPressed: string;
  /** Large fills, indicators and icons only (dark: 4.31:1 on surface). */
  primaryBright: string;
  /** Links, active tab label and text on primarySoft. */
  primaryText: string;
  onPrimary: string;
  navy: string;
  /** Discounts, countdowns and low stock only. */
  urgency: string;
  urgencySoft: string;
  urgencyBorder: string;
  onUrgency: string;
  /** Success and savings only. */
  success: string;
  successSoft: string;
  successBorder: string;
  /** Text, outline and icons for errors. */
  danger: string;
  dangerSoft: string;
  /** Text on dangerSoft. */
  dangerText: string;
  /** Fill of solid danger buttons and its text. */
  dangerSolid: string;
  onDanger: string;
  disabledBg: string;
  disabledText: string;
  /** Header gradient stops (the same in both themes) and the text on it. */
  heroFrom: string;
  heroTo: string;
  onHero: string;
  onHeroMuted: string;
  /** Translucent tile on the gradient (icon box) and the live status dot on it. */
  heroTile: string;
  heroDot: string;
  /** Dims content behind a modal sheet (web adds a 12px blur). */
  scrim: string;
  /** Bottom dock and bar background (translucent; web adds a 12px blur) and its top hairline. */
  dock: string;
  dockBorder: string;
  /** Skeleton shimmer highlight. */
  shimmer: string;
  /** QR code tile: dark modules on white in BOTH themes so it scans in dark mode. */
  qrInk: string;
  qrPaper: string;
  /** Camera scanner overlay: dimmed surround and the framed square. */
  scannerShade: string;
  scannerFrame: string;
};

const qr = {
  qrInk: '#0D1B36',
  qrPaper: '#FFFFFF',
  scannerShade: 'rgba(0, 0, 0, 0.55)',
  scannerFrame: '#FFFFFF',
} as const;
const gradient = {
  heroFrom: '#0B1F5C',
  heroTo: '#1F4FD8',
  onHero: '#FFFFFF',
  onHeroMuted: '#DCE6FF',
  heroTile: 'rgba(255, 255, 255, 0.16)',
  heroDot: '#34D399',
} as const;

export const lightColors: ColorTokens = {
  bg: '#F4F7FE',
  surface: '#FFFFFF',
  surfaceAlt: '#EAEFFD',
  primarySoft: '#EEF2FF',
  border: 'rgba(13, 27, 54, 0.06)',
  borderInput: '#7A8BB0',
  text: '#0D1B36',
  textMuted: '#475779',
  placeholder: '#5B6B8C',
  primary: '#1F4FD8',
  primaryPressed: '#153EAE',
  primaryBright: '#1F4FD8',
  primaryText: '#1F4FD8',
  onPrimary: '#FFFFFF',
  navy: '#0B1F5C',
  urgency: '#C2410C',
  urgencySoft: '#FFF0E5',
  urgencyBorder: 'rgba(194, 65, 12, 0.20)',
  onUrgency: '#FFFFFF',
  success: '#0F7B55',
  successSoft: '#E3F6EE',
  successBorder: 'rgba(15, 123, 85, 0.20)',
  danger: '#BA1A1A',
  dangerSoft: '#FFDAD6',
  dangerText: '#93000A',
  dangerSolid: '#BA1A1A',
  onDanger: '#FFFFFF',
  disabledBg: '#E2E8F0',
  disabledText: '#64748B',
  ...gradient,
  ...qr,
  scrim: 'rgba(13, 27, 54, 0.5)',
  dock: 'rgba(244, 247, 254, 0.92)',
  dockBorder: 'rgba(13, 27, 54, 0.04)',
  shimmer: 'rgba(255, 255, 255, 0.65)',
};

export const darkColors: ColorTokens = {
  bg: '#111317',
  surface: '#1A1C20',
  surfaceAlt: '#22252B',
  primarySoft: 'rgba(67, 120, 255, 0.16)',
  border: '#2A2D35',
  borderInput: '#6B7280',
  text: '#E2E2E8',
  textMuted: '#9DA0AF',
  placeholder: '#9DA0AF',
  primary: '#3666DE',
  primaryPressed: '#2D57C0',
  primaryBright: '#4378FF',
  primaryText: '#B4C5FF',
  onPrimary: '#FFFFFF',
  navy: '#0B1F5C',
  urgency: '#FFB95F',
  urgencySoft: 'rgba(255, 185, 95, 0.15)',
  urgencyBorder: 'rgba(255, 185, 95, 0.30)',
  onUrgency: '#1A1C20',
  success: '#4EDEA3',
  successSoft: 'rgba(78, 222, 163, 0.12)',
  successBorder: 'rgba(78, 222, 163, 0.25)',
  danger: '#FFB4AB',
  dangerSoft: '#93000A',
  dangerText: '#FFDAD6',
  dangerSolid: '#93000A',
  onDanger: '#FFDAD6',
  disabledBg: '#22252B',
  disabledText: '#6B7280',
  ...gradient,
  ...qr,
  scrim: 'rgba(17, 19, 23, 0.75)',
  dock: 'rgba(17, 19, 23, 0.92)',
  dockBorder: '#2A2D35',
  shimmer: 'rgba(255, 255, 255, 0.08)',
};

/** Spacing scale in px: 8px rhythm, 4px only inside badges and icon gaps (DESIGN.md section 4). */
export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  lgx: 20,
  xl: 24,
  xxl: 32,
  xxxl: 40,
  huge: 56,
} as const;

/** Radii (DESIGN.md section 4). sm/md/lg/xl are kept for older components. */
export const radius = {
  badge: 6,
  sm: 8,
  thumb: 12,
  md: 12,
  button: 14,
  input: 14,
  lg: 16,
  card: 20,
  xl: 24,
  sheet: 24,
  pill: 999,
} as const;

export const layout = {
  /** Shared student, canteen and admin page cap on large screens. */
  maxContentWidth: 1440,
  /** Forms and reading screens use a narrower column inside the content area. */
  maxFormWidth: 720,
  /** Sign-in and sign-up column. */
  maxAuthWidth: 480,
  /** Width of bottom sheets on wide screens. */
  columnWidth: 480,
  /** Tablet starts here: content is centered with a capped width and the bottom bar stays. */
  columnBreakpoint: 768,
  /** Shared tablet page cap; focused forms and account screens keep their own narrower widths. */
  tabletContentWidth: 1120,
  accountMaxWidth: 640,
  /** Two-column forms on desktop (photo | fields, form | preview). */
  formWideWidth: 960,
  narrowMaxWidth: 560,
  /** Auth split layout: width of the brand panel next to the form at wideBreakpoint. */
  authFormWidth: 480,
  /** At or above this width the admin sidebar replaces the bottom bar. */
  wideBreakpoint: 1024,
  sidebarWidth: 240,
  /** Admin side panel (right) and dialog widths. */
  panelWidth: 480,
  dialogWidth: 440,
  /** Screen side margin and card padding. */
  gutter: 20,
  cardPadding: 16,
  gap: 12,
  minTouchTarget: 44,
  /** Primary buttons: 52 on mobile, 48 on admin desktop. */
  buttonHeight: 52,
  buttonHeightCompact: 48,
  inputHeight: 50,
  chipHeight: 36,
  iconSize: 22,
  /** Icon scale (default 22 above). */
  icon: { xs: 14, sm: 16, md: 18, lg: 20, xl: 28 },
  switchTrack: { width: 48, height: 28, thumb: 20 },
  thumbSize: 56,
  /** Student menu cards (Semua menu, Favorit): square photo. */
  menuCardThumb: 96,
  /** Row thumbnails in the daily log. */
  thumbSm: 48,
  /** Menu item cards in the create-offer picker. */
  menuCardWidth: 168,
  /** Bottom bar content height and the raised center button of the canteen bar. */
  bottomBarHeight: 64,
  fabSize: 56,
  /** Quick action icon box on the canteen Beranda. */
  quickActionIcon: 44,
  stepperButtonSm: 36,
  /** Avatar in order rows. */
  avatarRow: 44,
  /** Thin progress bar. */
  progressHeight: 8,
  fabRaise: 18,
  avatar: { sm: 32, md: 44, lg: 64 },
  /** Weekly activity bars (Dampak): chart height and bar width. */
  weekBarsHeight: 120,
  weekBarWidth: 28,
  /** One box of the 8-character code input. */
  codeBox: { width: 34, height: 52 },
  /** Semicircle notches of the ticket card. */
  notch: 20,
  quickAction: 64,
  cartButton: 40,
  /** Brand badge on the sign-in hero. */
  authBadge: 84,
  /** Detail screen photo height. */
  detailHero: 280,
  /** Detail photo height on desktop (photo beside the details). */
  detailHeroWide: 420,
  /** Stack the reserve controls when the available panel width is too narrow for a side-by-side row. */
  reserveStackBreakpoint: 520,
  /** Round overlay buttons on photos (back). */
  overlayButton: 40,
  stepperButton: 44,
  tableRowMin: 64,
  /** Admin: height of the fading gradient behind the page title, icon tiles, charts, wide dialog. */
  adminBandHeight: 140,
  iconTile: 40,
  iconTileLg: 48,
  adminThumb: 80,
  adminChartHeight: 176,
  adminBarWidth: 40,
  adminBarMin: 8,
  barTrack: 12,
  dialogWideWidth: 520,
  adminSummaryMin: 220,
  adminProfileAvatar: 64,
  /** Dialog and panel content never grow taller than this share of the screen. */
  maxSheetHeight: '90%',
  /** Field border width, resting and focused. */
  fieldBorder: 1.5,
  /** Listing card photo ratio (16:10). */
  listingPhotoRatio: 1.6,
  /** Stat tiles wrap below this width. */
  statTileMin: 150,
  /** Smallest cell of two-up grids (order tickets, menu rows, prediction cards, impact cards). */
  gridCellMin: 420,
  /** Offer cards: the grid adds a column for every this many px of width. */
  listingCardMin: 300,
  /** Avoid oversized cards when the home feed has only one or two offers. */
  listingCardMax: 560,
  /** Header title column wraps under its action below this width. */
  headerTitleMin: 200,
  /** Infinite lists load the next page when the scroll is this close to the end. */
  endReachedDistance: 480,
  /** Max width of the Beranda search field on tablet and desktop. */
  searchMaxWidth: 640,
  focusRingWidth: 2,
  focusRingOffset: 2,
  hairline: 1,
  /** QR on the ticket: module area and the white quiet zone around it. */
  qrSize: 168,
  qrQuietZone: 16,
  /** Scanner modal: side of the framed square and its border width. */
  scannerBox: 240,
  scannerBorder: 3,
  /** Notification badge on the bell (min width / height). */
  badgeSize: 18,
  /** Admin sales bars: the track height. */
  salesBar: 8,
  /** Countdown pills turn to the urgency color below this many minutes. */
  urgentMinutes: 30,
  /** "Segera berakhir" filter: ends within this many minutes. */
  endingSoonMinutes: 60,
} as const;

/** Opacity steps for interaction states. */
export const opacity = {
  disabled: 0.5,
  pressed: 0.7,
  pressedStrong: 0.85,
  faint: 0.4,
} as const;

export const motion = {
  fast: 120,
  base: 200,
  slow: 320,
  pressScale: 0.98,
  /** Brief emphasis when a live number changes (stock). */
  pulseScale: 1.2,
  /** Heart toggle: pop when saved, short dip when removed. */
  heartPopScale: 1.3,
  heartDipScale: 0.85,
  entranceRise: 8,
  staggerMs: 40,
  staggerMax: 6,
  countUpMs: 900,
  /** Reload / retry buttons keep their spinner at least this long so it is noticed. */
  minBusyMs: 700,
} as const;

/** Loaded font files, keyed by weight. Names must match the keys given to useFonts. */
export const fontFiles = {
  regular: 'PlusJakartaSans_400Regular',
  medium: 'PlusJakartaSans_500Medium',
  semibold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
  extrabold: 'PlusJakartaSans_800ExtraBold',
} as const;

export type FontWeightKey = keyof typeof fontFiles;

const weightValue = {
  regular: '400',
  medium: '500',
  semibold: '600',
  bold: '700',
  extrabold: '800',
} as const;

type TypeSpec = {
  size: number;
  line: number;
  weight: FontWeightKey;
  letterSpacing?: number;
  upper?: boolean;
  tabular?: boolean;
};

const typeSpecs = {
  metricXl: { size: 34, line: 40, weight: 'extrabold', letterSpacing: -0.68, tabular: true },
  metricLg: { size: 28, line: 34, weight: 'bold', letterSpacing: -0.28, tabular: true },
  titleLg: { size: 20, line: 26, weight: 'bold', letterSpacing: -0.2 },
  titleMd: { size: 17, line: 22, weight: 'semibold' },
  body: { size: 15, line: 21, weight: 'regular' },
  bodyMedium: { size: 15, line: 21, weight: 'medium' },
  /** Buttons: bold 15px. */
  bodyStrong: { size: 15, line: 21, weight: 'bold' },
  labelMd: { size: 13, line: 17, weight: 'semibold' },
  labelSm: { size: 12, line: 16, weight: 'medium' },
  captionXs: { size: 11, line: 14, weight: 'semibold', letterSpacing: 0.22 },
  /** Pickup code: metric-xl with wide letter spacing. */
  code: { size: 34, line: 40, weight: 'extrabold', letterSpacing: 6, tabular: true },
} as const satisfies Record<string, TypeSpec>;

/**
 * Type scale (DESIGN.md section 3). The old names (display, title1, ...) stay as aliases of the new
 * ones while older components are rebuilt; do not use them in new code.
 */
export const typeScale = {
  ...typeSpecs,
  display: typeSpecs.metricXl,
  title1: typeSpecs.metricLg,
  title2: typeSpecs.titleLg,
  title3: typeSpecs.titleMd,
  label: typeSpecs.labelMd,
  caption: typeSpecs.labelMd,
  micro: { ...typeSpecs.captionXs, upper: true },
} as const satisfies Record<string, TypeSpec>;

export type TypeStyleName = keyof typeof typeScale;

export type TextStyleToken = {
  fontSize: number;
  lineHeight: number;
  fontWeight: (typeof weightValue)[FontWeightKey];
  fontFamily?: string;
  letterSpacing?: number;
  textTransform?: 'uppercase';
  fontVariant?: 'tabular-nums'[];
};

/** Builds text styles. Without loaded fonts the system font is used with the same weights. */
export function buildTypography(fontsLoaded: boolean): Record<TypeStyleName, TextStyleToken> {
  const entries = Object.entries(typeScale).map(([name, spec]: [string, TypeSpec]) => {
    const style: TextStyleToken = {
      fontSize: spec.size,
      lineHeight: spec.line,
      fontWeight: weightValue[spec.weight],
    };
    if (fontsLoaded) style.fontFamily = fontFiles[spec.weight];
    if (spec.letterSpacing !== undefined) style.letterSpacing = spec.letterSpacing;
    if (spec.upper) style.textTransform = 'uppercase';
    if (spec.tabular) style.fontVariant = ['tabular-nums'];
    return [name, style] as const;
  });
  return Object.fromEntries(entries) as Record<TypeStyleName, TextStyleToken>;
}

/**
 * Elevation (DESIGN.md section 5). Cards are flat: light has no border or shadow, dark a hairline.
 * `floating` is for the ONE floating summary card per screen (and sheets in dark).
 */
export const elevation = {
  light: {},
  dark: { borderWidth: 1, borderColor: darkColors.border },
} as const;

export const floating = {
  light: { boxShadow: '0 10px 25px -5px rgba(11, 31, 92, 0.08)' },
  dark: {
    boxShadow: '0 4px 20px -2px rgba(0, 0, 0, 0.45)',
    borderWidth: 1,
    borderColor: darkColors.border,
  },
} as const;

/** Upward shadow of the bottom bar (light only; dark separates with the hairline). */
export const barShadow = {
  light: { boxShadow: '0 -8px 24px rgba(11, 31, 92, 0.06)' },
  dark: {},
} as const;

/** Shadow of the raised center button of the canteen bar. */
export const fabShadow = {
  light: '0 8px 16px rgba(31, 79, 216, 0.35)',
  dark: '0 4px 20px -2px rgba(0, 0, 0, 0.45)',
} as const;

/** Web-only blur for the dock, bars and the scrim (ignored where unsupported). */
export const blur = { dock: 'blur(12px)', scrim: 'blur(12px)' } as const;
