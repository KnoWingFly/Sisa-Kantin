import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';
import { z } from 'zod';

import { Button, EmptyState, ErrorState, Loading, Screen, Title } from '@/components';
import { FreshOnFocus } from '@/components/FreshOnFocus';
import { SimulatedBadge } from '@/components/SimulatedBadge';
import { fetchListing, fetchPhotoUrl, listingKeys } from '@/features/listings/api';
import { CountdownText } from '@/features/listings/CountdownText';
import { PriceTag } from '@/features/listings/PriceTag';
import { useListingRealtime } from '@/features/listings/useListingRealtime';
import { ReservePanel } from '@/features/orders/ReservePanel';
import { useNow } from '@/hooks/useNow';
import { formatDateTime } from '@/lib/format';
import { makeStyles } from '@/theme';
import { rpcErrorText } from '@/lib/rpcErrors';

export default function ListingDetailRoute() {
  return (
    <FreshOnFocus>
      <ListingDetail />
    </FreshOnFocus>
  );
}

function ListingDetail() {
  const styles = useStyles();
  const { t, i18n } = useTranslation();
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
  const photoPath = listing.data?.photo_path ?? null;
  const photo = useQuery({
    queryKey: ['listing-photo', photoPath],
    queryFn: () => fetchPhotoUrl(photoPath as string),
    enabled: photoPath !== null,
    staleTime: 5 * 60_000,
  });

  const back = (
    <Button
      label={t('common.back')}
      variant="link"
      onPress={() => (router.canGoBack() ? router.back() : router.replace('/student'))}
    />
  );

  if (listingId === '') {
    return (
      <Screen width="form">
        <EmptyState title={t('listings.notFound')} />
        {back}
      </Screen>
    );
  }
  if (listing.isPending) {
    return (
      <Screen width="form">
        <Loading />
      </Screen>
    );
  }
  if (listing.isError) {
    return (
      <Screen width="form">
        <ErrorState
          message={rpcErrorText(t, listing.error)}
          onRetry={() => void listing.refetch()}
        />
        {back}
      </Screen>
    );
  }
  if (!listing.data) {
    return (
      <Screen width="form">
        <EmptyState title={t('listings.notFound')} />
        {back}
      </Screen>
    );
  }

  const l = listing.data;
  const pastDeadline = new Date(l.pickup_deadline).getTime() <= now;
  const unavailable = l.status !== 'active' || pastDeadline;

  return (
    <Screen width="form">
      <Stack.Screen options={{ title: l.title }} />
      {back}
      {photo.data ? (
        <Image
          source={{ uri: photo.data }}
          style={styles.photo}
          contentFit="cover"
          accessibilityLabel={t('listings.photoA11y', { title: l.title })}
        />
      ) : null}
      <Title>{l.title}</Title>
      {l.is_simulated ? <SimulatedBadge /> : null}
      <Text style={styles.muted}>{l.canteen_name}</Text>
      <PriceTag normalPrice={l.normal_price} discountPrice={l.discount_price} large />
      {l.description ? <Text style={styles.body}>{l.description}</Text> : null}
      <View style={styles.meta}>
        <Text style={styles.body}>
          {l.quantity_available > 0
            ? t('listings.stockLeft', { count: l.quantity_available })
            : t('listings.soldOut')}
        </Text>
        <Text style={styles.muted}>
          {t('listings.pickupBefore', { time: formatDateTime(l.pickup_deadline, i18n.language) })}
        </Text>
        <CountdownText deadline={l.pickup_deadline} />
      </View>
      <ReservePanel
        key={l.id}
        listingId={l.id}
        available={l.quantity_available}
        discountPrice={l.discount_price}
        unavailable={unavailable}
      />
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  photo: {
    width: '100%',
    aspectRatio: 4 / 3,
    borderRadius: t.radius.lg,
    backgroundColor: t.colors.surfaceAlt,
  },
  meta: { gap: t.spacing.xs },
  body: { ...t.type.body, color: t.colors.text },
  muted: { ...t.type.body, color: t.colors.textMuted },
}));
