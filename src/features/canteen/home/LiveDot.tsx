import { View } from 'react-native';

import { makeStyles } from '@/theme';

type LiveDotProps = {
  /** 'success' on a card, 'hero' on the gradient header. */
  tone?: 'success' | 'hero';
};

/**
 * The small live indicator on the canteen board: one solid dot, no pulse or halo. Decorative
 * (hidden from screen readers); the "Aktif" pill and the board kicker carry the meaning in text.
 */
export function LiveDot({ tone = 'success' }: LiveDotProps) {
  const styles = useStyles();
  return (
    <View style={styles.root} aria-hidden importantForAccessibility="no-hide-descendants">
      <View style={[styles.dot, tone === 'hero' ? styles.dotHero : null]} />
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  root: {
    width: t.layout.canteenLiveDotBox,
    height: t.layout.canteenLiveDotBox,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: {
    width: t.layout.canteenLiveDot,
    height: t.layout.canteenLiveDot,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.success,
  },
  dotHero: { backgroundColor: t.colors.onHero },
}));
