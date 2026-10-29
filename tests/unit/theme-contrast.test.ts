import { darkColors, lightColors, type ColorTokens } from '@/theme/tokens';

// WCAG 2.x contrast from the tokens (DESIGN.md section 3). If a pair fails, change the token,
// never the threshold.
const NORMAL_TEXT = 4.5;
const UI_BORDER = 3;

function channel(value: number): number {
  const c = value / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
  const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!match) throw new Error(`Not a #RRGGBB color: ${hex}`);
  const [r, g, b] = match.slice(1).map((part) => channel(parseInt(part, 16)));
  return 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (b ?? 0);
}

export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return ((hi ?? 0) + 0.05) / ((lo ?? 0) + 0.05);
}

type Pair = [fg: keyof ColorTokens, bg: keyof ColorTokens];

// Text pairs that the components actually use.
const TEXT_PAIRS: Pair[] = [
  ['text', 'bg'],
  ['text', 'surface'],
  ['text', 'surfaceAlt'],
  ['textMuted', 'bg'],
  ['textMuted', 'surface'],
  ['textMuted', 'surfaceAlt'],
  ['onPrimary', 'primary'],
  ['onPrimary', 'primaryStrong'],
  ['primary', 'surface'],
  ['primary', 'primarySoft'],
  ['primary', 'bg'],
  ['accent', 'surface'],
  ['accent', 'accentSoft'],
  ['onAccent', 'accent'],
  ['success', 'surface'],
  ['danger', 'surface'],
  ['warning', 'surface'],
  ['success', 'successSoft'],
  ['danger', 'dangerSoft'],
  ['warning', 'warningSoft'],
  ['text', 'warningSoft'],
  ['onPrimary', 'danger'],
  ['danger', 'bg'],
  ['text', 'primarySoft'],
  ['onHero', 'heroFrom'],
  ['onHero', 'heroTo'],
  ['onHeroMuted', 'heroTo'],
];

// Non-text UI that must be perceivable: input borders, switch track when off.
const UI_PAIRS: Pair[] = [
  ['borderStrong', 'surface'],
  ['borderStrong', 'bg'],
  ['borderStrong', 'surfaceAlt'],
];

describe.each([
  ['light', lightColors],
  ['dark', darkColors],
] as const)('%s theme contrast', (_name, colors) => {
  it.each(TEXT_PAIRS)('%s on %s is at least 4.5:1', (fg, bg) => {
    expect(contrast(colors[fg], colors[bg])).toBeGreaterThanOrEqual(NORMAL_TEXT);
  });

  it.each(UI_PAIRS)('%s against %s is at least 3:1', (fg, bg) => {
    expect(contrast(colors[fg], colors[bg])).toBeGreaterThanOrEqual(UI_BORDER);
  });
});

it('computes known reference ratios', () => {
  expect(contrast('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
  expect(contrast('#C2410C', '#FFF0E5')).toBeCloseTo(4.65, 1);
});
