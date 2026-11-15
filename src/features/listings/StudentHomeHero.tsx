import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import {
  AppText,
  Avatar,
  CountUp,
  easeInOut,
  easeOut,
  Icon,
  PressableScale,
  useMotionEnabled,
} from '@/components';
import { useSession } from '@/features/auth/SessionProvider';
import type { MyImpact, WeeklyImpactDay } from '@/features/impact/api';
import { NotificationBell } from '@/features/notifications/NotificationBell';
import { campus } from '@/config/campus';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { formatRupiah } from '@/lib/format';
import { makeStyles, useTheme } from '@/theme';

type StudentHomeHeroProps = {
  /** First name of the signed-in student, if loaded. */
  firstName: string;
  /** Number of currently active offers (hero live pill). */
  activeOffers: number;
  impact: MyImpact | undefined;
  impactPending: boolean;
  impactFailed: boolean;
  weekly: WeeklyImpactDay[] | undefined;
  /** Rendered at the bottom of the panel, on the gradient (the Beranda search field). */
  children?: ReactNode;
};

/**
 * Pasar Pagi hero: one gradient panel that carries the greeting, live offer count, savings amount,
 * rescued-portions chip and a real 7-day sparkline. Edge to edge on phones; an inset rounded card
 * from tablet up. The search field sits inside the panel's bottom edge, on the blue.
 */
export function StudentHomeHero({
  firstName,
  activeOffers,
  impact,
  impactPending,
  impactFailed,
  weekly,
  children,
}: StudentHomeHeroProps) {
  const { t } = useTranslation();
  const styles = useStyles();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { breakpoint } = useBreakpoint();
  const { profile } = useSession();
  const wide = breakpoint !== 'phone';
  const desktop = breakpoint === 'desktop';
  const saved =
    !impactPending && !impactFailed && impact !== undefined && impact.picked_up_orders > 0;
  const weeklyTotal = (weekly ?? []).reduce((total, day) => total + day.portions, 0);
  const sparkLabel =
    weeklyTotal > 0
      ? t('student.impactSparkA11y', { count: weeklyTotal })
      : t('student.impactSparkEmpty');
  const impactLabel =
    saved && impact
      ? t('student.impactBlockA11y', {
          amount: formatRupiah(impact.rupiah_saved),
          count: impact.portions_saved,
        })
      : t('student.impactBlockA11yEmpty');

  return (
    <LinearGradient
      colors={[theme.colors.heroFrom, theme.colors.heroTo]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[
        styles.hero,
        wide ? styles.heroCard : styles.heroPhone,
        {
          paddingTop: (wide ? 0 : insets.top) + theme.spacing.lg,
          paddingBottom: wide ? theme.spacing.xl : theme.spacing.lg,
        },
      ]}
      testID="home-hero"
    >
      <View pointerEvents="none" style={styles.auraA} />
      <View pointerEvents="none" style={styles.auraB} />
      <HeroSheen />

      <View style={styles.top}>
        <View style={styles.identity}>
          <AppText
            variant={desktop ? 'metricLg' : 'titleLg'}
            color="onHero"
            role="heading"
            aria-level={1}
            numberOfLines={1}
          >
            {firstName ? t('student.greetingHello', { name: firstName }) : t('nav.home')}
          </AppText>
          <View style={styles.campusRow}>
            <Icon name="map-pin" size="xs" color="onHeroMuted" />
            <AppText variant="labelSm" color="onHeroMuted" numberOfLines={1}>
              {t('student.campusLabel', { campus: campus.shortName })}
            </AppText>
          </View>
        </View>
        <View style={styles.actions}>
          <NotificationBell tone="hero" />
          {profile ? (
            <PressableScale
              onPress={() => router.navigate('/student/settings')}
              accessibilityRole="link"
              accessibilityLabel={t('student.avatarA11y', { name: profile.display_name })}
            >
              <Avatar name={profile.display_name} onHero />
            </PressableScale>
          ) : null}
        </View>
      </View>

      {activeOffers > 0 ? (
        <View style={styles.livePill}>
          <LiveDot />
          <AppText variant="labelMd" color="onHeroMuted">
            {t('student.liveOffers', { count: activeOffers })}
          </AppText>
        </View>
      ) : null}

      <View style={styles.savings}>
        <View style={styles.savingsMain}>
          <AppText variant="labelMd" color="onHeroMuted">
            {t('student.savedTitle')}
          </AppText>
          {impactPending ? (
            <View style={styles.amountPlaceholder} aria-hidden />
          ) : saved && impact ? (
            <CountUp
              value={impact.rupiah_saved}
              format={formatRupiah}
              variant="metricXl"
              color="onHero"
              numberOfLines={1}
              adjustsFontSizeToFit
              testID="home-saved"
            />
          ) : (
            <AppText variant="bodyMedium" color="onHeroMuted">
              {t('student.savedEmpty')}
            </AppText>
          )}
          {saved && impact ? (
            <View style={styles.savedChip}>
              <Icon name="leaf" size="xs" color="onHeroSuccess" />
              <AppText variant="labelSm" color="onHeroSuccess" numberOfLines={1}>
                {t('student.savedChip', { count: impact.portions_saved })}
              </AppText>
            </View>
          ) : null}
        </View>

        <PressableScale
          onPress={() => router.navigate('/student/impact')}
          accessibilityRole="button"
          accessibilityLabel={impactLabel}
          style={[styles.side, desktop ? styles.sideBlock : null]}
          testID="home-impact-block"
        >
          <View style={styles.impactLink}>
            <AppText variant="labelMd" color="onHero">
              {t('student.impactLink')}
            </AppText>
            <Icon name="arrow-up-right" size="xs" color="onHero" />
          </View>
          <WeeklySpark days={weekly} label={sparkLabel} wide={desktop} />
          <AppText variant="labelSm" color="onHeroMuted">
            {t('impact.last7Days')}
          </AppText>
        </PressableScale>
      </View>

      {children ? <View style={styles.searchSlot}>{children}</View> : null}
    </LinearGradient>
  );
}

