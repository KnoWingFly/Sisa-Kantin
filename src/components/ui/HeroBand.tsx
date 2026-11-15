import { LinearGradient } from 'expo-linear-gradient';
import type { PropsWithChildren } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useBreakpoint } from '@/lib/useBreakpoint';
import { makeStyles, useTheme, type Theme } from '@/theme';

type HeroBandProps = PropsWithChildren<{
  /** Space under the content (spacing token); big when a floating card overlaps the band. */
  bottom?: keyof Theme['spacing'];
  /**
   * Extends the gradient this far behind the top of the next block without moving it: the band
   * gains the padding and gives it back as a negative margin. The next surface owns the seam.
   */
  overlap?: keyof Theme['spacing'];
}>;

/**
 * Student header band: a navy-to-blue gradient that runs edge to edge under the status bar. On
 * phones it closes with a rounded bottom edge unless the first content card tucks into it; then
 * the gradient continues behind that card and the card's radius becomes the seam. Put it first in
 * `<Screen padded={false} safeTop={false}>`. From 768px it becomes an inset rounded card in the
 * centered content column.
 */
export function HeroBand({ children, bottom = 'xl', overlap }: HeroBandProps) {
  const styles = useStyles();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { breakpoint } = useBreakpoint();
  const wide = breakpoint !== 'phone';
  // The tuck belongs to the phone sheet; tablet and desktop keep their inset card untouched.
  const tuck = !wide && overlap ? theme.spacing[overlap] : 0;
  return (
    <LinearGradient
      colors={[theme.colors.heroFrom, theme.colors.heroTo]}
      start={{ x: 0, y: 0 }}
      end={{ x: 0, y: 1 }}
      style={[
        styles.band,
        breakpoint === 'phone' && !tuck ? styles.phoneSheet : null,
        breakpoint === 'tablet' ? styles.tabletCard : null,
        breakpoint === 'desktop' ? styles.desktopCard : null,
        {
          paddingTop: (wide ? 0 : insets.top) + theme.spacing.lg,
          paddingBottom: theme.spacing[bottom] + tuck,
          marginBottom: -tuck,
        },
      ]}
    >
      {children}
    </LinearGradient>
  );
}

const useStyles = makeStyles((t) => ({
  band: { paddingHorizontal: t.layout.gutter, gap: t.spacing.md },
  phoneSheet: {
    borderBottomLeftRadius: t.radius.sheet,
    borderBottomRightRadius: t.radius.sheet,
  },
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
