import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import {
  AppText,
  ErrorState,
  FadeRise,
  Icon,
  Skeleton,
  easeOut,
  useMotionEnabled,
} from '@/components';
import { formatRelative, formatRupiah } from '@/lib/format';
import { rpcErrorText } from '@/lib/rpcErrors';
import { makeStyles, useTheme } from '@/theme';

import type { CanteenBreakdownRow } from './api';
import { SectionCard } from './SectionCard';

type CanteenBreakdownProps = {
  rows: CanteenBreakdownRow[] | undefined;
  error?: unknown;
  onRetry: () => void;
};

/**
 * Each canteen as a soft soil bed: leaf, name, portions, a share bar and the money that bed saved.
 * Beds grow in order, biggest first, and every bar is measured against the biggest bed.
 */
export function CanteenBreakdown({ rows, error, onRetry }: CanteenBreakdownProps) {
  const styles = useStyles();
  const { t } = useTranslation();
  const total = (rows ?? []).reduce((sum, row) => sum + row.portions_saved, 0);
  const busiest = Math.max(1, ...(rows ?? []).map((row) => row.portions_saved));

  return (
    <SectionCard
      title={t('impact.canteensTitle')}
      subtitle={
        rows && rows.length > 0
          ? t('impact.canteensSubtitle', { count: rows.length, portions: total })
          : undefined
      }
      testID="impact-canteens"
    >
      {error ? (
        <ErrorState message={rpcErrorText(t, error)} onRetry={onRetry} />
      ) : rows === undefined ? (
        <View style={styles.beds} aria-hidden>
          {[0, 1, 2].map((index) => (
            <Skeleton key={index} height={74} radius="lg" />
          ))}
        </View>
      ) : (
        <View style={styles.beds}>
          {rows.map((row, index) => (
            <FadeRise key={row.canteen_id} index={index}>
              <Bed row={row} share={row.portions_saved / busiest} index={index} />
            </FadeRise>
          ))}
        </View>
      )}
    </SectionCard>
  );
}

function Bed({ row, share, index }: { row: CanteenBreakdownRow; share: number; index: number }) {
  const styles = useStyles();
  const theme = useTheme();
  const { t, i18n } = useTranslation();
  const motionEnabled = useMotionEnabled();
  const grow = useSharedValue(motionEnabled ? 0 : share);

  useEffect(() => {
    if (!motionEnabled) {
      grow.set(share);
      return;
    }
    grow.set(
      withDelay(
        theme.motion.impactRailDelayMs + index * theme.motion.impactStemDelayMs,
        withTiming(share, { duration: theme.motion.impactRailMs, easing: easeOut }),
      ),
    );
  }, [
    grow,
    index,
    motionEnabled,
    share,
    theme.motion.impactRailDelayMs,
    theme.motion.impactRailMs,
    theme.motion.impactStemDelayMs,
  ]);

  const fill = useAnimatedStyle(() => ({ transform: [{ scaleX: grow.get() }] }));

  return (
    <View style={styles.bed}>
      <View style={styles.top}>
        <View style={styles.leaf}>
          <Icon name="leaf" size="xs" color="success" />
        </View>
        <AppText variant="labelMd" numberOfLines={1} style={styles.name}>
          {row.canteen_name}
        </AppText>
        <AppText variant="labelMd" style={styles.value}>
          {t('impact.canteenPortions', { count: row.portions_saved })}
        </AppText>
      </View>
      <View style={styles.bar} aria-hidden>
        <Animated.View style={[styles.barFill, fill]} />
      </View>
      <View style={styles.meta}>
        <AppText variant="captionXs" color="textMuted">
          {t('impact.canteenSaved', { amount: formatRupiah(row.rupiah_saved) })}
        </AppText>
        <AppText variant="captionXs" color="textMuted">
          {formatRelative(row.last_pickup_at, i18n.language)}
        </AppText>
      </View>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  beds: { gap: t.spacing.sm },
  bed: {
    gap: t.spacing.xs,
    paddingHorizontal: t.spacing.md,
    paddingVertical: t.spacing.sm + t.spacing.xs / 2,
    borderRadius: t.radius.lg,
    backgroundColor: t.colors.surfaceAlt,
  },
  top: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  leaf: {
    width: t.spacing.lgx,
    height: t.spacing.lgx,
    borderRadius: t.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.successSoft,
  },
  name: { flex: 1, minWidth: 0, fontWeight: t.type.bodyStrong.fontWeight },
  value: { fontVariant: ['tabular-nums'] },
  bar: {
    height: t.layout.impactCanteenBarHeight,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.surface,
    overflow: 'hidden',
  },
  barFill: {
    flex: 1,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.primaryBright,
    transformOrigin: 'left center',
  },
  meta: { flexDirection: 'row', justifyContent: 'space-between', gap: t.spacing.sm },
}));
