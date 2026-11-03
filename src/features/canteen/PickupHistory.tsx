import { useInfiniteQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import {
  AppText,
  Button,
  Card,
  EmptyState,
  ErrorState,
  SegmentedControl,
  Skeleton,
  StatusChip,
} from '@/components';
import {
  formatDateTime,
  formatPickupCode,
  formatRupiah,
  formatTime,
  isTodayInJakarta,
  jakartaDate,
  jakartaInstant,
} from '@/lib/format';
import { rpcErrorText } from '@/lib/rpcErrors';
import { makeStyles } from '@/theme';

import { canteenKeys, fetchPickupHistory, PICKUP_HISTORY_PAGE, type PickupHistoryRow } from './api';
import { STATUS_TONE } from './orderView';

type Range = 'today' | 'week';

function sinceFor(range: Range, nowMs: number): Date {
  return range === 'today'
    ? jakartaInstant(jakartaDate(nowMs), 0, 0)
    : new Date(nowMs - 7 * 86_400_000);
}

/** Kode "Riwayat": recent pickups, cancellations and expiries of this canteen, paged. */
export function PickupHistory() {
  const styles = useStyles();
  const { t, i18n } = useTranslation();
  const [range, setRange] = useState<Range>('today');
  const history = useInfiniteQuery({
    queryKey: canteenKeys.history(range),
    queryFn: ({ pageParam }) => fetchPickupHistory(sinceFor(range, Date.now()), pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (last) =>
      last.length < PICKUP_HISTORY_PAGE
        ? undefined
        : (last[last.length - 1]?.happened_at ?? undefined),
    refetchInterval: 60_000,
  });
  const rows = history.data?.pages.flat() ?? [];

  return (
    <View style={styles.wrap}>
      <View style={styles.head}>
        <AppText variant="titleMd" role="heading" aria-level={2} style={styles.flex}>
          {t('confirm.history.title')}
        </AppText>
      </View>
      <SegmentedControl
        label={t('confirm.history.rangeLabel')}
        options={[
          { value: 'today', label: t('confirm.history.today'), testID: 'history-today' },
          { value: 'week', label: t('confirm.history.week'), testID: 'history-week' },
        ]}
        value={range}
        onChange={setRange}
      />
      {history.isPending ? (
        <View style={styles.list} aria-hidden>
          <Skeleton height={56} radius="md" />
          <Skeleton height={56} radius="md" />
        </View>
      ) : history.isError ? (
        <ErrorState
          message={rpcErrorText(t, history.error)}
          onRetry={() => history.refetch()}
        />
      ) : rows.length === 0 ? (
        <EmptyState icon="history" title={t('confirm.history.empty')} />
      ) : (
        <Card style={styles.list} testID="pickup-history">
          {rows.map((row) => (
            <HistoryRow
              key={row.order_id}
              row={row}
              language={i18n.language}
              fetchedAt={history.dataUpdatedAt}
            />
          ))}
        </Card>
      )}
      {history.hasNextPage ? (
        <Button
          label={t('confirm.history.more')}
          variant="secondary"
          onPress={() => void history.fetchNextPage()}
          loading={history.isFetchingNextPage}
          testID="history-more"
        />
      ) : null}
    </View>
  );
}

/** fetchedAt (when the list was loaded) decides "today", so rendering stays pure. */
function HistoryRow({
  row,
  language,
  fetchedAt,
}: {
  row: PickupHistoryRow;
  language: string;
  fetchedAt: number;
}) {
  const styles = useStyles();
  const { t } = useTranslation();
  const when = isTodayInJakarta(row.happened_at, fetchedAt)
    ? formatTime(row.happened_at, language)
    : formatDateTime(row.happened_at, language);
  const status = row.status === 'reserved' ? 'expired' : row.status;
  return (
    <View style={styles.row} accessibilityRole="text">
      <View style={styles.time}>
        <AppText variant="labelMd" style={styles.tabular}>
          {when}
        </AppText>
        <AppText variant="labelSm" color="textMuted" style={styles.tabular}>
          {formatPickupCode(row.pickup_code)}
        </AppText>
      </View>
      <View style={styles.flex}>
        <AppText variant="bodyMedium" numberOfLines={1}>
          {t('canteen.orderLine', { title: row.menu_name, quantity: row.quantity })}
        </AppText>
        <AppText variant="labelSm" color="textMuted">
          {formatRupiah(row.amount)}
        </AppText>
      </View>
      <StatusChip label={t(`confirm.history.status.${status}`)} tone={STATUS_TONE[status]} />
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  wrap: { gap: t.spacing.md },
  head: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1, minWidth: 0 },
  list: { gap: t.spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
  time: { minWidth: t.layout.thumbSize + t.spacing.xl },
  tabular: { fontVariant: ['tabular-nums'] },
}));
