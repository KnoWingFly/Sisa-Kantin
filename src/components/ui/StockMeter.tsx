import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { makeStyles, useTheme } from '@/theme';

import { AppText } from './AppText';
import { useMotionEnabled } from './useMotion';

type StockMeterProps = { available: number; total: number; testID?: string };

/**
 * "Sisa 3 porsi" with a small bar. When Realtime changes the stock the number briefly pulses,
 * so the change is noticed (no movement with reduced motion).
 */
export function StockMeter({ available, total, testID }: StockMeterProps) {
  const { t } = useTranslation();
  const styles = useStyles();
  const theme = useTheme();
  const motionEnabled = useMotionEnabled();
  const pulse = useSharedValue(1);
  const previous = useRef(available);

  useEffect(() => {
    if (previous.current !== available && motionEnabled) {
      pulse.set(
        withSequence(
          withTiming(theme.motion.pulseScale, { duration: theme.motion.fast }),
          withTiming(1, { duration: theme.motion.base }),
        ),
      );
    }
    previous.current = available;
  }, [available, motionEnabled, pulse, theme.motion]);

  const animated = useAnimatedStyle(() => ({ transform: [{ scale: pulse.get() }] }));
  const soldOut = available <= 0;
  const ratio = total > 0 ? Math.max(0, Math.min(1, available / total)) : 0;
  const label = soldOut ? t('listings.soldOut') : t('listings.stockLeft', { count: available });

  return (
    <View style={styles.wrap} testID={testID}>
      <Animated.View style={[styles.labelWrap, animated]}>
        <AppText variant="bodyStrong" color={soldOut ? 'danger' : 'text'} style={styles.tabular}>
          {label}
        </AppText>
      </Animated.View>
      <View style={styles.track} aria-hidden importantForAccessibility="no-hide-descendants">
        <View
          style={[styles.fill, soldOut ? styles.fillEmpty : null, { width: `${ratio * 100}%` }]}
        />
      </View>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  wrap: { gap: t.spacing.xs, flexShrink: 1 },
  labelWrap: { alignSelf: 'flex-start' },
  tabular: { fontVariant: ['tabular-nums'] },
  track: {
    height: t.spacing.xs + t.spacing.xs / 2,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.surfaceAlt,
    overflow: 'hidden',
  },
  fill: { height: '100%', borderRadius: t.radius.pill, backgroundColor: t.colors.primary },
  fillEmpty: { backgroundColor: t.colors.danger },
}));
