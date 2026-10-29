import type { PropsWithChildren } from 'react';
import { Text, type StyleProp, type TextProps, type TextStyle } from 'react-native';

import { useTheme, type ColorTokens, type TypeStyleName } from '@/theme';

type AppTextProps = PropsWithChildren<
  Omit<TextProps, 'style'> & {
    variant?: TypeStyleName;
    color?: keyof ColorTokens;
    align?: TextStyle['textAlign'];
    style?: StyleProp<TextStyle>;
  }
>;

/** Text with a type-scale style and a color token. */
export function AppText({
  variant = 'body',
  color = 'text',
  align,
  style,
  children,
  ...rest
}: AppTextProps) {
  const theme = useTheme();
  return (
    <Text
      style={[
        theme.type[variant],
        { color: theme.colors[color] },
        align ? { textAlign: align } : null,
        style,
      ]}
      {...rest}
    >
      {children}
    </Text>
  );
}
