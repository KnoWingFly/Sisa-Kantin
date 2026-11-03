import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { z } from 'zod';

import {
  AppText,
  Card,
  ConsumeByChip,
  EmptyState,
  ErrorState,
  FloatingSummaryCard,
  Icon,
  IconButton,
  Loading,
  PhotoThumb,
  PriceTag,
  SavingsCallout,
  Screen,
  Toast,
  type IconName,
} from '@/components';
import { SimulatedBadge } from '@/components/SimulatedBadge';
import { HeartButton } from '@/features/bookmarks/HeartButton';
import { useBookmarks } from '@/features/bookmarks/useBookmarks';
import { ReservePanel } from '@/features/orders/ReservePanel';
import { useNow } from '@/hooks/useNow';
import { formatDate, formatTime, isTodayInJakarta, jakartaDate } from '@/lib/format';
import { rpcErrorText } from '@/lib/rpcErrors';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { useDocumentTitle } from '@/lib/useDocumentTitle';
import { makeStyles, useTheme } from '@/theme';

import { fetchListing, listingKeys } from './api';
import { timeLeftText } from './timeLeft';
import { useListingRealtime } from './useListingRealtime';

function BackButton() {
  const { t } = useTranslation();
  const styles = useStyles();
  return (
    <View style={styles.back}>
      <IconButton
        icon="arrow-left"
        accessibilityLabel={t('common.back')}
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/student'))}
      />
    </View>
  );
}

function InfoRow({ icon, label, value }: { icon: IconName; label: string; value: string }) {
  const styles = useStyles();
  return (
    <View style={styles.infoRow}>
      <View style={styles.infoIcon}>
        <Icon name={icon} size="md" color="primaryText" />
      </View>
      <View style={styles.flex}>
        <AppText variant="labelSm" color="textMuted">
          {label}
        </AppText>
        <AppText variant="bodyMedium">{value}</AppText>
      </View>
    </View>
  );
}

