import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import { AppText, ErrorState, Skeleton, easeOut, useMotionEnabled } from '@/components';
import { useNow } from '@/hooks/useNow';
import { formatRupiah, jakartaDate, weekdayShort } from '@/lib/format';
import { rpcErrorText } from '@/lib/rpcErrors';
import { makeStyles, useTheme } from '@/theme';

import type { WeekImpactRow } from './api';
import { dayKeyOf, formatWeekRange, stemShare } from './format';
import { SectionCard } from './SectionCard';

type WeekCardProps = {
  days: WeekImpactRow[] | undefined;
  error?: unknown;
  onRetry: () => void;
  onSetGoal: () => void;
};

/**
 * This calendar week as seven stems. Each stem grows from the soil after the last one, today stays
 * blue, and the weekly goal fills a soil rail underneath the numbers.
 */
export function WeekCard({ days, error, onRetry, onSetGoal }: WeekCardProps) {
  const styles = useStyles();
  const { t, i18n } = useTranslation();
  const nowMs = useNow(60_000);
  const first = days?.[0];

  if (error) {
    return (
      <SectionCard title={t('impact.weekTitle')} testID="impact-week">
        <ErrorState message={rpcErrorText(t, error)} onRetry={onRetry} />
      </SectionCard>
    );
  }
  if (!first) {
    return (
      <SectionCard title={t('impact.weekTitle')} testID="impact-week">
        <Skeleton height={64} radius="lg" />
        <Skeleton height={120} radius="lg" />
      </SectionCard>
    );
  }

  const goal = Math.max(1, first.weekly_goal_portions);
  const reached = first.week_portions >= goal;
  const today = jakartaDate(nowMs);
  const busiest = Math.max(1, ...days.map((day) => day.portions));
  const diff = first.week_portions - first.previous_week_portions;
  const comparison =
    first.week_portions === 0 && first.previous_week_portions === 0
      ? null
      : first.previous_week_portions === 0
        ? { text: t('impact.compareFirst'), positive: true }
        : diff > 0
          ? { text: t('impact.compareUp', { count: diff }), positive: true }
          : diff === 0
            ? { text: t('impact.compareSame'), positive: false }
            : { text: t('impact.compareDown', { count: Math.abs(diff) }), positive: false };

  const chartLabel = t('impact.weekChartA11y', {
    summary: days
      .map((day) =>
        day.portions > 0
          ? t('impact.weekDayA11y', {
              day: weekdayShort(day.day, i18n.language),
              count: day.portions,
            })
          : t('impact.weekDayEmptyA11y', { day: weekdayShort(day.day, i18n.language) }),
      )
      .join(', '),
  });

  return (
    <SectionCard
      title={t('impact.weekTitle')}
      subtitle={formatWeekRange(first.week_start, first.week_end, i18n.language)}
      action={{
        label: t('impact.setGoal'),
        onPress: onSetGoal,
        accessibilityLabel: t('impact.setGoalA11y', { goal }),
        icon: 'plus',
      }}
      testID="impact-week"
    >
      <View style={styles.goalLine}>
        <AppText variant="labelMd" style={styles.flex}>
          {reached
            ? t('impact.goalReached')
            : t('impact.goalProgress', { done: first.week_portions, goal })}
        </AppText>
        {comparison ? (
          <AppText
            variant="captionXs"
            color={comparison.positive ? 'success' : 'textMuted'}
            style={styles.flexShrink}
            numberOfLines={1}
          >
            {comparison.text}
          </AppText>
        ) : null}
      </View>

      <GoalRail
        value={first.week_portions}
        goal={goal}
        reached={reached}
        label={t('impact.goalA11y', { done: first.week_portions, goal })}
      />

      <View
        style={styles.stems}
        accessible
        accessibilityRole="image"
        accessibilityLabel={chartLabel}
        testID="impact-stems"
      >
        <View style={styles.soilLine} aria-hidden />
        <View style={styles.stemRow}>
          {days.map((day, index) => (
            <Stem
              key={day.day}
              day={day.day}
              portions={day.portions}
              height={Math.round(stemShare(day.portions, busiest) * 100)}
              index={index}
              today={day.day === today}
            />
          ))}
        </View>
      </View>

      <View style={styles.foot}>
        <View style={styles.footItem}>
          <AppText variant="labelSm" color="success" style={styles.strong}>
            {formatRupiah(first.week_rupiah_saved)}
          </AppText>
          <AppText variant="labelSm" color="textMuted">
            {t('impact.weekSavedSuffix')}
          </AppText>
        </View>
        <AppText variant="labelSm" color="textMuted">
          {first.week_canteens > 0
            ? t('impact.weekCanteens', { count: first.week_canteens })
            : t('impact.weekCanteensNone')}
        </AppText>
      </View>
    </SectionCard>
  );
}

