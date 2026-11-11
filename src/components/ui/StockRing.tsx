import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { makeStyles, useTheme } from '@/theme';

import { AppText } from './AppText';
import { PopOnChange } from './PopOnChange';

type StockRingProps = {
  available: number;
  /** Portions the canteen put up for rescue; the ring's denominator. */
  total: number;
  testID?: string;
};

/**
 * Portions left as a ring: the number inside, "dari N" below it. The arc is the share still
 * available and turns urgency-colored when only a fifth or less is left. It pulses when Realtime
 * changes the number (never with reduced motion). No pips: the ring carries the same proportion.
 */
export function StockRing({ available, total, testID }: StockRingProps) {
  const { t } = useTranslation();
  const styles = useStyles();
  const theme = useTheme();
  const size = theme.layout.stockRing;
  const stroke = theme.layout.stockRingStroke;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const share = total > 0 ? Math.max(0, Math.min(1, available / total)) : 0;
  const low = share > 0 && share <= 0.2;

  return (
    <View
      style={[styles.wrap, { width: size, height: size }]}
      accessible
      accessibilityLabel={t('listings.stockRingA11y', { available, total })}
      testID={testID}
    >
      <Svg width={size} height={size} style={styles.svg} aria-hidden>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={theme.colors.surfaceAlt}
          strokeWidth={stroke}
        />
        {share > 0 ? (
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={low ? theme.colors.urgency : theme.colors.primary}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={`${circumference} ${circumference}`}
            strokeDashoffset={circumference * (1 - share)}
          />
        ) : null}
      </Svg>
      <View style={styles.center} pointerEvents="none">
        <PopOnChange trigger={available} from={theme.motion.pulseScale}>
          <AppText variant="metricLg" color={low ? 'urgency' : 'text'} style={styles.number}>
            {available}
          </AppText>
        </PopOnChange>
        <AppText variant="captionXs" color="textMuted">
          {t('listings.stockRingTotal', { total })}
        </AppText>
      </View>
    </View>
  );
}

const useStyles = makeStyles(() => ({
  wrap: { alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  svg: { transform: [{ rotate: '-90deg' }] },
  center: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
  },
  number: { fontVariant: ['tabular-nums'] },
}));
