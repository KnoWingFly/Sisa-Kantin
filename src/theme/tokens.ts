// Design tokens: the only place raw colors, font names and scale numbers live (DESIGN.md sections 3-6).
// tests/theme-contrast.test.ts checks the color pairs; if a pair fails, change the token here.

export type ColorTokens = {
  bg: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  borderStrong: string;
  text: string;
  textMuted: string;
  primary: string;
  primaryStrong: string;
  primarySoft: string;
  onPrimary: string;
  accent: string;
  accentSoft: string;
  accentBright: string;
  onAccent: string;
  success: string;
  successSoft: string;
  danger: string;
  dangerSoft: string;
  warning: string;
  warningSoft: string;
  /** Two-stop hero gradient, top-left to bottom-right. */
  heroFrom: string;
  heroTo: string;
  /** Text and icons placed on the hero gradient. */
  onHero: string;
  onHeroMuted: string;
  /** Dims content behind a modal sheet. */
  scrim: string;
  /** Skeleton shimmer highlight. */
  shimmer: string;
};

export const lightColors: ColorTokens = {
  bg: '#F4F7FD',
  surface: '#FFFFFF',
  surfaceAlt: '#E8EFFB',
  border: '#D3DDF0',
  borderStrong: '#6E82A8',
  text: '#0D1B36',
  textMuted: '#475779',
  primary: '#15479E',
  primaryStrong: '#0B2C6B',
  primarySoft: '#DCE8FF',
  onPrimary: '#FFFFFF',
  accent: '#C2410C',
  accentSoft: '#FFF0E5',
  accentBright: '#F97316',
  onAccent: '#FFFFFF',
  success: '#0F7B55',
  successSoft: '#E2F6EE',
  danger: '#C0262D',
  dangerSoft: '#FDE8E9',
  warning: '#8A5300',
  warningSoft: '#FFF4D6',
  heroFrom: '#0B2C6B',
  heroTo: '#15479E',
  onHero: '#FFFFFF',
  onHeroMuted: '#DCE8FF',
  scrim: 'rgba(13, 27, 54, 0.5)',
  shimmer: 'rgba(255, 255, 255, 0.55)',
};

export const darkColors: ColorTokens = {
  bg: '#0A1226',
  surface: '#111C36',
  surfaceAlt: '#192747',
  border: '#26375F',
  borderStrong: '#6B82B5',
  text: '#EAF0FF',
  textMuted: '#A3B3D6',
  primary: '#7FB0FF',
  primaryStrong: '#B9D3FF',
  primarySoft: '#16305F',
  onPrimary: '#08142B',
  accent: '#FF8A4C',
  accentSoft: '#3A2012',
  accentBright: '#FF8A4C',
  onAccent: '#1A0B02',
  success: '#4AD19B',
  successSoft: '#0E2E24',
  danger: '#FF7B80',
  dangerSoft: '#3A1517',
  warning: '#F2B24C',
  warningSoft: '#3A2A0A',
  heroFrom: '#0B2C6B',
  heroTo: '#15479E',
  onHero: '#FFFFFF',
  onHeroMuted: '#DCE8FF',
  scrim: 'rgba(5, 9, 19, 0.72)',
  shimmer: 'rgba(255, 255, 255, 0.08)',
};

/** Spacing scale in px (DESIGN.md section 5). */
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

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  pill: 999,
} as const;

export const layout = {
  /** Content column cap on desktop. */
  maxContentWidth: 1120,
  /** Forms and reading screens use a narrower column inside the content area. */
  maxFormWidth: 640,
  /** Sign-in and sign-up card column. */
  maxAuthWidth: 480,
  /** At or above this width the sidebar replaces the bottom tab bar. */
  wideBreakpoint: 1024,
  sidebarWidth: 240,
  gutter: 16,
  minTouchTarget: 44,
  buttonHeight: 48,
  inputHeight: 48,
  iconSize: 22,
  /** Icon scale (default 22 above). */
  icon: { xs: 14, sm: 16, md: 18, lg: 20, xl: 28 },
  switchTrack: { width: 48, height: 28, thumb: 20 },
  thumbSize: 56,
  /** Stat tiles wrap below this width. */
  statTileMin: 150,
  /** Offer cards: the grid adds a column for every this many px of width. */
  listingCardMin: 300,
  /** Header title column wraps under its action below this width. */
  headerTitleMin: 200,
  focusRingWidth: 2,
  focusRingOffset: 2,
  hairline: 1,
  /** Countdown pills turn to the urgency color below this many minutes. */
  urgentMinutes: 30,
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
  entranceRise: 8,
  staggerMs: 40,
  staggerMax: 6,
  countUpMs: 900,
} as const;

/** Loaded font files, keyed by weight. Names must match the keys given to useFonts. */
export const fontFiles = {
  medium: 'PlusJakartaSans_500Medium',
  semibold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
  extrabold: 'PlusJakartaSans_800ExtraBold',
} as const;

export type FontWeightKey = keyof typeof fontFiles;

const weightValue = {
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

/** Type scale (DESIGN.md section 4). `label` is a project extension for form labels and chips. */
export const typeScale = {
  display: { size: 32, line: 38, weight: 'extrabold', tabular: true },
  title1: { size: 24, line: 30, weight: 'extrabold' },
  title2: { size: 20, line: 26, weight: 'bold' },
  title3: { size: 17, line: 24, weight: 'bold' },
  body: { size: 15, line: 22, weight: 'medium' },
  bodyStrong: { size: 15, line: 22, weight: 'bold' },
  label: { size: 14, line: 20, weight: 'semibold' },
  caption: { size: 13, line: 18, weight: 'semibold' },
  micro: { size: 11, line: 14, weight: 'bold', letterSpacing: 0.4, upper: true },
  code: { size: 34, line: 40, weight: 'extrabold', letterSpacing: 6, tabular: true },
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

/** Elevation: light uses a soft two-layer shadow; dark uses a 1px border instead (DESIGN.md section 5). */
export const elevation = {
  light: {
    boxShadow: '0px 1px 2px rgba(13, 27, 54, 0.06), 0px 8px 24px rgba(13, 27, 54, 0.06)',
  },
  dark: { borderWidth: 1, borderColor: darkColors.border },
} as const;
