import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';

import { AppText, Icon, easeOut, useMotionEnabled } from '@/components';
import { formatCount, weekdayShort } from '@/lib/format';
import { makeStyles, useTheme } from '@/theme';

type Day = { day: string; portions: number };

function VerticalBar({
  day,
  portions,
  most,
  index,
  today,
}: {
  day: string;
  portions: number;
  most: number;
  index: number;
  today: boolean;
}) {
  const styles = useStyles();
  const theme = useTheme();
  const { t, i18n } = useTranslation();
  const motionEnabled = useMotionEnabled();
  const fraction = most > 0 ? portions / most : 0;
  const progress = useSharedValue(motionEnabled ? 0 : fraction);

  useEffect(() => {
    if (!motionEnabled) {
      progress.set(fraction);
      return;
    }
    progress.set(
      withDelay(
        index * theme.motion.staggerMs,
        withTiming(fraction, { duration: theme.motion.slow, easing: easeOut }),
      ),
    );
  }, [fraction, index, motionEnabled, progress, theme.motion.slow, theme.motion.staggerMs]);

  const grow = useAnimatedStyle(() => ({ transform: [{ scaleY: progress.get() }] }));
  const height = Math.max(
    theme.layout.adminBarMin,
    fraction * (theme.layout.adminChartHeight - theme.spacing.xl),
  );
  const empty = portions === 0;

  return (
    <View
      style={styles.chartCol}
      accessible
      accessibilityLabel={t('admin.detail.barA11y', {
        day: weekdayShort(day, i18n.language),
        count: formatCount(portions, i18n.language),
      })}
    >
      <AppText variant="captionXs" color={today ? 'primaryText' : 'textMuted'} style={styles.value}>
        {formatCount(portions, i18n.language)}
      </AppText>
      <View style={styles.barArea}>
        <Animated.View
          style={[
            styles.bar,
            { height },
            empty ? styles.barEmpty : today ? styles.barToday : styles.barPast,
            grow,
          ]}
        />
      </View>
      <AppText variant="captionXs" color={today ? 'primaryText' : 'textMuted'}>
        {weekdayShort(day, i18n.language)}
      </AppText>
    </View>
  );
}

/** Seven labelled bars (value above, weekday below); today is the last column and the accent. */
export function WeeklyBars({ days }: { days: readonly Day[] }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const most = Math.max(0, ...days.map((d) => d.portions));
  const todayIndex = days.length - 1;

  if (most === 0) {
    return (
      <View style={styles.empty}>
        <View style={styles.emptyIcon}>
          <Icon name="chart-column" size="lg" color="textMuted" />
        </View>
        <AppText variant="bodyMedium" color="textMuted" align="center">
          {t('admin.detail.weeklyEmpty')}
        </AppText>
      </View>
    );
  }

  return (
    <View style={styles.chart}>
      {days.map((d, index) => (
        <VerticalBar
          key={d.day}
          day={d.day}
          portions={d.portions}
          most={most}
          index={index}
          today={index === todayIndex}
        />
      ))}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  chart: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: t.spacing.sm,
    marginTop: t.spacing.lg,
  },
  chartCol: { flex: 1, alignItems: 'center', gap: t.spacing.xs, minWidth: 0 },
  value: { fontVariant: ['tabular-nums'] },
  barArea: {
    height: t.layout.adminChartHeight,
    width: '100%',
    justifyContent: 'flex-end',
    alignItems: 'center',
    borderBottomWidth: t.layout.hairline,
    borderBottomColor: t.colors.border,
  },
  bar: {
    width: '100%',
    maxWidth: t.layout.adminBarWidth,
    borderRadius: t.radius.pill,
    transformOrigin: 'bottom center',
  },
  barPast: { backgroundColor: t.colors.primaryBright, opacity: t.opacity.faint },
  barToday: { backgroundColor: t.colors.primary },
  barEmpty: { backgroundColor: t.colors.stockTrack },
  empty: {
    marginTop: t.spacing.lg,
    paddingVertical: t.spacing.xxl,
    paddingHorizontal: t.spacing.xl,
    borderRadius: t.radius.card,
    borderWidth: t.layout.hairline,
    borderStyle: 'dashed',
    borderColor: t.colors.borderInput,
    alignItems: 'center',
    gap: t.spacing.md,
  },
  emptyIcon: {
    width: t.layout.iconTile,
    height: t.layout.iconTile,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