export function ListingDetailScreen() {
  const { t, i18n } = useTranslation();
  const styles = useStyles();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  // Validate before it reaches a query or a Realtime filter; anything else is "not found".
  const parsedId = z.uuid().safeParse(id);
  const listingId = parsedId.success ? parsedId.data : '';
  useListingRealtime(listingId || undefined);
  const now = useNow(5000);
  const { breakpoint } = useBreakpoint();
  const desktop = breakpoint === 'desktop';
  const bookmarks = useBookmarks();

  const listing = useQuery({
    queryKey: listingKeys.detail(listingId),
    queryFn: () => fetchListing(listingId),
    enabled: listingId !== '',
    // Realtime covers stock changes; a listing that stops being visible (closed/expired)
    // sends no event to students under RLS, so poll as a fallback.
    refetchInterval: 30_000,
  });
  useDocumentTitle(listing.data?.title ?? t('listings.detailTitle'));

  const shell = (body: React.ReactNode) => (
    <Screen padded={false} safeTop>
      <View style={styles.bar}>
        <BackButton />
      </View>
      <View style={styles.state}>{body}</View>
    </Screen>
  );

  if (listingId === '' || (listing.isSuccess && !listing.data)) {
    return shell(<EmptyState icon="search-x" title={t('listings.notFound')} />);
  }
  if (listing.isPending) return shell(<Loading />);
  if (listing.isError) {
    return shell(
      <ErrorState
        message={rpcErrorText(t, listing.error)}
        onRetry={() => listing.refetch()}
      />,
    );
  }

  const l = listing.data;
  if (!l) return null;
  const pastDeadline = new Date(l.pickup_deadline).getTime() <= now;
  const unavailable = l.status !== 'active' || pastDeadline;
  const time = formatTime(l.pickup_deadline, i18n.language);
  const left = timeLeftText(t, l.pickup_deadline, now);
  const deadlineText = `${
    isTodayInJakarta(l.pickup_deadline, now)
      ? t('listings.pickupToday', { time })
      : t('listings.pickupOtherDay', {
          date: formatDate(jakartaDate(new Date(l.pickup_deadline).getTime()), i18n.language),
          time,
        })
  } (${left})`;

  const reservePanel = (
    <ReservePanel
      key={l.id}
      listingId={l.id}
      available={l.quantity_available}
      discountPrice={l.discount_price}
      unavailable={unavailable}
    />
  );
  const photo = (
    <View style={[styles.heroWrap, desktop ? styles.heroWide : null]}>
      <PhotoThumb
        path={l.photo_path}
        label={t('listings.photoA11y', { title: l.title })}
        category={l.category}
        variant="hero"
        style={styles.photo}
        testID="detail-photo"
      />
      <LinearGradient
        colors={[theme.colors.scrim, 'transparent', theme.colors.scrim]}
        style={styles.photoShade}
        pointerEvents="none"
      />
      {desktop ? null : (
        <View style={[styles.backOverlay, { top: insets.top + theme.spacing.lg }]}>
          <BackButton />
        </View>
      )}
      <View style={styles.stock}>
        <View style={[styles.stockBadge, l.quantity_available > 0 ? null : styles.stockOut]}>
          <AppText
            variant="captionXs"
            color={l.quantity_available > 0 ? 'onUrgency' : 'textMuted'}
            style={styles.upper}
            testID="detail-stock"
          >
            {l.quantity_available > 0
              ? t('listings.stockBadge', { count: l.quantity_available })
              : t('listings.soldOut')}
          </AppText>
        </View>
      </View>
    </View>
  );
  const details = (
    <FloatingSummaryCard style={styles.card}>
      <View style={styles.titleBlock}>
        <View style={styles.canteenRow}>
          <Icon name="store" size="sm" color="textMuted" />
          <AppText variant="labelMd" color="textMuted">
            {`${l.canteen_name} · ${l.canteen_location}`}
          </AppText>
        </View>
        <View style={styles.titleRow}>
          <AppText variant="titleLg" role="heading" aria-level={1} style={styles.flex}>
            {l.title}
          </AppText>
          <HeartButton
            name={l.title}
            bookmarked={bookmarks.isBookmarked(l.menu_item_id)}
            onToggle={() => bookmarks.toggle(l.menu_item_id)}
            testID="detail-heart"
          />
        </View>
        {bookmarks.error ? (
          <Toast message={bookmarks.error} tone="danger" onHide={bookmarks.clearError} />
        ) : null}
        {l.is_simulated ? <SimulatedBadge /> : null}
        {l.consume_by ? <ConsumeByChip iso={l.consume_by} testID="detail-consume-by" /> : null}
      </View>
      <PriceTag
        normalPrice={l.normal_price}
        discountPrice={l.discount_price}
        size="large"
        hideBadge
      />
      <SavingsCallout normalPrice={l.normal_price} discountPrice={l.discount_price} />

      <View style={styles.info}>
        <InfoRow icon="clock" label={t('listings.pickupLabel')} value={deadlineText} />
        <InfoRow
          icon="map-pin"
          label={t('listings.locationLabel')}
          value={t('listings.locationValue', {
            canteen: l.canteen_name,
            location: l.canteen_location,
          })}
        />
        <InfoRow
          icon="wallet"
          label={t('listings.paymentLabel')}
          value={t('listings.paymentValue')}
        />
      </View>
    </FloatingSummaryCard>
  );
  const description = l.description ? (
    <View style={styles.titleBlock}>
      <AppText variant="titleMd" role="heading" aria-level={2}>
        {t('listings.descriptionTitle')}
      </AppText>
      <AppText color="textMuted">{l.description}</AppText>
    </View>
  ) : null;

  // Desktop: photo on the left, details and the reserve panel on the right (no bottom dock).
  if (desktop) {
    return (
      <Screen padded={false} safeTop={false}>
        <View style={styles.deskBar}>
          <BackButton />
        </View>
        <View style={styles.deskRow}>
          <View style={styles.deskPhotoCol}>
            {photo}
            {description}
          </View>
          <View style={styles.deskInfoCol}>
            {details}
            <Card>{reservePanel}</Card>
          </View>
        </View>
      </Screen>
    );
  }

  return (
    <Screen padded={false} safeTop={false} footer={reservePanel}>
      {photo}
      <View style={styles.body}>
        {details}
        {description}
      </View>
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  bar: { paddingHorizontal: t.layout.gutter, paddingTop: t.spacing.md },
  state: { padding: t.layout.gutter },
  back: {
    width: t.layout.overlayButton,
    height: t.layout.overlayButton,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.surface,
  },
  heroWrap: {
    width: '100%',
    height: t.layout.detailHero,
    borderBottomLeftRadius: t.radius.sheet,
    borderBottomRightRadius: t.radius.sheet,
    overflow: 'hidden',
  },
  heroWide: { height: t.layout.detailHeroWide, borderRadius: t.radius.card },
  deskBar: { paddingHorizontal: t.layout.gutter, paddingTop: t.spacing.lg },
  deskRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: t.spacing.xl,
    padding: t.layout.gutter,
  },
  deskPhotoCol: { flex: 1, minWidth: 0, gap: t.spacing.xl },
  deskInfoCol: { flex: 1, minWidth: 0, gap: t.spacing.lg },
  photo: { width: '100%', height: '100%', aspectRatio: undefined, borderRadius: 0 },
  photoShade: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  backOverlay: { position: 'absolute', top: t.spacing.lg, left: t.layout.gutter },
  stock: { position: 'absolute', left: t.spacing.lg, bottom: t.spacing.md },
  stockBadge: {
    paddingHorizontal: t.spacing.sm + t.spacing.xs / 2,
    paddingVertical: t.spacing.xs,
    borderRadius: t.radius.badge,
    backgroundColor: t.colors.urgency,
  },
  stockOut: { backgroundColor: t.colors.surfaceAlt },
  upper: { textTransform: 'uppercase' },
  body: { padding: t.layout.gutter, gap: t.spacing.xl },
  card: { gap: t.spacing.lg, padding: t.layout.gutter },
  titleBlock: { gap: t.spacing.xs },
  canteenRow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs },
  info: { gap: t.spacing.lg, paddingTop: t.spacing.xs },
  infoRow: { flexDirection: 'row', alignItems: 'flex-start', gap: t.spacing.md },
  infoIcon: {
    width: t.layout.avatar.sm,
    height: t.layout.avatar.sm,
    borderRadius: t.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.surfaceAlt,
  },
}));
