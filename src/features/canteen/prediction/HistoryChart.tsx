import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import { AppText, easeOut, useMotionEnabled } from '@/components';
import { formatPortions, weekdayShort } from '@/lib/format';
import { makeStyles, useTheme } from '@/theme';

import type { RecentLog } from '../api';

type Bar = {
  key: string;
  value: number;
  label: string;
  predicted: boolean;
};

type HistoryChartProps = {
  /** Newest first, as the API returns them. */
  history: RecentLog[];
  /** Tomorrow's point forecast, already rounded. */
  predicted: number;
  language: string;
  /** Full sentence for screen readers. */
  label: string;
};

/**
 * The last logged leftovers plus tomorrow's estimate. Every bar carries its value and its day, so
 * the chart reads without a legend guess; tomorrow's bar is primary and its label is bold.
 */
export function HistoryChart({ history, predicted, language, label }: HistoryChartProps) {
  const styles = useStyles();
  const { t } = useTranslation();
  const bars: Bar[] = [
    ...[...history].reverse().map((log) => ({
      key: log.log_date,
      value: log.leftover,
      label: weekdayShort(log.log_date, language),
      predicted: false,
    })),
    { key: 'tomorrow', value: predicted, label: t('predictions.tomorrow'), predicted: true },
  ];
  const max = Math.max(1, ...bars.map((bar) => bar.value));

  return (
    <View style={styles.wrap}>
      <View style={styles.head}>
        <AppText variant="captionXs" color="textMuted">
          {t('predictions.historyTitle')}
        </AppText>
        <View style={styles.legend}>
          <LegendItem tone="past" label={t('predictions.legendPast')} />
          <LegendItem tone="tomorrow" label={t('predictions.legendTomorrow')} />
        </View>
      </View>
      <View style={styles.chart} accessible accessibilityLabel={label}>
        {bars.map((bar, index) => (
          <BarView key={bar.key} bar={bar} max={max} index={index} />
        ))}
      </View>
      <View style={styles.labels} aria-hidden>
        {bars.map((bar) => (
          <AppText
            key={bar.key}
            variant="captionXs"
            color={bar.predicted ? 'primaryText' : 'textMuted'}
            align="center"
            numberOfLines={1}
            style={styles.label}
          >
            {bar.label}
          </AppText>
        ))}
      </View>
    </View>
  );
}

function LegendItem({ tone, label }: { tone: 'past' | 'tomorrow'; label: string }) {
  const styles = useStyles();
  return (
    <View style={styles.legendItem}>
      <View style={[styles.swatch, tone === 'tomorrow' ? styles.swatchTomorrow : null]} aria-hidden />
      <AppText variant="captionXs" color="textMuted">
        {label}
      </AppText>
    </View>
  );
}

function BarView({ bar, max, index }: { bar: Bar; max: number; index: number }) {
  const styles = useStyles();
  const theme = useTheme();
  const motionEnabled = useMotionEnabled();
  const progress = useSharedValue(motionEnabled ? 0 : 1);
  const labelSpace = theme.type.captionXs.lineHeight ?? theme.spacing.lg;
  const area = Math.max(theme.spacing.sm, theme.layout.predictionChartHeight - labelSpace - theme.spacing.xs);
  const height = Math.max(theme.spacing.sm, Math.round((bar.value / max) * area));

  useEffect(() => {
    if (!motionEnabled) {
      progress.set(1);
      return;
    }
    progress.set(
      withDelay(
        index * theme.motion.staggerMs,
        withTiming(1, { duration: theme.motion.slow, easing: easeOut }),
      ),
    );
  }, [index, motionEnabled, progress, theme.motion]);

  const grow = useAnimatedStyle(() => ({ transform: [{ scaleY: progress.get() }] }));

  return (
    <View style={styles.slot} aria-hidden>
      <AppText
        variant="captionXs"
        color={bar.predicted ? 'primaryText' : 'textMuted'}
        numberOfLines={1}
        style={styles.value}
      >
        {formatPortions(bar.value)}
      </AppText>
      <Animated.View
        style={[
          styles.bar,
          bar.predicted ? styles.barTomorrow : null,
          { height },
          grow,
        ]}
      />
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  wrap: { gap: t.spacing.sm },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: t.spacing.sm,
  },
  legend: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs },
  swatch: {
    width: t.spacing.sm,
    height: t.spacing.sm,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.stockTrack,
  },
  swatchTomorrow: { backgroundColor: t.colors.primaryBright },
  chart: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    height: t.layout.predictionChartHeight,
    gap: t.spacing.sm,
  },
  slot: {
    flex: 1,
    height: '100%',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: t.spacing.xs,
  },
  value: { fontVariant: ['tabular-nums'] },
  bar: {
    width: '100%',
    borderRadius: t.radius.badge,
    backgroundColor: t.colors.stockTrack,
    transformOrigin: 'center bottom',
  },
  barTomorrow: { backgroundColor: t.colors.primaryBright },
  labels: { flexDirection: 'row', gap: t.spacing.sm },
  label: { flex: 1 },
}));