/** Soil rail: the share of the weekly goal, filled left to right and green once it is reached. */
function GoalRail({
  value,
  goal,
  reached,
  label,
}: {
  value: number;
  goal: number;
  reached: boolean;
  label: string;
}) {
  const styles = useStyles();
  const theme = useTheme();
  const motionEnabled = useMotionEnabled();
  const target = Math.min(1, value / goal);
  const progress = useSharedValue(motionEnabled ? 0 : target);

  useEffect(() => {
    if (!motionEnabled) {
      progress.set(target);
      return;
    }
    progress.set(
      withDelay(
        theme.motion.impactRailDelayMs,
        withTiming(target, { duration: theme.motion.impactRailMs, easing: easeOut }),
      ),
    );
  }, [motionEnabled, progress, target, theme.motion.impactRailDelayMs, theme.motion.impactRailMs]);

  const fill = useAnimatedStyle(() => ({ transform: [{ scaleX: progress.get() }] }));
  return (
    <View
      style={styles.rail}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: goal, now: Math.min(value, goal) }}
      accessibilityLabel={label}
      testID="impact-goal-rail"
    >
      <Animated.View
        style={[styles.railFill, reached ? styles.railFillReached : null, fill]}
        aria-hidden
      />
    </View>
  );
}

/** One day's stem; a zero day keeps only a small stub on the soil. */
function Stem({
  day,
  portions,
  height,
  index,
  today,
}: {
  day: string;
  portions: number;
  height: number;
  index: number;
  today: boolean;
}) {
  const styles = useStyles();
  const theme = useTheme();
  const { t } = useTranslation();
  const motionEnabled = useMotionEnabled();
  const grow = useSharedValue(motionEnabled ? 0.06 : 1);
  const delay = index * theme.motion.impactStemDelayMs;
  const stemHeight = Math.max(
    theme.layout.impactStemStub,
    Math.round((height / 100) * theme.layout.weekBarsHeight),
  );

  useEffect(() => {
    if (!motionEnabled) {
      grow.set(1);
      return;
    }
    grow.set(
      withDelay(delay, withTiming(1, { duration: theme.motion.impactStemMs, easing: easeOut })),
    );
  }, [delay, grow, motionEnabled, theme.motion.impactStemMs]);

  const stem = useAnimatedStyle(() => ({
    opacity: portions > 0 ? 0.35 + grow.get() * 0.65 : 1,
    transform: [{ scaleY: grow.get() }],
  }));

  return (
    <View style={styles.stemCol} aria-hidden>
      <View style={styles.stemArea}>
        {portions > 0 ? (
          <Animated.View
            style={[styles.stem, today ? styles.stemToday : null, { height: stemHeight }, stem]}
          />
        ) : (
          <View style={styles.stemStub} />
        )}
      </View>
      <AppText
        variant="captionXs"
        color={today ? 'text' : 'textMuted'}
        style={today ? styles.todayLabel : null}
      >
        {t(`impact.dayShort.${dayKeyOf(day)}`)}
      </AppText>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1, minWidth: 0 },
  flexShrink: { flexShrink: 1 },
  goalLine: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: t.spacing.sm,
  },
  rail: {
    height: t.layout.impactGoalRailHeight,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.surfaceAlt,
    overflow: 'hidden',
  },
  railFill: {
    flex: 1,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.primaryBright,
    transformOrigin: 'left center',
  },
  railFillReached: { backgroundColor: t.colors.success },
  stems: { position: 'relative' },
  soilLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: t.spacing.lg + t.spacing.xs,
    height: t.layout.hairline,
    backgroundColor: t.colors.border,
  },
  stemRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: t.spacing.xs,
  },
  stemCol: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    gap: t.spacing.xs + t.spacing.xs / 2,
  },
  stemArea: {
    width: '100%',
    height: t.layout.weekBarsHeight,
    alignItems: 'center',
    justifyContent: 'flex-end',
    position: 'relative',
  },
  stem: {
    width: t.layout.impactStemWidth,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.primaryBright,
    transformOrigin: 'center bottom',
  },
  stemToday: { backgroundColor: t.colors.primary },
  stemStub: {
    width: t.layout.impactStemWidth,
    height: t.layout.impactStemStub,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.stockTrack,
  },
  todayLabel: { fontWeight: t.type.bodyStrong.fontWeight },
  foot: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: t.spacing.md,
    rowGap: t.spacing.xs,
    paddingTop: t.spacing.md,
    borderTopWidth: t.layout.hairline,
    borderStyle: 'dashed',
    borderTopColor: t.colors.borderInput,
  },
  footItem: {
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    columnGap: t.spacing.xs,
  },
  strong: { fontWeight: t.type.bodyStrong.fontWeight },
}));
