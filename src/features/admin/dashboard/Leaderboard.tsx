import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import { AppText, FadeRise, Icon, PressableScale, easeOut, useMotionEnabled } from '@/components';
import { formatCount, formatRupiah } from '@/lib/format';
import { makeStyles, useTheme } from '@/theme';

import type { CampusRow } from '../api';

type LeaderboardProps = {
  /** Already sorted: portions first, then name. */
  rows: readonly CampusRow[];
  /** Campus total for the period, used for the share label. */
  total: number;
  onOpen: (canteenId: string) => void;
};

/** Grows from zero once per mount (the screen remounts it on a period change). */
function ShareBar({
  portions,
  most,
  index,
  dim,
}: {
  portions: number;
  most: number;
  index: number;
  dim: boolean;
}) {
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
        index * theme.motion.staggerMs,
        withTiming(fraction, { duration: theme.motion.slow, easing: easeOut }),
      ),
    );
  }, [fraction, index, motionEnabled, progress, theme.motion.slow, theme.motion.staggerMs]);

  const fill = useAnimatedStyle(() => ({ transform: [{ scaleX: progress.get() }] }));

  return (
    <View style={styles.track} aria-hidden>
      <Animated.View style={[styles.fill, dim ? styles.fillDim : null, fill]} />
    </View>
  );
}

/**
 * One ruled row per canteen: rank, name with its share of the campus total, a proportional bar, the
 * saved rupiah and a chevron. Rows are links to the canteen. A zero period draws no bar rather than
 * a decorative minimum; the note above the table says why it is empty.
 */
