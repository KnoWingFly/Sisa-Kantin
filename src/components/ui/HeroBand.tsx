import { LinearGradient } from 'expo-linear-gradient';
import type { PropsWithChildren } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useBreakpoint } from '@/lib/useBreakpoint';
import { makeStyles, useTheme, type Theme } from '@/theme';

type HeroBandProps = PropsWithChildren<{
  /** Space under the content (spacing token); big when a floating card overlaps the band. */
  bottom?: keyof Theme['spacing'];
}>;

/**
 * Student header band: a straight-edged gradient (navy to blue, top to bottom) that runs edge to
 * edge under the status bar. Put it first in `<Screen padded={false} safeTop={false}>`; the next
 * block can overlap it with a negative top margin. From 768px it becomes an inset rounded card in
 * the centered content column.
 */
export function HeroBand({ children, bottom = 'xl' }: HeroBandProps) {
  const styles = useStyles();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { breakpoint } = useBreakpoint();
  const wide = breakpoint !== 'phone';
  return (
    <LinearGradient
      colors={[theme.colors.heroFrom, theme.colors.heroTo]}
      start={{ x: 0, y: 0 }}
      end={{ x: 0, y: 1 }}
      style={[
        styles.band,
        breakpoint === 'tablet' ? styles.tabletCard : null,
        breakpoint === 'desktop' ? styles.desktopCard : null,
        {
          paddingTop: (wide ? 0 : insets.top) + theme.spacing.lg,
          paddingBottom: theme.spacing[bottom],
        },
      ]}
    >
      {children}
    </LinearGradient>
  );
}

const useStyles = makeStyles((t) => ({
  band: { paddingHorizontal: t.layout.gutter, gap: t.spacing.md },
  tabletCard: {
    marginHorizontal: t.layout.gutter,
    marginTop: t.spacing.lg,
    paddingHorizontal: t.spacing.xl,
    borderRadius: t.radius.sheet,
  },
  desktopCard: {
    marginTop: t.spacing.xl,
    paddingHorizontal: t.spacing.xxxl,
    borderRadius: t.radius.sheet,
  },
}));
