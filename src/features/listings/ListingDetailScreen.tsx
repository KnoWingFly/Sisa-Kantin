import { useQuery } from '@tanstack/react-query';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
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
  countdown,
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

/** Countdown pill thresholds in minutes left (ASSUMPTION, product decision for this pass). */
const PICKUP_SOON_MINUTES = 15;
const PICKUP_URGENT_MINUTES = 5;
/** Below this many portions the stock bar turns amber and names the exact count. */
const STOCK_LOW_COUNT = 2;

type PickupTone = 'calm' | 'soon' | 'urgent';

function pickupTone(minutesLeft: number): PickupTone {
  if (minutesLeft < PICKUP_URGENT_MINUTES) return 'urgent';
  if (minutesLeft <= PICKUP_SOON_MINUTES) return 'soon';
  return 'calm';
}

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

/**
 * One segment per portion; filled segments are still available. Plain Views so no chart library
 * (and no SVG ring) is needed. Decorative: the text label carries the meaning for screen readers.
 */
function StockSegments({ available, total }: { available: number; total: number }) {
  const styles = useStyles();
  const low = available <= STOCK_LOW_COUNT;
  // TODO(assumption): total portions field. The API always sends quantity_total; without a usable
  // total we fall back to the remaining count so every rendered segment is filled.
  const count = Number.isFinite(total) && total > 0 ? Math.floor(total) : Math.max(available, 1);
  const filled = Math.min(Math.max(available, 0), count);
  return (
    <View
      style={styles.segments}
      aria-hidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
    >
      {Array.from({ length: count }, (_, index) => (
        <View
          key={index}
          style={[
            styles.segment,
            index < filled ? (low ? styles.segmentLow : styles.segmentFilled) : styles.segmentEmpty,
          ]}
        />
      ))}
    </View>
  );
}

/** Pickup steps: same card on mobile and in the wide left column. */
function HowToCard({ place, time }: { place: string; time: string }) {
  const { t } = useTranslation();
  const styles = useStyles();
  const steps = [t('howto.step1'), t('howto.step2', { place, time }), t('howto.step3')];
  return (
    <Card style={styles.howtoCard} testID="detail-howto">
      <AppText variant="titleMd" role="heading" aria-level={2}>
        {t('howto.title')}
      </AppText>
      {steps.map((step, index) => (
        <View key={index} style={styles.howtoStep}>
          <View style={styles.howtoBadge}>
            <AppText variant="labelMd" color="primaryText">
              {index + 1}
            </AppText>
          </View>
          <AppText color="textMuted" style={styles.howtoText}>
            {step}
          </AppText>
        </View>
      ))}
    </Card>
  );
}

/**
 * Only real prose reaches the About card. Empty strings, punctuation-only strings and short
 * placeholder-like fragments ("What ????") are dropped instead of being rendered.
 */
