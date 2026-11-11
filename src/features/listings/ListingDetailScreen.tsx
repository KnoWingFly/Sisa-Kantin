import { useQuery } from '@tanstack/react-query';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { z } from 'zod';

import {
  AppText,
  Badge,
  Card,
  ConsumeByChip,
  DeadlineCountdown,
  EmptyState,
  ErrorState,
  FadeRise,
  FloatingSummaryCard,
  Icon,
  IconButton,
  Loading,
  PhotoThumb,
  PriceTag,
  Screen,
  StockRing,
  Toast,
  easeInOut,
  useMotionEnabled,
  type IconName,
} from '@/components';
import { SimulatedBadge } from '@/components/SimulatedBadge';
import { HeartButton } from '@/features/bookmarks/HeartButton';
import { useBookmarks } from '@/features/bookmarks/useBookmarks';
import { ReservePanel } from '@/features/orders/ReservePanel';
import { useNow } from '@/hooks/useNow';
import {
  discountPercent,
  formatDate,
  formatTime,
  isTodayInJakarta,
  jakartaDate,
} from '@/lib/format';
import { rpcErrorText } from '@/lib/rpcErrors';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { useDocumentTitle } from '@/lib/useDocumentTitle';
import { makeStyles, useTheme } from '@/theme';

import { fetchListing, listingKeys } from './api';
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

