import { LinearGradient } from 'expo-linear-gradient';
import type { PropsWithChildren } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';

import { makeStyles, useTheme } from '@/theme';

/** Card on the hero gradient (DESIGN.md section 3). Text inside uses `onHero` colors. */
export function HeroCard({
  children,
  style,
  testID,
}: PropsWithChildren<{ style?: StyleProp<ViewStyle>; testID?: string }>) {
  const styles = useStyles();
  const theme = useTheme();
  return (
    <LinearGradient
      colors={[theme.colors.heroFrom, theme.colors.heroTo]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.card, style]}
      testID={testID}
    >
      {children}
    </LinearGradient>
  );
}

const useStyles = makeStyles((t) => ({
  card: { borderRadius: t.radius.xl, padding: t.spacing.xl, gap: t.spacing.sm },
}));
