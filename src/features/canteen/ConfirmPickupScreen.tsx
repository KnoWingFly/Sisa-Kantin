import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, MetricRow, Screen } from '@/components';
import { useSession } from '@/features/auth/SessionProvider';
import { useNow } from '@/hooks/useNow';
import { formatCount, isTodayInJakarta } from '@/lib/format';
import { makeStyles, useTheme } from '@/theme';

import { canteenKeys, confirmPickup, fetchCanteenOrders, previewPickup } from './api';
import { ConfirmPickupForm } from './ConfirmPickupForm';
import { effectiveStatus } from './orderView';
import { PickupHistory } from './PickupHistory';
import { PlainHeader } from './PlainHeader';
import { usePickupBroadcast } from './usePickupBroadcast';

/** Kode (DESIGN.md section 11, screen 12): type the code, check it, hand the food over. */
export function ConfirmPickupScreen() {
  const styles = useStyles();
  const theme = useTheme();
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();
  const canteenId = useSession().profile?.canteen_id ?? null;
  const nowMs = useNow(30_000);
  const announcePickup = usePickupBroadcast(canteenId);
  const orders = useQuery({
    queryKey: canteenKeys.orders,
    queryFn: () => fetchCanteenOrders(canteenId as string),
    enabled: canteenId !== null,
  });

  const list = orders.data ?? [];
  const pickedUp = list.filter(
    (o) => o.status === 'picked_up' && o.picked_up_at && isTodayInJakarta(o.picked_up_at, nowMs),
  ).length;
  const waiting = list.filter((o) => effectiveStatus(o, nowMs) === 'reserved').length;
  const expired = list.filter(
    (o) => effectiveStatus(o, nowMs) === 'expired' && isTodayInJakarta(o.created_at, nowMs),
  ).length;
  const count = (n: number) => formatCount(n, i18n.language);

  return (
    <Screen
      padded={false}
      safeTop={false}
      cap={theme.layout.narrowMaxWidth}
      testID="canteen-confirm"
    >
      <PlainHeader title={t('confirm.title')} hint={t('confirm.hint')} />
      <View style={styles.body}>
        <ConfirmPickupForm
          preview={previewPickup}
          confirm={async (code) => {
            const result = await confirmPickup(code);
            void queryClient.invalidateQueries({ queryKey: ['canteen'] });
            announcePickup();
            return result;
          }}
        />
        <AppText variant="titleMd" role="heading" aria-level={2}>
          {t('confirm.todayTitle')}
        </AppText>
        <MetricRow
          testID="confirm-today"
          metrics={[
            { label: t('confirm.todayPickedUp'), value: count(pickedUp) },
            { label: t('confirm.todayWaiting'), value: count(waiting) },
            { label: t('confirm.todayExpired'), value: count(expired) },
          ]}
        />
        <PickupHistory />
      </View>
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  body: { paddingHorizontal: t.layout.gutter, paddingVertical: t.spacing.lg, gap: t.spacing.lg },
}));
