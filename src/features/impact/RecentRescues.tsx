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
  PhotoThumb,
  Skeleton,
  easeOut,
  useMotionEnabled,
} from '@/components';
import { formatRelative, formatRupiah } from '@/lib/format';
import { rpcErrorText } from '@/lib/rpcErrors';
import { makeStyles, useTheme } from '@/theme';

import type { RecentRescue } from './api';
import { SectionCard } from './SectionCard';

type RecentRescuesProps = {
  rescues: RecentRescue[] | undefined;
  error?: unknown;
  onRetry: () => void;
  onViewAll: () => void;
};

/**
 * The vine: recent rescues hanging from one line that draws down the card. The newest rescue is
 * the green node; every row keeps its real photo, canteen and saved amount.
 */
export function RecentRescues({ rescues, error, onRetry, onViewAll }: RecentRescuesProps) {
  const styles = useStyles();
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const motionEnabled = useMotionEnabled();
  const draw = useSharedValue(motionEnabled ? 0 : 1);

  useEffect(() => {
    if (!motionEnabled) {
      draw.set(1);
      return;
    }
    draw.set(
      withDelay(
        theme.motion.impactVineDelayMs,
        withTiming(1, { duration: theme.motion.impactVineMs, easing: easeOut }),
      ),
    );
  }, [draw, motionEnabled, theme.motion.impactVineDelayMs, theme.motion.impactVineMs]);

  const vine = useAnimatedStyle(() => ({ transform: [{ scaleY: draw.get() }] }));

  return (
    <SectionCard
      title={t('impact.recentTitle')}
      subtitle={t('impact.recentSubtitle')}
      action={{
        label: t('impact.recentAll'),
        onPress: onViewAll,
        accessibilityLabel: t('impact.recentAllA11y'),
      }}
      testID="impact-recent"
    >
      {error ? (
        <ErrorState message={rpcErrorText(t, error)} onRetry={onRetry} />
      ) : rescues === undefined ? (
        <View style={styles.list} aria-hidden>
          {[0, 1, 2].map((index) => (
            <View key={index} style={styles.row}>
              <Skeleton
                width={theme.layout.impactRecentThumb}
                height={theme.layout.impactRecentThumb}
                radius="pill"
              />
              <View style={styles.flex}>
                <Skeleton width="70%" height={theme.spacing.lg} />
                <Skeleton width="45%" height={theme.spacing.md} />
              </View>
            </View>
          ))}
        </View>
      ) : (
        <View style={styles.list}>
          <Animated.View style={[styles.vine, vine]} aria-hidden />
          {rescues.map((rescue, index) => (
            <FadeRise key={rescue.order_id} index={index}>
              <View style={styles.row} testID={`rescue-${rescue.order_id}`}>
                <View style={[styles.dot, index === 0 ? styles.dotFirst : null]} aria-hidden />
                <PhotoThumb
                  path={rescue.photo_path}
                  label={rescue.listing_title}
                  category={rescue.category}
                  variant="thumb"
                  style={styles.thumb}
                />
                <View style={styles.flex}>
                  <AppText variant="bodyMedium" numberOfLines={1} style={styles.title}>
                    {rescue.listing_title}
                  </AppText>
                  <AppText variant="labelSm" color="textMuted" numberOfLines={1}>
                    {t('impact.recentMeta', {
                      canteen: rescue.canteen_name,
                      time: formatRelative(rescue.picked_up_at, i18n.language),
                    })}
                  </AppText>
                </View>
                <View style={styles.amount}>
                  <AppText variant="labelMd" color="success">
                    {formatRupiah(rescue.rupiah_saved)}
                  </AppText>
                  <AppText variant="captionXs" color="textMuted">
                    {t('impact.savedLabel')}
                  </AppText>
                </View>
              </View>
            </FadeRise>
          ))}
        </View>
      )}
    </SectionCard>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1, minWidth: 0, gap: t.spacing.xs / 2 },
  list: {
    position: 'relative',
    paddingLeft: t.layout.impactVineInset,
    gap: t.spacing.sm,
  },
  vine: {
    position: 'absolute',
    left: t.layout.impactVineLeft,
    top: t.spacing.sm,
    bottom: t.spacing.sm,
    width: t.layout.impactVineWidth,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.surfaceAlt,
    transformOrigin: 'center top',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    minHeight: t.layout.impactRecentThumb,
  },
  dot: {
    position: 'absolute',
    left:
      t.layout.impactVineLeft -
      t.layout.impactVineInset +
      (t.layout.impactVineWidth - t.layout.impactVineDot) / 2,
    top: '50%',
    marginTop: -t.layout.impactVineDot / 2,
    width: t.layout.impactVineDot,
    height: t.layout.impactVineDot,
    borderRadius: t.radius.pill,
    borderWidth: t.layout.hairline * 2,
    borderColor: t.colors.primary,
    backgroundColor: t.colors.surface,
  },
  dotFirst: {
    borderColor: t.colors.success,
    backgroundColor: t.colors.success,
    borderWidth: 0,
  },
  thumb: {
    width: t.layout.impactRecentThumb,
    height: t.layout.impactRecentThumb,
    borderRadius: t.radius.pill,
  },
  title: { fontWeight: t.type.bodyStrong.fontWeight },
  amount: { alignItems: 'flex-end', gap: t.spacing.xs / 2 },
}));
