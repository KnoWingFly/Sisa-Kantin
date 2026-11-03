import { Lucide } from '@react-native-vector-icons/lucide';
import type { ComponentProps } from 'react';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useTheme, type ColorTokens } from '@/theme';

export type IconName = ComponentProps<typeof Lucide>['name'];
export type IconSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'default';

type IconProps = {
  name: IconName;
  /** A step of the icon scale (xs 14 … xl 28); default 22. */
  size?: IconSize;
  /** A color token name; defaults to `text`. */
  color?: keyof ColorTokens;
  /** Solid version (only for names in FILLED_PATHS; others ignore it). */
  filled?: boolean;
  testID?: string;
};

/**
 * Lucide's font has outline glyphs only. A few icons also exist as a filled shape: the same Lucide
 * outline (24x24 viewBox) drawn as an SVG with fill and stroke in the icon color.
 */
const FILLED_PATHS: Partial<Record<IconName, string>> = {
  heart:
    'M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z',
};
const LUCIDE_VIEWBOX = '0 0 24 24';
const LUCIDE_STROKE = 2;

/**
 * The only icon component in the app (DESIGN.md section 7). Icons are decorative: the control
 * that contains one carries the accessible name.
 */
export function Icon({ name, size, color = 'text', filled = false, testID }: IconProps) {
  const theme = useTheme();
  const px =
    size === undefined || size === 'default' ? theme.layout.iconSize : theme.layout.icon[size];
  const filledPath = filled ? FILLED_PATHS[name] : undefined;
  if (filledPath) {
    return (
      // On web react-native-svg forwards every prop to the DOM <svg>, so the native-only
      // accessibility props and testID live on a wrapper View instead.
      <View
        accessible={false}
        aria-hidden
        importantForAccessibility="no-hide-descendants"
        pointerEvents="none"
        testID={testID}
      >
        <Svg width={px} height={px} viewBox={LUCIDE_VIEWBOX}>
          <Path
            d={filledPath}
            fill={theme.colors[color]}
            stroke={theme.colors[color]}
            strokeWidth={LUCIDE_STROKE}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      </View>
    );
  }
  return (
    <Lucide
      name={name}
      size={px}
      color={theme.colors[color]}
      accessible={false}
      aria-hidden
      importantForAccessibility="no-hide-descendants"
      testID={testID}
    />
  );
}
