import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { EmptyState, ErrorState, Screen, Skeleton } from '@/components';
import { useSession } from '@/features/auth/SessionProvider';
import { formatDate } from '@/lib/format';
import { rpcErrorText } from '@/lib/rpcErrors';
import { makeStyles, useTheme } from '@/theme';

import { canteenKeys, fetchLogs, fetchMenu, saveLogs, todayJakarta } from './api';
import { DailyLogForm } from './DailyLogForm';
import { PlainHeader } from './PlainHeader';

/** Catat produksi (DESIGN.md section 11, screen 08). */
export function DailyLogScreen() {
  const styles = useStyles();
  const theme = useTheme();
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();
  const canteenId = useSession().profile?.canteen_id ?? null;
  const date = todayJakarta();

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

  const header = (
    <PlainHeader
      eyebrow={t('dailyLog.eyebrow')}
      title={formatDate(date, i18n.language)}
      documentTitle={t('dailyLog.title')}
      hint={t('dailyLog.hint')}
    />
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
}));
