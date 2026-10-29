import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';
import { z } from 'zod';

import {
  AppText,
  Card,
  CountdownPill,
  EmptyState,
  ErrorState,
  Icon,
  Loading,
  PhotoThumb,
  PriceTag,
  Screen,
  ScreenHeader,
  StockMeter,
} from '@/components';
import { SimulatedBadge } from '@/components/SimulatedBadge';
import { ReservePanel } from '@/features/orders/ReservePanel';
import { useNow } from '@/hooks/useNow';
import { formatDateTime, formatRupiah } from '@/lib/format';
import { rpcErrorText } from '@/lib/rpcErrors';
import { makeStyles, useTheme } from '@/theme';

import { fetchListing, listingKeys } from './api';
import { useListingRealtime } from './useListingRealtime';

export function ListingDetailScreen() {
  const { t, i18n } = useTranslation();
  const styles = useStyles();
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const { id } = useLocalSearchParams<{ id: string }>();
  // Validate before it reaches a query or a Realtime filter; anything else is "not found".
  const parsedId = z.uuid().safeParse(id);
  const listingId = parsedId.success ? parsedId.data : '';
  useListingRealtime(listingId || undefined);
  const now = useNow(5000);

  const listing = useQuery({
    queryKey: listingKeys.detail(listingId),
    queryFn: () => fetchListing(listingId),
    enabled: listingId !== '',
    // Realtime covers stock changes; a listing that stops being visible (closed/expired)
    // sends no event to students under RLS, so poll as a fallback.
    refetchInterval: 30_000,
  });

  const header = <ScreenHeader title={t('listings.detailTitle')} back />;

  if (listingId === '' || (listing.isSuccess && !listing.data)) {
    return (
      <Screen width="form">
        {header}
        <EmptyState icon="search-x" title={t('listings.notFound')} />
      </Screen>
    );
  }
  if (listing.isPending) {
    return (
      <Screen width="form">
        {header}
        <Loading />
      </Screen>
    );
  }
  if (listing.isError) {
    return (
      <Screen width="form">
        {header}
        <ErrorState
          message={rpcErrorText(t, listing.error)}
          onRetry={() => void listing.refetch()}
        />
      </Screen>
    );
  }

  const l = listing.data;
  if (!l) return null;
  const pastDeadline = new Date(l.pickup_deadline).getTime() <= now;
  const unavailable = l.status !== 'active' || pastDeadline;
  const saving = l.normal_price - l.discount_price;

  return (
    <Screen
      width="form"
      footer={
        <ReservePanel
          key={l.id}
          listingId={l.id}
          available={l.quantity_available}
          discountPrice={l.discount_price}
          unavailable={unavailable}
        />
      }
    >
      <ScreenHeader title={l.title} subtitle={l.canteen_name} back />
      <PhotoThumb
        path={l.photo_path}
        label={t('listings.photoA11y', { title: l.title })}
        category={l.category}
        variant="hero"
        wide={width >= theme.layout.wideBreakpoint}
        testID="detail-photo"
      />
      {l.is_simulated ? <SimulatedBadge /> : null}

      <View style={styles.section}>
        <PriceTag normalPrice={l.normal_price} discountPrice={l.discount_price} size="large" />
        {saving > 0 ? (
          <View style={styles.callout} testID="savings-callout">
            <Icon name="wallet" color="accent" />
            <AppText variant="bodyStrong" color="accent" style={styles.flex}>
              {t('listings.savingsCallout', { amount: formatRupiah(saving) })}
            </AppText>
          </View>
        ) : null}
      </View>

      <Card>
        <View style={styles.metaRow}>
          <Icon name="clock" color="textMuted" />
          <AppText style={styles.flex}>
            {t('listings.pickupBefore', { time: formatDateTime(l.pickup_deadline, i18n.language) })}
          </AppText>
        </View>
        <CountdownPill deadline={l.pickup_deadline} />
        <StockMeter
          available={l.quantity_available}
          total={l.quantity_total}
          testID="detail-stock"
        />
      </Card>

      {l.description ? (
        <View style={styles.section}>
          <AppText variant="title3" role="heading" aria-level={2}>
            {t('listings.descriptionTitle')}
          </AppText>
          <AppText color="textMuted">{l.description}</AppText>
        </View>
      ) : null}
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1 },
  section: { gap: t.spacing.sm },
  callout: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
    padding: t.spacing.md,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.accentSoft,
  },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
}));