/** The photo gets a very slow push-in; the reduced-motion setting leaves it still. */
function CinematicPhoto({
  path,
  label,
  category,
}: {
  path: string | null;
  label: string;
  category?: string | null;
}) {
  const styles = useStyles();
  const theme = useTheme();
  const motionEnabled = useMotionEnabled();
  const scale = useSharedValue(1);
  const zoom = theme.motion.detailPhotoZoom;
  const duration = theme.motion.detailPhotoZoomMs;

  useEffect(() => {
    if (!motionEnabled) {
      scale.set(1);
      return;
    }
    scale.set(withRepeat(withTiming(zoom, { duration, easing: easeInOut }), -1, true));
    return () => scale.set(1);
  }, [motionEnabled, scale, zoom, duration]);

  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));

  return (
    <Animated.View style={[styles.photoFill, animated]}>
      <PhotoThumb
        path={path}
        label={label}
        category={category}
        variant="fill"
        style={styles.photo}
        testID="detail-photo"
      />
    </Animated.View>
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
      <ErrorState message={rpcErrorText(t, listing.error)} onRetry={() => listing.refetch()} />,
    );
  }

  const l = listing.data;
  if (!l) return null;
  const pastDeadline = new Date(l.pickup_deadline).getTime() <= now;
  const unavailable = l.status !== 'active' || pastDeadline;
  const time = formatTime(l.pickup_deadline, i18n.language);
  const pickupLabel = isTodayInJakarta(l.pickup_deadline, now)
    ? t('listings.countdownPickupBefore', { time })
    : t('listings.countdownPickupBeforeOtherDay', {
        time,
        date: formatDate(jakartaDate(new Date(l.pickup_deadline).getTime()), i18n.language),
      });
  const percent = discountPercent(l.normal_price, l.discount_price);

  const reservePanel = (
    <ReservePanel
      key={l.id}
      listingId={l.id}
      available={l.quantity_available}
      discountPrice={l.discount_price}
      unavailable={unavailable}
      pickupLabel={pickupLabel}
    />
  );

  const photo = (
    <View style={[styles.heroWrap, desktop ? styles.heroWide : null]}>
      <CinematicPhoto
        path={l.photo_path}
        label={t('listings.photoA11y', { title: l.title })}
        category={l.category}
      />
      <LinearGradient
        colors={[theme.colors.scrim, 'transparent', theme.colors.scrim]}
        locations={[0, 0.45, 1]}
        style={styles.photoShade}
        pointerEvents="none"
      />
      {desktop ? null : (
        <View style={[styles.backOverlay, { top: insets.top + theme.spacing.md }]}>
          <BackButton />
        </View>
      )}
      {percent > 0 ? (
        <View style={styles.discount}>
          <Badge
            label={t('listings.discountBadge', { percent })}
            tone="discount"
            solid
            testID="detail-discount"
          />
        </View>
      ) : null}
      {desktop ? (
        <View style={styles.deskPrice}>
          <View style={styles.priceTag}>
            <PriceTag
              normalPrice={l.normal_price}
              discountPrice={l.discount_price}
              size="large"
              hideBadge
              stacked
            />
          </View>
        </View>
      ) : null}
    </View>
  );

  const board = (
    <FloatingSummaryCard testID="detail-board">
      <View style={styles.boardTop}>
        <View style={styles.kickerRow}>
          <Icon name="zap" size="xs" color="primaryText" />
          <AppText variant="captionXs" color="primaryText" style={styles.kicker}>
            {t('listings.boardKicker')}
          </AppText>
        </View>
        <HeartButton
          name={l.title}
          bookmarked={bookmarks.isBookmarked(l.menu_item_id)}
          onToggle={() => bookmarks.toggle(l.menu_item_id)}
          testID="detail-heart"
        />
      </View>
      <View style={styles.titleBlock}>
        <AppText variant="titleLg" role="heading" aria-level={1}>
          {l.title}
        </AppText>
        <View style={styles.canteenRow}>
          <Icon name="store" size="sm" color="textMuted" />
          <AppText variant="labelMd" color="textMuted">
            {`${l.canteen_name} · ${l.canteen_location}`}
          </AppText>
        </View>
      </View>
      {bookmarks.error ? (
        <Toast message={bookmarks.error} tone="danger" onHide={bookmarks.clearError} />
      ) : null}
      {l.is_simulated || l.consume_by ? (
        <View style={styles.chips}>
          {l.is_simulated ? <SimulatedBadge /> : null}
          {l.consume_by ? <ConsumeByChip iso={l.consume_by} testID="detail-consume-by" /> : null}
        </View>
      ) : null}
      <View style={styles.boardMain}>
        <StockRing
          available={l.quantity_available}
          total={l.quantity_total}
          testID="detail-stock-ring"
        />
        <DeadlineCountdown
          deadline={l.pickup_deadline}
          pickupLabel={pickupLabel}
          testID="detail-countdown"
        />
      </View>
      <View style={styles.info}>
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
    <Card style={styles.descCard}>
      <AppText variant="titleMd" role="heading" aria-level={2}>
        {t('listings.descriptionTitle')}
      </AppText>
      <AppText color="textMuted">{l.description}</AppText>
    </Card>
  ) : null;

  // Desktop: photo and description on the left, the rescue board and reserve card on the right.
  if (desktop) {
    return (
      <Screen padded={false} safeTop={false}>
        <View style={styles.deskBar}>
          <BackButton />
          <View style={styles.deskBarText}>
            <AppText variant="labelSm" color="textMuted">
              {t('listings.detailTitle')}
            </AppText>
            <AppText variant="bodyMedium">{l.canteen_name}</AppText>
          </View>
        </View>
        <View style={styles.deskRow}>
          <View style={styles.deskPhotoCol}>
            {photo}
            {description}
          </View>
          <View style={styles.deskInfoCol}>
            {board}
            <Card style={styles.reserveCard}>{reservePanel}</Card>
          </View>
        </View>
      </Screen>
    );
  }

  return (
    <Screen padded={false} safeTop={false} footer={reservePanel}>
      {photo}
      <View style={styles.body}>
        <View style={styles.mobileTag}>
          <View style={styles.priceTag}>
            <PriceTag
              normalPrice={l.normal_price}
              discountPrice={l.discount_price}
              size="large"
              hideBadge
              stacked
            />
          </View>
        </View>
        <View style={styles.bodyStack}>
          <FadeRise>{board}</FadeRise>
          {description}
        </View>
      </View>
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1 },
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
    backgroundColor: t.colors.surfaceAlt,
  },
  heroWide: { height: t.layout.detailHeroWide, borderRadius: t.radius.card },
  photoFill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  photo: { width: '100%', height: '100%', aspectRatio: undefined, borderRadius: 0 },
  photoShade: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  backOverlay: { position: 'absolute', left: t.layout.gutter },
  discount: { position: 'absolute', left: t.layout.gutter, bottom: t.spacing.lg },
  deskPrice: { position: 'absolute', right: t.spacing.lg, bottom: t.spacing.lg },
  priceTag: {
    alignSelf: 'flex-end',
    paddingHorizontal: t.spacing.lg,
    paddingVertical: t.spacing.md,
    borderRadius: t.radius.lg,
    backgroundColor: t.colors.surface,
    ...t.floating,
  },
  mobileTag: {
    alignSelf: 'flex-end',
    marginTop: -t.layout.detailTagOverlap,
    marginBottom: -t.layout.detailTagTuck,
    zIndex: 3,
  },
  body: { paddingHorizontal: t.layout.gutter, paddingBottom: t.spacing.xxxl },
  bodyStack: { gap: t.spacing.xl },
  boardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: t.spacing.sm,
  },
  kickerRow: {
    flex: 1,
    minWidth: 0,
    height: t.layout.overlayButton,
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.xs,
  },
  kicker: { textTransform: 'uppercase', letterSpacing: 1.4 },
  titleBlock: { gap: t.spacing.xs },
  canteenRow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm },
  boardMain: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.lg },
  info: {
    gap: t.spacing.lg,
    paddingTop: t.spacing.lg,
    borderTopWidth: t.layout.hairline,
    borderTopColor: t.colors.border,
  },
  infoRow: { flexDirection: 'row', alignItems: 'flex-start', gap: t.spacing.md },
  infoIcon: {
    width: t.layout.avatar.sm,
    height: t.layout.avatar.sm,
    borderRadius: t.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.surfaceAlt,
  },
  descCard: { gap: t.spacing.sm },
  deskBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    paddingHorizontal: t.layout.gutter,
    paddingTop: t.spacing.lg,
  },
  deskBarText: { gap: 1 },
  deskRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: t.spacing.xl,
    padding: t.layout.gutter,
  },
  deskPhotoCol: { flex: 1.1, minWidth: 0, gap: t.spacing.xl },
  deskInfoCol: { flex: 1, minWidth: 0, gap: t.spacing.lg },
  reserveCard: { gap: t.spacing.md },
}));
