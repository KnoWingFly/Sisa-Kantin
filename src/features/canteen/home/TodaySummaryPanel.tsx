import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, Card, CountUp, ErrorState, Icon, Skeleton } from '@/components';
import { formatCount } from '@/lib/format';
import { makeStyles, type ColorTokens } from '@/theme';

import type { TodaySummary } from '../api';

type StatTone = 'default' | 'primary' | 'urgency' | 'success';

const TONE_COLOR: Record<StatTone, keyof ColorTokens> = {
  default: 'text',
  primary: 'primaryText',
  urgency: 'urgency',
  success: 'success',
};

type TodaySummaryPanelProps = {
  summary: TodaySummary | null | undefined;
  pending: boolean;
  error: boolean;
  errorMessage?: string;
  onRetry: () => void;
};

/** Today's four real totals in one card, with the production note from the same summary. */
export function TodaySummaryPanel({
  summary,
  pending,
  error,
  errorMessage,
  onRetry,
}: TodaySummaryPanelProps) {
  const { t, i18n } = useTranslation();
  const styles = useStyles();
  const count = (value: number | undefined) => formatCount(value ?? 0, i18n.language);

  if (error) {
    return (
      <Card testID="canteen-summary">
        <AppText variant="titleMd" role="heading" aria-level={2}>
          {t('canteen.summaryTitle')}
        </AppText>
        <ErrorState message={errorMessage} onRetry={onRetry} />
      </Card>
    );
  }

  return (
    <Card testID="canteen-summary">
      <View style={styles.head}>
        <AppText variant="titleMd" role="heading" aria-level={2}>
          {t('canteen.summaryTitle')}
        </AppText>
        <AppText variant="captionXs" color="textMuted">
          {t('canteen.today.caption')}
        </AppText>
      </View>

      <View style={styles.grid}>
        <View style={styles.row}>
          <Stat
            label={t('canteen.summary.logged')}
            unit={t('canteen.summary.unitMenu')}
            value={summary?.logged_items}
            pending={pending}
            tone="default"
          />
          <Stat
            label={t('canteen.summary.listed')}
            unit={t('canteen.summary.unitPortion')}
            value={summary?.listed_portions}
            pending={pending}
            tone="primary"
            divider
          />
        </View>
        <View style={[styles.row, styles.rowDivider]}>
          <Stat
            label={t('canteen.summary.reserved')}
            unit={t('canteen.summary.unitPortion')}
            value={summary?.reserved_portions}
            pending={pending}
            tone="urgency"
          />
          <Stat
            label={t('canteen.summary.pickedUp')}
            unit={t('canteen.summary.unitPortion')}
            value={summary?.picked_up_portions}
            pending={pending}
            tone="success"
            divider
          />
        </View>
      </View>

      <View style={styles.production}>
        <Icon name="chef-hat" size="sm" color="textMuted" />
        {pending ? (
          <Skeleton height={16} width="70%" />
        ) : (
          <AppText variant="captionXs" color="textMuted" style={styles.productionText}>
            {summary && summary.logged_items > 0
              ? t('canteen.today.production', {
                  produced: count(summary.produced),
                  leftover: count(summary.leftover),
                })
              : t('canteen.today.noProduction')}
          </AppText>
        )}
      </View>
    </Card>
  );
}

function Stat({
  label,
  unit,
  value,
  pending,
  tone,
  divider = false,
}: {
  label: string;
  unit: string;
  value: number | undefined;
  pending: boolean;
  tone: StatTone;
  divider?: boolean;
}) {
  const { i18n } = useTranslation();
  const styles = useStyles();
  return (
    <View style={[styles.stat, divider ? styles.statDivider : null]}>
      <AppText variant="labelSm" color="textMuted" numberOfLines={1}>
        {label}
      </AppText>
      {pending ? (
        <Skeleton height={30} width={56} />
      ) : (
        <View style={styles.valueRow}>
          <CountUp
            value={value ?? 0}
            format={(next) => formatCount(next, i18n.language)}
            variant="titleLg"
            color={TONE_COLOR[tone]}
          />
          <AppText variant="captionXs" color="textMuted">
            {unit}
          </AppText>
        </View>
      )}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  head: { gap: t.spacing.xs / 2 },
  grid: { gap: t.spacing.md },
  row: { flexDirection: 'row', alignItems: 'stretch' },
  rowDivider: {
    borderTopWidth: t.layout.hairline,
    borderTopColor: t.colors.border,
    paddingTop: t.spacing.md,
  },
  stat: { flex: 1, minWidth: 0, gap: t.spacing.xs / 2 },
  statDivider: {
    borderLeftWidth: t.layout.hairline,
    borderLeftColor: t.colors.border,
    paddingLeft: t.spacing.lg,
  },
  valueRow: { flexDirection: 'row', alignItems: 'baseline', gap: t.spacing.xs },
  production: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
    borderTopWidth: t.layout.hairline,
    borderTopColor: t.colors.border,
    paddingTop: t.spacing.md,
  },
  productionText: { flex: 1, minWidth: 0 },
}));
