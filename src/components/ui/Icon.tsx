import { Lucide } from '@react-native-vector-icons/lucide';
import type { ComponentProps } from 'react';

import { useTheme, type ColorTokens } from '@/theme';

export type IconName = ComponentProps<typeof Lucide>['name'];
export type IconSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'default';

type IconProps = {
  name: IconName;
  /** A step of the icon scale (xs 14 … xl 28); default 22. */
  size?: IconSize;
  /** A color token name; defaults to `text`. */
  color?: keyof ColorTokens;
  testID?: string;
};

/**
 * The only icon component in the app (DESIGN.md section 7). Icons are decorative: the control
 * that contains one carries the accessible name.
 */
export function Icon({ name, size, color = 'text', testID }: IconProps) {
  const theme = useTheme();
  return (
    <Lucide
      name={name}
      size={
        size === undefined || size === 'default' ? theme.layout.iconSize : theme.layout.icon[size]
      }
      color={theme.colors[color]}
      accessible={false}
      aria-hidden
      importantForAccessibility="no-hide-descendants"
      testID={testID}
    />
  );
}
