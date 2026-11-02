import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import {
  AppText,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Icon,
  Screen,
  Skeleton,
} from '@/components';
import { useSession } from '@/features/auth/SessionProvider';
import { useNow } from '@/hooks/useNow';
import { formatDate } from '@/lib/format';
import { rpcErrorText } from '@/lib/rpcErrors';
import { makeStyles, useTheme } from '@/theme';

import { canteenKeys, fetchLogs, fetchMenu, saveLogs, todayJakarta } from './api';
import { DailyLogForm } from './DailyLogForm';
import { PlainHeader } from './PlainHeader';
import { usePickupBroadcast } from './usePickupBroadcast';

/** Catat produksi (DESIGN.md section 11, screen 08). */
export function DailyLogScreen() {
  const styles = useStyles();
  const theme = useTheme();
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();
  const canteenId = useSession().profile?.canteen_id ?? null;
  usePickupBroadcast(canteenId);
  // Re-evaluated every 30 s: at 00:00 WIB the date changes and the form (keyed by date) starts fresh.
  const nowMs = useNow(30_000);
  const date = todayJakarta(nowMs);

  const menu = useQuery({
    queryKey: canteenKeys.menu,
    queryFn: () => fetchMenu(canteenId as string),
    enabled: canteenId !== null,
  });
  const logs = useQuery({
    queryKey: canteenKeys.todayLogs(date),
    queryFn: () => fetchLogs(canteenId as string, date),
    enabled: canteenId !== null,
  });

  const activeItems = menu.data?.filter((item) => item.is_active) ?? [];
  const activeIds = new Set(activeItems.map((item) => item.id));
  // Saved logs only: the bulk screen reads leftovers from the database, not unsaved rows.
  const withLeftover = (logs.data ?? []).filter(
    (log) => log.leftover > 0 && activeIds.has(log.menu_item_id),
  ).length;

  const header = (
    <>
      <PlainHeader
        eyebrow={t('dailyLog.eyebrow')}
        title={formatDate(date, i18n.language)}
        documentTitle={t('dailyLog.title')}
        hint={t('dailyLog.hint')}
      />
      {withLeftover > 0 ? (
        <View style={styles.bulk}>
          <Card tone="soft">
            <View style={styles.bulkRow}>
              <Icon name="tag" size="md" color="primaryText" />
              <AppText variant="labelMd" style={styles.flex}>
                {t('dailyLog.bulkHint', { count: withLeftover })}
              </AppText>
              <Button
                label={t('dailyLog.bulkAction')}
                icon="zap"
                size="compact"
                onPress={() => router.push('/canteen/listing/bulk')}
                testID="log-bulk-offers"
              />
            </View>
          </Card>
        </View>
      ) : null}
    </>
  );

  if (menu.isSuccess && logs.isSuccess && activeItems.length > 0) {
    return (
      <DailyLogForm
        header={header}
        // Rows start from the stored values; a new day starts a fresh form.
        key={date}
        items={activeItems}
        existing={logs.data ?? []}
        onSave={async (entries) => {
          await saveLogs(date, entries);
          void queryClient.invalidateQueries({ queryKey: ['canteen'] });
        }}
      />
    );
  }

  return (
    <Screen padded={false} safeTop={false} cap={theme.layout.tabletContentWidth}>
      {header}
      <View style={styles.body}>
        {menu.isPending || logs.isPending ? (
          <>
            <Skeleton height={120} radius="md" />
            <Skeleton height={120} radius="md" />
          </>
        ) : menu.isError || logs.isError ? (
          <ErrorState
            message={rpcErrorText(t, menu.error ?? logs.error)}
            onRetry={() => {
              void menu.refetch();
              void logs.refetch();
            }}
          />
        ) : (
          <EmptyState
            icon="clipboard-list"
            title={t('dailyLog.emptyTitle')}
            message={t('dailyLog.emptyMessage')}
          />
        )}
      </View>
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  body: { paddingHorizontal: t.layout.gutter, paddingVertical: t.spacing.lg, gap: t.spacing.md },
  bulk: { paddingHorizontal: t.layout.gutter, paddingTop: t.spacing.md },
  bulkRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: t.spacing.sm },
  flex: { flex: 1, minWidth: t.layout.headerTitleMin },
}));
