import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { EmptyState, ErrorState, Loading, Screen, ScreenHeader } from '@/components';
import { useSession } from '@/features/auth/SessionProvider';
import { formatDate } from '@/lib/format';
import { rpcErrorText } from '@/lib/rpcErrors';

import { canteenKeys, fetchLogs, fetchMenu, saveLogs, todayJakarta } from './api';
import { DailyLogForm } from './DailyLogForm';

export function DailyLogScreen() {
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
    <ScreenHeader
      title={t('dailyLog.title')}
      subtitle={t('dailyLog.subtitle', { date: formatDate(date, i18n.language) })}
    />
  );

  if (menu.isSuccess && logs.isSuccess && activeItems.length > 0) {
    return (
      <DailyLogForm
        header={header}
        // Fields start from the stored values; a new day starts a fresh form.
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
    <Screen width="form">
      {header}
      {menu.isPending || logs.isPending ? (
        <Loading />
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
    </Screen>
  );
}