/** One repeated soft pulse on the live status dot (opacity only, off with reduced motion). */
function LiveDot() {
  const styles = useStyles();
  const theme = useTheme();
  const motionEnabled = useMotionEnabled();
  const pulse = useSharedValue(1);

  useEffect(() => {
    if (!motionEnabled) {
      pulse.set(1);
      return;
    }
    pulse.set(
      withRepeat(
        withTiming(0.35, {
          duration: theme.motion.heroLivePulseMs / 2,
          easing: easeInOut,
        }),
        -1,
        true,
      ),
    );
  }, [motionEnabled, pulse, theme.motion.heroLivePulseMs]);

  const animated = useAnimatedStyle(() => ({ opacity: pulse.get() }));
  return <Animated.View style={[styles.liveDot, animated]} />;
}

/** The 7 bars are always drawn; real portions set their height, today is highlighted. */
function WeeklySpark({
  days,
  label,
  wide = false,
}: {
  days: WeeklyImpactDay[] | undefined;
  label: string;
  /** Desktop tile: wider bars so the sparkline fills the stat card instead of hugging one corner. */
  wide?: boolean;
}) {
  const styles = useStyles();
  const theme = useTheme();
  const slots = normalizeWeek(days);
  const max = Math.max(0, ...slots.map((slot) => slot.portions));
  const empty = max === 0;
  return (
    <View
      style={[styles.spark, wide ? styles.sparkWide : null]}
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}
      testID="home-weekly-spark"
    >
      {slots.map((slot, index) => (
        <SparkBar
          key={slot.day}
          height={
            empty
              ? theme.spacing.sm
              : Math.max(
                  theme.spacing.xs,
                  Math.round((slot.portions / max) * theme.layout.heroSparkHeight),
                )
          }
          today={!empty && index === slots.length - 1}
          index={index}
          wide={wide}
        />
      ))}
    </View>
  );
}

function SparkBar({
  height,
  today,
  index,
  wide,
}: {
  height: number;
  today: boolean;
  index: number;
  wide: boolean;
}) {
  const styles = useStyles();
  const theme = useTheme();
  const motionEnabled = useMotionEnabled();
  const progress = useSharedValue(motionEnabled ? 0 : 1);

  useEffect(() => {
    if (!motionEnabled) {
      progress.set(1);
      return;
    }
    progress.set(
      withDelay(
        index * theme.motion.sparkStaggerMs,
        withTiming(1, { duration: theme.motion.sparkGrowMs, easing: easeOut }),
      ),
    );
  }, [index, motionEnabled, progress, theme.motion.sparkGrowMs, theme.motion.sparkStaggerMs]);

  // Grows from the baseline: half the height back while scaling around the centre.
  const animated = useAnimatedStyle(() => {
    const p = progress.get();
    return {
      opacity: p,
      transform: [{ translateY: ((1 - p) * height) / 2 }, { scaleY: p }],
    };
  });

  return (
    <Animated.View
      style={[
        styles.sparkBar,
        wide ? styles.sparkBarWide : null,
        { height },
        today ? styles.sparkBarToday : null,
        animated,
      ]}
    />
  );
}

