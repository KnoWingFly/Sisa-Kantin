import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, CountUp, Icon, PopOnChange } from '@/components';
import { formatCount, formatTime, isTodayInJakarta } from '@/lib/format';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { makeStyles, useTheme } from '@/theme';

import type { CanteenOrder } from '../api';
import { effectiveStatus } from '../orderView';

type PickupTodayStripProps = {
  /** The canteen's latest orders; `undefined` while the query has not settled. */
  orders: CanteenOrder[] | undefined;
  pending: boolean;
  error?: boolean;
  nowMs: number;
};

/**
 * The live strip inside the Kode header (DESIGN.md section 11, screen 12): today's takeovers,
 * the orders still waiting and the ones that expired, plus the nearest pickup still to come. It
 * never shows zeros while the query runs or after it failed: the numbers are replaced by a
 * skeleton or by one honest line.
 */
export function PickupTodayStrip({ orders, pending, error = false, nowMs }: PickupTodayStripProps) {
  const styles = useStyles();
  const { t, i18n } = useTranslation();
  const { wide } = useBreakpoint();

  if (pending) {
    return (
      <View style={[styles.row, wide ? styles.rowWide : null]} testID="confirm-today" aria-hidden>
        {[0, 1, 2].map((cell) => (
          <View
            key={cell}
            style={[styles.cell, styles.placeholder, wide ? styles.cellWide : null]}
          />
        ))}
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.stateRow} testID="confirm-today">
        <Icon name="circle-alert" size="sm" color="onHeroMuted" />
        <AppText variant="labelSm" color="onHeroMuted">
          {t('confirm.todayError')}
        </AppText>
      </View>
    );
  }

  const list = orders ?? [];
  const pickedUp = list.filter(
    (order) =>
      order.status === 'picked_up' &&
      order.picked_up_at !== null &&
      isTodayInJakarta(order.picked_up_at, nowMs),
  ).length;
  const waiting = list.filter((order) => effectiveStatus(order, nowMs) === 'reserved');
  const expired = list.filter(
    (order) =>
      effectiveStatus(order, nowMs) === 'expired' && isTodayInJakarta(order.created_at, nowMs),
  ).length;
  // Waiting orders are already deadline-sorted by the effective status; the earliest one is next.
  const nextDeadline = waiting
    .map((order) => order.listings.pickup_deadline)
    .sort((a, b) => a.localeCompare(b))[0];

  const stats = [
    { label: t('confirm.todayPickedUp'), value: pickedUp },
    { label: t('confirm.todayWaiting'), value: waiting.length },
    { label: t('confirm.todayExpired'), value: expired },
  ];

  return (
    <View style={[styles.wrap, wide ? styles.wrapWide : null]} testID="confirm-today">
      <View style={[styles.row, wide ? styles.rowWide : null]}>
        {stats.map((stat, index) => (
          <Fragment key={stat.label}>
            {index > 0 ? <View style={styles.divider} aria-hidden /> : null}
            <Stat label={stat.label} value={stat.value} language={i18n.language} wide={wide} />
          </Fragment>
        ))}
      </View>
      <View style={[styles.next, wide ? styles.nextWide : null]}>
        <Icon name={nextDeadline ? 'clock' : 'check'} size="sm" color="onHeroMuted" />
        <AppText
          variant="labelSm"
          color="onHeroMuted"
          numberOfLines={2}
          style={[styles.tabular, styles.nextText]}
        >
          {nextDeadline
            ? t('confirm.todayNext', { time: formatTime(nextDeadline, i18n.language) })
            : t('confirm.todayEmpty')}
        </AppText>
      </View>
    </View>
  );
}

function Stat({
  label,
  value,
  language,
  wide,
}: {
  label: string;
  value: number;
  language: string;
  wide: boolean;
}) {
  const styles = useStyles();
  const theme = useTheme();
  return (
    <View
      style={[styles.cell, wide ? styles.cellWide : null]}
      accessibilityLabel={`${label}: ${value}`}
    >
      <PopOnChange trigger={value} from={theme.motion.pulseScale} style={styles.valueWrap}>
        <CountUp
          value={value}
          format={(next) => formatCount(next, language)}
          variant="titleLg"
          color="onHero"
          numberOfLines={1}
          style={styles.tabular}
        />
      </PopOnChange>
      <AppText variant="labelSm" color="onHeroMuted" numberOfLines={1}>
        {label}
      </AppText>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  wrap: { gap: t.spacing.sm },
  // From tablet up the figures sit on the left and the nearest pickup spans the rest of the header.
  wrapWide: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  row: { flexDirection: 'row', alignItems: 'stretch' },
  rowWide: { flexShrink: 0 },
  cell: { flex: 1, minWidth: 0, gap: t.spacing.xs / 2 },
  cellWide: { flex: 0, minWidth: t.layout.confirmTodayCellMin },
  valueWrap: { alignSelf: 'flex-start' },
  divider: {
    width: t.layout.hairline,
    alignSelf: 'stretch',
    backgroundColor: t.colors.heroTile,
    marginHorizontal: t.spacing.md,
  },
  placeholder: {
    height: t.type.titleLg.lineHeight + t.spacing.xs / 2 + t.type.labelSm.lineHeight,
    backgroundColor: t.colors.heroTile,
    borderRadius: t.radius.sm,
    opacity: t.opacity.faint,
  },
  next: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs },
  nextWide: { flexShrink: 1, marginLeft: t.spacing.xl },
  nextText: { flex: 1, minWidth: 0 },
  stateRow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs },
  tabular: { fontVariant: ['tabular-nums'] },
}));
