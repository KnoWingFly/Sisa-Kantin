import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Screen, ScreenHeader } from '@/components';
import { useSession } from '@/features/auth/SessionProvider';
import { useNow } from '@/hooks/useNow';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { formatDate } from '@/lib/format';
import { makeStyles, useTheme } from '@/theme';

import { canteenKeys, confirmPickup, fetchCanteenOrders, previewPickup, todayJakarta } from './api';
import { ConfirmPickupForm } from './ConfirmPickupForm';
import { PickupHistory } from './PickupHistory';
import { PickupTodayStrip } from './pickup/PickupTodayStrip';
import { usePickupBroadcast } from './usePickupBroadcast';

/**
 * Kode (DESIGN.md section 11, screen 12): type the code, check it, hand the food over.
 *
 * The header carries today's counters so a cashier reads the day at a glance, then the entry card
 * is the one focal card. The page fills the content column (no narrow reading cap): from
 * `confirmRailMinArea` of usable width the history sits beside the entry card in a 380 rail, below
 * that the same blocks stack in one full-width column so a tablet never shows a phone-shaped island.
 */
export function ConfirmPickupScreen() {
  const styles = useStyles();
  const theme = useTheme();
  const { t, i18n } = useTranslation();
  const { width } = useBreakpoint();
  const queryClient = useQueryClient();
  const canteenId = useSession().profile?.canteen_id ?? null;
  const nowMs = useNow(30_000);
  const announcePickup = usePickupBroadcast(canteenId);
  // The rail needs 900 of column width, not 900 of viewport: from 1024 the sidebar takes 240, so
  // the split appears at ~1140 and never squeezes the eight code boxes. Below it the page is one
  // full-width column, so the screen still fills a tablet instead of floating in the middle.
  const desktop = width >= theme.layout.wideBreakpoint;
  const area = width - (desktop ? theme.layout.sidebarWidth : 0);
  const rail = area >= theme.layout.confirmRailMinArea;
  const orders = useQuery({
    queryKey: canteenKeys.orders,
    queryFn: () => fetchCanteenOrders(canteenId as string),
    enabled: canteenId !== null,
    // Orders are not on Realtime (they hold pickup codes): poll, and the pickup broadcast refetches.
    refetchInterval: 30_000,
  });

  return (
    <Screen
      padded={false}
      safeTop={false}
      refreshing={orders.isRefetching}
      onRefresh={() => void orders.refetch()}
      testID="canteen-confirm"
    >
      <ScreenHeader
        variant="card"
        eyebrow={formatDate(todayJakarta(nowMs), i18n.language)}
        title={t('confirm.title')}
        subtitle={t('confirm.hint')}
      >
        <PickupTodayStrip
          orders={orders.data}
          pending={orders.isPending}
          error={orders.isError}
          nowMs={nowMs}
        />
      </ScreenHeader>

      <View style={[styles.body, rail ? styles.bodyWide : null]}>
        <View style={[styles.main, rail ? styles.mainWide : null]}>
          <ConfirmPickupForm
            preview={previewPickup}
            confirm={async (code) => {
              const result = await confirmPickup(code);
              void queryClient.invalidateQueries({ queryKey: ['canteen'] });
              announcePickup();
              return result;
            }}
          />
        </View>
        <View style={rail ? styles.rail : null}>
          <PickupHistory />
        </View>
      </View>
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  body: {
    paddingHorizontal: t.layout.gutter,
    paddingTop: t.spacing.lg,
    paddingBottom: t.spacing.xxl,
    gap: t.spacing.xl,
  },
  bodyWide: { flexDirection: 'row', alignItems: 'flex-start', gap: t.spacing.xl },
  main: { gap: t.spacing.xl },
  mainWide: { flex: 1, minWidth: 0 },
  rail: { width: t.layout.confirmRailWidth, flexShrink: 0 },
}));