/** Keeps seven slots when the week has not loaded: the newest day stays last (today). */
function normalizeWeek(days: WeeklyImpactDay[] | undefined): WeeklyImpactDay[] {
  const list = days ?? [];
  if (list.length >= 7) return list.slice(-7);
  const pad = Array.from({ length: 7 - list.length }, (_, index) => ({
    day: `empty-${index}`,
    portions: 0,
    rupiah_saved: 0,
  }));
  return [...pad, ...list];
}

/** One soft light sweep across the gradient at mount (skipped with reduced motion). */
function HeroSheen() {
  const styles = useStyles();
  const theme = useTheme();
  const motionEnabled = useMotionEnabled();
  const { width } = useBreakpoint();
  const travel = useSharedValue(-1000);
  const bandWidth = Math.max(80, Math.round(width * 0.32));

  useEffect(() => {
    if (!motionEnabled) return;
    // Start fully off the left edge, then sweep across after the short delay.
    travel.set(-bandWidth * 2);
    travel.set(
      withDelay(
        theme.motion.heroSheenDelayMs,
        withTiming(width + bandWidth * 2, {
          duration: theme.motion.heroSheenMs,
          easing: easeOut,
        }),
      ),
    );
  }, [
    bandWidth,
    motionEnabled,
    theme.motion.heroSheenDelayMs,
    theme.motion.heroSheenMs,
    travel,
    width,
  ]);

  const animated = useAnimatedStyle(() => ({ transform: [{ translateX: travel.get() }] }));

  if (!motionEnabled) return null;
  return (
    <Animated.View
      pointerEvents="none"
      aria-hidden
      style={[styles.sheen, { width: bandWidth }, animated]}
    />
  );
}

const useStyles = makeStyles((t) => ({
  hero: {
    overflow: 'hidden',
    paddingHorizontal: t.layout.gutter,
    gap: t.spacing.md,
  },
  heroPhone: { paddingHorizontal: t.spacing.lg },
  heroCard: {
    marginHorizontal: t.layout.gutter,
    marginTop: t.spacing.lg,
    paddingHorizontal: t.spacing.xl,
    borderRadius: t.radius.sheet,
  },
  auraA: {
    position: 'absolute',
    top: -150,
    right: -110,
    width: 300,
    height: 300,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.heroGlow,
  },
  auraB: {
    position: 'absolute',
    bottom: -190,
    left: -120,
    width: 280,
    height: 280,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.heroDotGlow,
  },
  sheen: {
    position: 'absolute',
    top: -100,
    bottom: -100,
    left: 0,
    backgroundColor: t.colors.heroGlow,
    transform: [{ rotate: '16deg' }],
  },
  top: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: t.spacing.md,
  },
  identity: { flex: 1, minWidth: 0, gap: t.spacing.xs / 2 },
  campusRow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs },
  actions: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  livePill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
    paddingHorizontal: t.spacing.md,
    paddingVertical: t.spacing.xs,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.heroTile,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.heroDot,
  },
  savings: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: t.spacing.lg,
    marginTop: t.spacing.xs,
  },
  savingsMain: { flex: 1, minWidth: 0, gap: t.spacing.xs / 2 },
  amountPlaceholder: {
    width: '65%',
    height: t.type.metricXl.lineHeight,
    borderRadius: t.radius.sm,
    backgroundColor: t.colors.heroTile,
  },
  savedChip: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.xs,
    marginTop: t.spacing.xs,
    paddingHorizontal: t.spacing.md,
    paddingVertical: t.spacing.xs,
    borderRadius: t.radius.pill,
    borderWidth: t.layout.hairline,
    borderColor: t.colors.heroSuccessBorder,
    backgroundColor: t.colors.heroSuccessSoft,
  },
  side: { flexShrink: 0, alignItems: 'flex-end', gap: t.spacing.xs },
  // Desktop: a labelled stat tile that hugs its content, so the sparkline and the caption fill it
  // instead of leaving a wide empty right side on the hero.
  sideBlock: {
    alignItems: 'flex-start',
    paddingVertical: t.spacing.md,
    paddingHorizontal: t.spacing.lg,
    borderRadius: t.radius.lg,
    backgroundColor: t.colors.heroTile,
    gap: t.spacing.sm,
  },
  searchSlot: { marginTop: t.spacing.xs },
  impactLink: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs / 2 },
  spark: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    height: t.layout.heroSparkHeight,
    gap: t.spacing.xs,
  },
  // Desktop tile: wider bars and a larger gap so the seven bars read as a chart and fill the card.
  sparkWide: { gap: t.spacing.sm },
  sparkBar: {
    width: t.layout.heroSparkBarWidth,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.heroSpark,
  },
  sparkBarWide: { width: t.layout.heroSparkBarWidth + t.spacing.xs / 2 },
  sparkBarToday: { backgroundColor: t.colors.heroDot },
}));
