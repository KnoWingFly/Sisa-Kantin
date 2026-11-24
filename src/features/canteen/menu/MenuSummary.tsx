import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, Icon } from '@/components';
import { makeStyles } from '@/theme';

type MenuSummaryProps = {
  canteen: string;
  active: number;
  inactive: number;
};

/**
 * Header summary of the canteen menu list: the canteen and how many items students can see, the
 * two-tone active/inactive rail and its legend. The rail is decorative; the legend carries the
 * numbers for screen readers.
 */
export function MenuSummary({ canteen, active, inactive }: MenuSummaryProps) {
  const { t } = useTranslation();
  const styles = useStyles();
  const total = active + inactive;
  return (
    <View style={styles.wrap}>
      <View style={styles.subtitle}>
        <View style={styles.subtitleDot} aria-hidden />
        <AppText variant="body" color="onHeroMuted">
          {t('menu.headerSubtitle', { canteen, count: active })}
        </AppText>
      </View>
      {total > 0 ? (
        <>
          <View style={styles.rail} aria-hidden>
            {active > 0 ? (
              <View style={[styles.segment, styles.activeSegment, { flex: active }]} />
            ) : null}
            {inactive > 0 ? (
              <View style={[styles.segment, styles.inactiveSegment, { flex: inactive }]} />
            ) : null}
          </View>
          <View style={styles.legend}>
            <View style={styles.legendItem}>
              <Icon name="circle-check" size="xs" color="onHeroSuccess" />
              <AppText variant="labelSm" color="onHeroMuted">
                {t('menu.countActive', { count: active })}
              </AppText>
            </View>
            <View style={styles.legendItem}>
              <View style={styles.inactiveDot} aria-hidden />
              <AppText variant="labelSm" color="onHeroMuted">
                {t('menu.countInactive', { count: inactive })}
              </AppText>
            </View>
          </View>
        </>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  wrap: { gap: t.spacing.sm },
  subtitle: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  subtitleDot: {
    width: t.spacing.sm,
    height: t.spacing.sm,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.heroDot,
  },
  rail: {
    flexDirection: 'row',
    gap: t.layout.menuStatusRailGap,
    height: t.layout.menuStatusRailHeight,
    borderRadius: t.radius.pill,
    overflow: 'hidden',
    backgroundColor: t.colors.heroTile,
  },
  segment: { height: '100%', borderRadius: t.radius.pill },
  activeSegment: { backgroundColor: t.colors.heroDot },
  inactiveSegment: { backgroundColor: t.colors.onHeroMuted, opacity: t.opacity.pressed },
  legend: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.lg },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs },
  inactiveDot: {
    width: t.spacing.sm,
    height: t.spacing.sm,
    borderRadius: t.radius.pill,
    borderWidth: t.layout.hairline,
    borderColor: t.colors.onHeroMuted,
  },
}));