function meaningfulDescription(text: string | null | undefined): string | null {
  const trimmed = (text ?? '').trim();
  if (!trimmed) return null;
  const words = trimmed
    .replace(/[\s.,!?;:'"()[\]{}<>/\\|@#$%^&*_+=~`-]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const onlyWord = words.length === 1 ? words[0] : undefined;
  if (!onlyWord && words.length === 0) return null;
  const placeholderLike = onlyWord !== undefined && onlyWord.length < 8 && onlyWord !== trimmed;
  return placeholderLike ? null : trimmed;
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
  const now = useNow(1000);
  const { breakpoint } = useBreakpoint();
  const desktop = breakpoint === 'desktop';
  const bookmarks = useBookmarks();
  const [infoOpen, setInfoOpen] = useState(false);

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
  const deadlineTime = formatTime(l.pickup_deadline, i18n.language);
  const pickupLabel = isTodayInJakarta(l.pickup_deadline, now)
    ? t('listings.countdownPickupBefore', { time: deadlineTime })
    : t('listings.countdownPickupBeforeOtherDay', {
        time: deadlineTime,
        date: formatDate(jakartaDate(new Date(l.pickup_deadline).getTime()), i18n.language),
      });
  const percent = discountPercent(l.normal_price, l.discount_price);
  const left = countdown(l.pickup_deadline, now);
  const minutesLeft = Math.max(0, Math.ceil(left.totalSeconds / 60));
  const urgent = !left.expired && left.totalSeconds <= 5 * 60;
  const pickupState: PickupTone = left.expired ? 'urgent' : pickupTone(minutesLeft);
  const soldOut = !unavailable && l.quantity_available <= 0;
  const description = meaningfulDescription(l.description);
  const locationValue = t('listings.locationValue', {
    canteen: l.canteen_name,
    location: l.canteen_location,
  });

  const reservePanel = (
    <ReservePanel
      key={l.id}
      listingId={l.id}
      title={l.title}
      pickupPlace={locationValue}
      pickupTime={deadlineTime}
      discountPrice={l.discount_price}
      available={l.quantity_available}
      unavailable={unavailable}
      expired={pastDeadline}
      urgent={urgent}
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
      <View
        style={[
          styles.heartOverlay,
          { top: desktop ? theme.spacing.lg : insets.top + theme.spacing.md },
        ]}
      >
        <HeartButton
          name={l.title}
          bookmarked={bookmarks.isBookmarked(l.menu_item_id)}
          onToggle={() => bookmarks.toggle(l.menu_item_id)}
          showLabel
          testID="detail-heart"
        />
      </View>
    </View>
  );

  const board = (
    <FloatingSummaryCard testID="detail-board" style={desktop ? undefined : styles.boardMobile}>
      <View style={styles.kickerRow}>
        <Icon name="zap" size="xs" color="primaryText" />
        <AppText variant="labelSm" color="primaryText" style={styles.kicker}>
          {t('listings.boardKicker')}
        </AppText>
        <IconButton
          icon="info"
          accessibilityLabel={t('listings.boardInfo')}
          onPress={() => setInfoOpen((open) => !open)}
          hitSlop={theme.spacing.xs}
          testID="detail-info"
        />
        <View style={styles.kickerSpacer} />
      </View>
      {infoOpen ? (
        <AppText variant="labelSm" color="textMuted" testID="detail-info-text">
          {t('listings.boardInfo')}
        </AppText>
      ) : null}
      <View style={styles.titleBlock}>
        <AppText variant="titleLg" role="heading" aria-level={1}>
          {l.title}
        </AppText>
        <View style={styles.locationRow} accessible accessibilityLabel={locationValue}>
          <Icon name="map-pin" size="sm" color="textMuted" />
          <AppText variant="labelMd" color="textMuted">
            {locationValue}
          </AppText>
        </View>
        <View style={styles.priceRow}>
          <PriceTag
            normalPrice={l.normal_price}
            discountPrice={l.discount_price}
            size="large"
            hideBadge
          />
          {percent > 0 ? (
            <View style={styles.priceChip}>
              <Badge
                label={t('listings.discountBadge', { percent })}
                tone="discount"
                testID="detail-discount"
              />
            </View>
          ) : null}
        </View>
      </View>
      {bookmarks.error ? (
        <Toast message={bookmarks.error} tone="danger" onHide={bookmarks.clearError} />
      ) : null}
      {l.is_simulated ? (
        <View style={styles.chips}>
          <SimulatedBadge />
        </View>
      ) : null}
      <View style={styles.statusCard} testID="detail-status">
        <View style={styles.deadlineBlock}>
          <View style={styles.deadlineRow}>
            <View style={styles.deadlineHeadline}>
              <Icon
                name="clock"
                size="sm"
                color={
                  pickupState === 'urgent'
                    ? 'danger'
                    : pickupState === 'soon'
                      ? 'urgency'
                      : 'textMuted'
                }
              />
              <AppText
                variant="bodyStrong"
                color={
                  pickupState === 'urgent' ? 'danger' : pickupState === 'soon' ? 'urgency' : 'text'
                }
              >
                {pickupLabel}
              </AppText>
            </View>
            <View
              style={[
                styles.countdownPill,
                pickupState === 'urgent'
                  ? styles.pillUrgent
                  : pickupState === 'soon'
                    ? styles.pillSoon
                    : styles.pillCalm,
              ]}
            >
              <AppText
                variant="labelSm"
                color={
                  pickupState === 'urgent'
                    ? 'dangerText'
                    : pickupState === 'soon'
                      ? 'urgency'
                      : 'primaryText'
                }
                style={styles.tabular}
                numberOfLines={1}
                accessibilityLiveRegion="polite"
                testID="detail-countdown"
              >
                {left.expired
                  ? t('listings.deadlinePassed')
                  : t('listings.minutesLeft', { count: minutesLeft })}
              </AppText>
            </View>
          </View>
          {pickupState === 'urgent' && !left.expired ? (
            <View style={styles.warningRow}>
              <Icon name="clock-alert" size="xs" color="danger" />
              <AppText variant="labelSm" color="danger">
                {t('listings.pickupWarning')}
              </AppText>
            </View>
          ) : null}
        </View>
        <View style={styles.divider} />
        <View
          style={styles.stockBlock}
          accessible
          accessibilityLabel={t('listings.stockLeft', { count: l.quantity_available })}
          testID="detail-stock"
        >
          <View style={styles.stockHeader}>
            <AppText
              variant="bodyStrong"
              color={soldOut ? 'danger' : 'text'}
              style={styles.tabular}
            >
              {t('listings.stockLeft', { count: l.quantity_available })}
            </AppText>
            {l.quantity_available <= STOCK_LOW_COUNT ? (
              <AppText variant="labelSm" color="urgency" style={styles.tabular}>
                {t('listings.stockLow', { n: l.quantity_available })}
              </AppText>
            ) : null}
          </View>
          <StockSegments available={l.quantity_available} total={l.quantity_total} />
        </View>
        {l.consume_by ? (
          <AppText variant="labelSm" color="textMuted" testID="detail-consume-by">
            {t('listings.eatBeforeRecommended', {
              time: formatTime(l.consume_by, i18n.language),
            })}
          </AppText>
        ) : null}
      </View>
      <View style={styles.info}>
        <InfoRow
          icon="wallet"
          label={t('listings.paymentLabel')}
          value={t('listings.paymentValue')}
        />
      </View>
    </FloatingSummaryCard>
  );

  const descriptionCard = description ? (
    <Card style={styles.descCard} testID="detail-description">
      <AppText variant="titleMd" role="heading" aria-level={2}>
        {t('listings.descriptionTitle')}
      </AppText>
      <AppText color="textMuted">{description}</AppText>
    </Card>
  ) : null;

  const howtoCard = <HowToCard place={locationValue} time={deadlineTime} />;

  // Desktop: photo, description and pickup steps on the left, the rescue board and reserve card on
  // the right.
  if (desktop) {
    return (
      <Screen padded={false} safeTop={false} cap={theme.layout.detailMaxWidth}>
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
            {descriptionCard}
            {howtoCard}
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
        <View style={styles.bodyStack}>
          <FadeRise>{board}</FadeRise>
          {descriptionCard}
          {howtoCard}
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
    aspectRatio: 4 / 3,
    borderBottomLeftRadius: t.radius.sheet,
    borderBottomRightRadius: t.radius.sheet,
    overflow: 'hidden',
    backgroundColor: t.colors.surfaceAlt,
  },
  heroWide: { borderRadius: t.radius.card },
  photoFill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  photo: { width: '100%', height: '100%', aspectRatio: undefined, borderRadius: 0 },
  photoShade: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  backOverlay: { position: 'absolute', left: t.layout.gutter },
  heartOverlay: { position: 'absolute', right: t.layout.gutter },
  body: { paddingHorizontal: t.layout.gutter, paddingBottom: t.spacing.xxxl },
  bodyStack: { gap: t.spacing.xl },
  boardMobile: {
    marginTop: -t.spacing.xl,
    borderTopLeftRadius: t.radius.xl,
    borderTopRightRadius: t.radius.xl,
    zIndex: 1,
    shadowColor: t.colors.navy,
    shadowOffset: { width: 0, height: -6 },
    shadowOpacity: 0.12,
    shadowRadius: 18,
    elevation: 8,
  },
  kickerRow: {
    minHeight: t.layout.minTouchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.xs,
  },
  kicker: { textTransform: 'uppercase', letterSpacing: 1.4 },
  kickerSpacer: { flex: 1 },
  titleBlock: { gap: t.spacing.sm },
  locationRow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs },
  priceRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: t.spacing.sm,
    rowGap: t.spacing.xs,
  },
  priceChip: { alignSelf: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm },
  statusCard: {
    gap: t.spacing.md,
    padding: t.spacing.md,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.surfaceAlt,
  },
  stockBlock: { gap: t.spacing.xs },
  stockHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: t.spacing.sm,
    rowGap: t.spacing.xs,
  },
  segments: { width: '100%', flexDirection: 'row', gap: t.spacing.xs },
  segment: {
    flex: 1,
    height: t.spacing.sm,
    borderRadius: t.spacing.xs,
  },
  segmentFilled: { backgroundColor: t.colors.primary },
  segmentLow: { backgroundColor: t.colors.urgency },
  segmentEmpty: { backgroundColor: t.colors.stockTrack },
  deadlineBlock: { gap: t.spacing.xs },
  deadlineRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: t.spacing.sm,
    rowGap: t.spacing.xs,
  },
  deadlineHeadline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.xs,
    flexShrink: 1,
  },
  countdownPill: {
    paddingHorizontal: t.spacing.sm,
    paddingVertical: t.spacing.xs,
    borderRadius: t.radius.pill,
  },
  pillCalm: { backgroundColor: t.colors.primarySoft },
  pillSoon: { backgroundColor: t.colors.urgencySoft },
  pillUrgent: { backgroundColor: t.colors.dangerSoft },
  divider: { height: t.layout.hairline, backgroundColor: t.colors.stockTrack },
  warningRow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs },
  tabular: { fontVariant: ['tabular-nums'] },
  info: {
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
  howtoCard: { gap: t.spacing.md },
  howtoStep: { flexDirection: 'row', alignItems: 'flex-start', gap: t.spacing.md },
  howtoBadge: {
    width: t.layout.avatar.sm,
    height: t.layout.avatar.sm,
    borderRadius: t.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.primarySoft,
  },
  howtoText: { flex: 1, minWidth: 0 },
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