export function Leaderboard({ rows, total, onOpen }: LeaderboardProps) {
  const styles = useStyles();
  const theme = useTheme();
  const { t, i18n } = useTranslation();
  const { width } = useWindowDimensions();
  const wide = width >= theme.layout.wideBreakpoint;
  const most = Math.max(0, ...rows.map((row) => row.portions_saved));

  const shareLabel = (row: CampusRow) => {
    const percent = total > 0 ? Math.round((row.portions_saved / total) * 100) : 0;
    return t('admin.dashboard.shareOfCampus', { percent });
  };

  return (
    <View style={styles.list}>
      {wide ? (
        <View style={styles.headRow} aria-hidden>
          <View style={styles.rank} />
          <AppText variant="captionXs" color="textMuted" style={styles.headName}>
            {t('admin.dashboard.colCanteen')}
          </AppText>
          <AppText variant="captionXs" color="textMuted" style={styles.headPortions}>
            {t('admin.dashboard.colPortions')}
          </AppText>
          <AppText variant="captionXs" color="textMuted" style={styles.headRupiah}>
            {t('admin.dashboard.colRupiah')}
          </AppText>
          <View style={styles.chevronSpace} />
        </View>
      ) : null}

      {rows.map((row, index) => {
        const portions = formatCount(row.portions_saved, i18n.language);
        const share = shareLabel(row);
        const label = t('admin.dashboard.rowA11y', {
          rank: index + 1,
          canteen: row.canteen_name,
          portions,
          share: total > 0 ? Math.round((row.portions_saved / total) * 100) : 0,
        });
        const dim = !row.is_active;

        return (
          <FadeRise key={row.canteen_id} index={index}>
            <PressableScale
              accessibilityRole="link"
              accessibilityLabel={label}
              onPress={() => onOpen(row.canteen_id)}
              style={[
                styles.row,
                wide ? styles.rowWide : styles.rowNarrow,
                dim ? styles.dim : null,
              ]}
            >
              {wide ? (
                <>
                  <AppText variant="labelMd" color="textMuted" style={styles.rank}>
                    {index + 1}
                  </AppText>
                  <View style={styles.nameCell}>
                    <View style={styles.nameRow}>
                      <AppText variant="bodyStrong" numberOfLines={1} style={styles.flex}>
                        {row.canteen_name}
                      </AppText>
                      {dim ? (
                        <View style={styles.inactiveTag}>
                          <AppText variant="captionXs" color="textMuted">
                            {t('admin.dashboard.inactiveTag')}
                          </AppText>
                        </View>
                      ) : null}
                    </View>
                    <AppText variant="captionXs" color="textMuted">
                      {share}
                    </AppText>
                  </View>
                  <View style={styles.colPortions}>
                    <ShareBar portions={row.portions_saved} most={most} index={index} dim={dim} />
                    <AppText variant="labelSm" color="textMuted" style={styles.barLabel}>
                      {t('admin.dashboard.portionsValue', { value: portions })}
                    </AppText>
                  </View>
                  <View style={styles.colRupiah}>
                    <AppText variant="bodyStrong" style={styles.money}>
                      {formatRupiah(row.rupiah_saved)}
                    </AppText>
                  </View>
                  <View style={styles.chevronSpace}>
                    <Icon name="chevron-right" size="sm" color="textMuted" />
                  </View>
                </>
              ) : (
                <>
                  <View style={styles.narrowTop}>
                    <AppText variant="labelMd" color="textMuted" style={styles.rank}>
                      {index + 1}
                    </AppText>
                    <View style={styles.flex}>
                      <View style={styles.nameRow}>
                        <AppText variant="bodyStrong" numberOfLines={1} style={styles.flex}>
                          {row.canteen_name}
                        </AppText>
                        {dim ? (
                          <View style={styles.inactiveTag}>
                            <AppText variant="captionXs" color="textMuted">
                              {t('admin.dashboard.inactiveTag')}
                            </AppText>
                          </View>
                        ) : null}
                      </View>
                      <AppText variant="captionXs" color="textMuted">
                        {share}
                      </AppText>
                    </View>
                    <Icon name="chevron-right" size="sm" color="textMuted" />
                  </View>
                  <ShareBar portions={row.portions_saved} most={most} index={index} dim={dim} />
                  <View style={styles.narrowMeta}>
                    <AppText variant="labelSm" color="textMuted">
                      {t('admin.dashboard.portionsValue', { value: portions })}
                    </AppText>
                    <AppText variant="bodyStrong">{formatRupiah(row.rupiah_saved)}</AppText>
                  </View>
                </>
              )}
            </PressableScale>
          </FadeRise>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  list: { width: '100%' },
  flex: { flex: 1, minWidth: 0 },
  headRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    paddingHorizontal: t.spacing.xs,
    paddingBottom: t.spacing.sm,
  },
  headName: { flex: 2, textTransform: 'uppercase' },
  headPortions: { flex: 1.1, minWidth: 0, textTransform: 'uppercase' },
  headRupiah: {
    flex: 0.9,
    minWidth: 0,
    textTransform: 'uppercase',
    textAlign: 'right',
  },
  rank: { width: t.spacing.xl, fontVariant: ['tabular-nums'] },
  colPortions: { flex: 1.1, minWidth: 0 },
  colRupiah: { flex: 0.9, minWidth: 0, alignItems: 'flex-end' },
  chevronSpace: { width: t.spacing.lg },
  row: {
    minHeight: t.layout.minTouchTarget,
    paddingHorizontal: t.spacing.xs,
    paddingVertical: t.spacing.md,
    borderTopWidth: t.layout.hairline,
    borderTopColor: t.colors.border,
    borderRadius: t.radius.sm,
  },
  rowWide: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
  rowNarrow: { gap: t.spacing.sm },
  nameCell: { flex: 2, minWidth: 0, gap: t.spacing.xs / 2 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  inactiveTag: {
    paddingHorizontal: t.spacing.sm,
    paddingVertical: t.spacing.xs / 2,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.surfaceAlt,
  },
  track: {
    height: t.layout.barTrack,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.surfaceAlt,
    overflow: 'hidden',
    width: '100%',
  },
  fill: {
    flex: 1,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.primaryBright,
    transformOrigin: 'left center',
  },
  fillDim: { backgroundColor: t.colors.stockTrack },
  barLabel: { marginTop: t.spacing.xs },
  money: { fontVariant: ['tabular-nums'] },
  narrowTop: { flexDirection: 'row', alignItems: 'flex-start', gap: t.spacing.md },
  narrowMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: t.spacing.sm,
  },
  dim: { opacity: t.opacity.pressed },
}));
