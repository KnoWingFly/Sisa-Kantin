import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, Button, Card, CountUp, Icon, Skeleton } from '@/components';
import { campus } from '@/config/campus';
import { formatCount } from '@/lib/format';
import { makeStyles } from '@/theme';

import type { CampusImpactTotals } from './api';

type CampusImpactCardProps = {
  totals: CampusImpactTotals | undefined;
  onBrowse: () => void;
};

/**
 * Aggregate-only campus totals. It uses the same garden language as the personal page but stays
 * a quiet side card: success green for growth, the one blue button for the action.
 */
export function CampusImpactCard({ totals, onBrowse }: CampusImpactCardProps) {
  const styles = useStyles();
  const { t, i18n } = useTranslation();

  if (!totals) {
    return (
      <Card style={styles.card} testID="impact-campus">
        <Skeleton width="55%" height={14} />
        <Skeleton width="65%" height={34} />
        <Skeleton width="90%" height={14} />
        <Skeleton height={44} radius="md" />
      </Card>
    );
  }

  return (
    <Card style={styles.card} testID="impact-campus">
      <View style={styles.leaf} aria-hidden>
        <Icon name="leaf" size="lg" color="success" />
      </View>
      <AppText variant="captionXs" color="success" style={styles.kicker}>
        {t('impact.campusKicker', { campus: campus.shortName })}
      </AppText>
      <View style={styles.totalRow}>
        <CountUp
          value={totals.portions_saved}
          format={(value) => formatCount(value, i18n.language)}
          variant="metricLg"
          color="success"
          numberOfLines={1}
          adjustsFontSizeToFit
        />
        <AppText variant="labelMd" color="textMuted">
          {t('impact.portionsUnit')}
        </AppText>
      </View>
      <AppText variant="labelSm" color="textMuted">
        {totals.students > 0
          ? t('impact.campusCopy', {
              students: formatCount(totals.students, i18n.language),
              canteens: formatCount(totals.canteens, i18n.language),
            })
          : t('impact.campusCopyEmpty')}
      </AppText>
      <View style={styles.mini}>
        <View style={styles.miniItem}>
          <AppText variant="titleMd">{formatCount(totals.students, i18n.language)}</AppText>
          <AppText variant="captionXs" color="textMuted">
            {t('impact.campusStudents')}
          </AppText>
        </View>
        <View style={styles.miniItem}>
          <AppText variant="titleMd">{formatCount(totals.portions_30d, i18n.language)}</AppText>
          <AppText variant="captionXs" color="textMuted">
            {t('impact.campus30d')}
          </AppText>
        </View>
      </View>
      <Button
        label={t('impact.campusAction')}
        onPress={onBrowse}
        icon="arrow-right"
        iconEnd
        block
      />
    </Card>
  );
}

const useStyles = makeStyles((t) => ({
  card: {
    borderWidth: t.layout.hairline,
    borderColor: t.colors.successBorder,
    gap: t.spacing.sm,
  },
  leaf: {
    position: 'absolute',
    top: t.spacing.lg,
    right: t.spacing.lg,
    width: t.layout.minTouchTarget,
    height: t.layout.minTouchTarget,
    borderRadius: t.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.successSoft,
  },
  kicker: {
    textTransform: 'uppercase',
    paddingRight: t.layout.minTouchTarget + t.spacing.sm,
  },
  totalRow: { flexDirection: 'row', alignItems: 'baseline', gap: t.spacing.xs },
  mini: {
    flexDirection: 'row',
    gap: t.spacing.xl,
    paddingTop: t.spacing.sm,
    borderTopWidth: t.layout.hairline,
    borderTopColor: t.colors.border,
  },
  miniItem: { flex: 1, minWidth: 0, gap: t.spacing.xs / 2 },
}));
