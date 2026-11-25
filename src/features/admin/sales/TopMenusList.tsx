import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import { AppText, EmptyState, FadeRise, easeOut, useMotionEnabled } from '@/components';
import { formatCount, formatRupiah } from '@/lib/format';
import { makeStyles, useTheme } from '@/theme';

import type { TopMenu } from '../api';
import type { TopKind } from './derive';

function MenuBar({ portions, most, index }: { portions: number; most: number; index: number }) {
  const styles = useStyles();
  const theme = useTheme();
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
        Math.min(index, theme.motion.staggerMax) * theme.motion.staggerMs,
        withTiming(fraction, { duration: theme.motion.slow, easing: easeOut }),
      ),
    );
  }, [
    fraction,
    index,
    motionEnabled,
    progress,
    theme.motion.slow,
    theme.motion.staggerMs,
    theme.motion.staggerMax,
  ]);

  const grow = useAnimatedStyle(() => ({ transform: [{ scaleX: progress.get() }] }));

  return (
    <View style={styles.track} aria-hidden>
      <Animated.View style={[styles.fill, grow]} />
    </View>
  );
}

type TopMenusListProps = {
  menus: readonly TopMenu[];
  /** Campus-wide (all canteens) or one canteen; changes the share wording. */
  scope: 'campus' | 'canteen';
  kind: TopKind;
};

/**
 * Ranked menus as ruled rows with a proportional portion bar. The RPC caps the list at ten, so the
 * panel states that cap; the share wording names its scope. In the combined stream the row also
 * shows how many portions came from logs and how many from picked-up rescue orders.
 */
export function TopMenusList({ menus, scope, kind }: TopMenusListProps) {
  const styles = useStyles();
  const { t, i18n } = useTranslation();
  const most = Math.max(0, ...menus.map((menu) => menu.portions));

  if (menus.length === 0) {
    return (
      <EmptyState
        title={kind === 'rescue' ? t('admin.sales.topEmpty') : t('admin.sales.topEmptyAll')}
        message={t('admin.sales.topEmptyHint')}
        icon="utensils"
      />
    );
  }

  return (
    <View style={styles.list}>
      {menus.map((menu, index) => {
        const rank = index + 1;
        const portions = formatCount(menu.portions, i18n.language);
        const percent = Math.round(menu.share * 100);
        return (
          <FadeRise key={menu.menu_item_id} index={index}>
            <View
              accessible
              accessibilityLabel={t('admin.sales.topA11y', {
                rank,
                name: menu.name,
                canteen: menu.canteen,
                portions,
                revenue: formatRupiah(menu.revenue),
              })}
              style={styles.item}
            >
              <View style={styles.row}>
                <AppText variant="labelSm" color="textMuted" style={styles.rank}>
                  {String(rank).padStart(2, '0')}
                </AppText>
                <View style={styles.identity}>
                  <AppText variant="bodyStrong" numberOfLines={1}>
                    {menu.name}
                  </AppText>
                  {scope === 'campus' ? (
                    <AppText variant="captionXs" color="textMuted" numberOfLines={1}>
                      {menu.canteen}
                    </AppText>
                  ) : null}
                </View>
                <View style={styles.end}>
                  <AppText variant="bodyStrong" style={styles.portions}>
                    {t('admin.sales.portions', { count: menu.portions, value: portions })}
                  </AppText>
                  <AppText variant="captionXs" color="textMuted" style={styles.endText}>
                    {t(
                      scope === 'campus'
                        ? 'admin.sales.topShareCampus'
                        : 'admin.sales.topShareCanteen',
                      { revenue: formatRupiah(menu.revenue), percent },
                    )}
                  </AppText>
                  {kind === 'all' &&
                  menu.logged_portions !== undefined &&
                  menu.rescued_portions !== undefined ? (
                    <AppText variant="captionXs" color="textMuted" style={styles.endText}>
                      {t('admin.sales.split', {
                        logged: formatCount(menu.logged_portions, i18n.language),
                        rescued: formatCount(menu.rescued_portions, i18n.language),
                      })}
                    </AppText>
                  ) : null}
                </View>
              </View>
              <MenuBar portions={menu.portions} most={most} index={index} />
            </View>
          </FadeRise>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  list: { width: '100%' },
  item: {
    gap: t.spacing.sm,
    paddingHorizontal: t.spacing.xs,
    paddingVertical: t.spacing.md,
    borderTopWidth: t.layout.hairline,
    borderTopColor: t.colors.border,
  },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: t.spacing.md },
  rank: { width: t.spacing.xl, fontVariant: ['tabular-nums'] },
  identity: { flex: 1, minWidth: 0, gap: t.spacing.xs / 2 },
  end: { alignItems: 'flex-end', minWidth: 0 },
  endText: { textAlign: 'right' },
  portions: { fontVariant: ['tabular-nums'] },
  track: {
    height: t.layout.salesBar,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.surfaceAlt,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.primaryBright,
    transformOrigin: 'left center',
  },
}));
