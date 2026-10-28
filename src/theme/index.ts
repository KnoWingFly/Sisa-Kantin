// Design tokens. Warm, food-friendly palette with AA-contrast text colors.
export const colors = {
  background: '#FFF8F0',
  surface: '#FFFFFF',
  surfaceMuted: '#F6EDE2',
  border: '#E6D9C8',
  text: '#1F2A24',
  textMuted: '#5B5F58',
  primary: '#2E7D4F',
  primaryPressed: '#24643F',
  onPrimary: '#FFFFFF',
  accent: '#C2571A',
  accentSoft: '#FBE3D2',
  danger: '#B42318',
  dangerSoft: '#FDE8E6',
  success: '#2E7D4F',
  successSoft: '#E3F2E8',
  focus: '#1B5E9E',
  simulatedBadge: '#6B4E9B',
  simulatedBadgeSoft: '#EEE7F7',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const radius = {
  sm: 6,
  md: 10,
  lg: 16,
  pill: 999,
} as const;

export const typography = {
  title: { fontSize: 24, lineHeight: 30, fontWeight: '700' },
  heading: { fontSize: 18, lineHeight: 24, fontWeight: '600' },
  body: { fontSize: 16, lineHeight: 22, fontWeight: '400' },
  label: { fontSize: 14, lineHeight: 20, fontWeight: '600' },
  caption: { fontSize: 13, lineHeight: 18, fontWeight: '400' },
  code: { fontSize: 36, lineHeight: 44, fontWeight: '700', letterSpacing: 4 },
} as const;

export const layout = {
  /** Content is capped at this width on desktop web. */
  maxContentWidth: 720,
  /** Minimum touch target size (WCAG / platform guidance). */
  minTouchTarget: 48,
} as const;

export const theme = { colors, spacing, radius, typography, layout } as const;
export type Theme = typeof theme;
