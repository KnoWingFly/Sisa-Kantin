import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import {
  AppText,
  Badge,
  CountdownPill,
  Icon,
  PhotoThumb,
  PressableScale,
  StatusChip,
} from '@/components';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { discountPercent, formatRupiah } from '@/lib/format';
import { makeStyles, useTheme } from '@/theme';

import type { Listing } from './api';

/**
 * The soonest-ending offer as the one featured card of Beranda (Pasar Pagi): photo, discount and
 * countdown over a bottom scrim with the title, canteen, price and reserve affordance. From desktop
 * it becomes a split card (photo beside the details). Tapping anywhere opens the offer detail,
 * where the existing reserve flow runs.
 */
export function FeaturedListingCard({ listing }: { listing: Listing }) {
  const { t } = useTranslation();
  const styles = useStyles();
  const theme = useTheme();
  const { breakpoint } = useBreakpoint();
  const wide = breakpoint === 'desktop';
  const percent = discountPercent(listing.normal_price, listing.discount_price);
  const soldOut = listing.quantity_available <= 0;
  const stockText = soldOut
    ? t('listings.soldOut')
    : t('listings.stockLeft', { count: listing.quantity_available });
  const where = listing.canteen_location
    ? `${listing.canteen_name} · ${listing.canteen_location}`
    : listing.canteen_name;
  const a11y = `${listing.title}. ${where}. ${t('listings.priceA11y', {
    price: formatRupiah(listing.discount_price),
    normal: formatRupiah(listing.normal_price),
  })}. ${stockText}. ${t('reserve.now')}`;
  const open = () => router.push({ pathname: '/student/listing/[id]', params: { id: listing.id } });

  const media = (
    <View style={[styles.media, wide ? styles.mediaWide : null]}>
      <PhotoThumb
        path={listing.photo_path}
        label={listing.title}
        category={listing.category}
        variant={wide ? 'fill' : 'card'}
        style={styles.photo}
      />
      <View style={styles.badgeRow} pointerEvents="none">
        {percent > 0 ? (
          <Badge label={t('listings.discountBadge', { percent })} tone="discount" solid />
        ) : (
          <View />
        )}
        <CountdownPill deadline={listing.pickup_deadline} overlay />
      </View>
      {wide ? null : (
        <LinearGradient
          colors={[theme.colors.photoScrimEdge, theme.colors.photoScrim]}
          start={{ x: 0, y: 0 }}
          end={{ x: 0, y: 1 }}
          style={styles.scrim}
          pointerEvents="none"
        />
      )}
    </View>
  );

  const details = (
    <View style={[styles.details, wide ? styles.detailsWide : styles.detailsOnPhoto]}>
      <View style={styles.metaRow}>
        <View style={[styles.kicker, wide ? styles.kickerWide : null]}>
          <Icon name="zap" size="xs" color={wide ? 'primaryText' : 'heroDot'} />
          <AppText variant="captionXs" color={wide ? 'primaryText' : 'onHero'} numberOfLines={1}>
            {t('student.featuredKicker')}
          </AppText>
        </View>
        <StatusChip label={stockText} tone={soldOut ? 'neutral' : 'urgency'} />
      </View>

      <AppText
        variant={wide ? 'metricLg' : 'titleLg'}
        color={wide ? 'text' : 'onHero'}
        numberOfLines={2}
        style={styles.title}
      >
        {listing.title}
      </AppText>

      <View style={styles.place}>
        <Icon name="store" size="xs" color={wide ? 'textMuted' : 'onHeroMuted'} />
        <AppText
          variant="labelSm"
          color={wide ? 'textMuted' : 'onHeroMuted'}
          numberOfLines={1}
          style={styles.shrink}
        >
          {where}
        </AppText>
      </View>

      <View style={styles.bottom}>
        <View style={styles.price}>
          <AppText
            variant="metricLg"
            color={wide ? 'text' : 'onHero'}
            numberOfLines={1}
            style={styles.tabular}
          >
            {formatRupiah(listing.discount_price)}
          </AppText>
          <AppText
            variant="labelMd"
            color={wide ? 'textMuted' : 'onHeroMuted'}
            numberOfLines={1}
            style={[styles.tabular, styles.oldPrice]}
          >
            {formatRupiah(listing.normal_price)}
          </AppText>
        </View>
        <View style={[styles.cta, wide ? styles.ctaWide : null]}>
          <AppText variant="bodyStrong" color={wide ? 'onPrimary' : 'primary'}>
            {soldOut ? t('reserve.soldOutButton') : t('reserve.now')}
          </AppText>
          <Icon name="arrow-right" size="sm" color={wide ? 'onPrimary' : 'primary'} />
        </View>
      </View>
    </View>
  );

  return (
    <PressableScale
      accessibilityRole="link"
      accessibilityLabel={a11y}
      accessibilityHint={t('common.viewDetail')}
      onPress={open}
      style={[styles.card, wide ? styles.cardWide : null, soldOut ? styles.soldOut : null]}
      testID={`featured-${listing.id}`}
    >
      {wide ? (
        <>
          {media}
          {details}
        </>
      ) : (
        <View>
          {media}
          {details}
        </View>
      )}
    </PressableScale>
  );
}

const useStyles = makeStyles((t) => ({
  card: {
    overflow: 'hidden',
    borderRadius: t.radius.card,
    backgroundColor: t.colors.surface,
    ...t.floating,
  },
  cardWide: {
    flexDirection: 'row',
    alignItems: 'stretch',
    minHeight: 340,
  },
  soldOut: { opacity: t.opacity.disabled },
  media: { position: 'relative', backgroundColor: t.colors.surfaceAlt },
  mediaWide: { flex: 1.15, minHeight: 340 },
  photo: { borderRadius: 0 },
  badgeRow: {
    position: 'absolute',
    top: t.spacing.sm + t.spacing.xs / 2,
    left: t.spacing.sm + t.spacing.xs / 2,
    right: t.spacing.sm + t.spacing.xs / 2,
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: t.spacing.sm,
  },
  scrim: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  details: { padding: t.spacing.lg, gap: t.spacing.sm },
  detailsOnPhoto: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    left: 0,
    gap: t.spacing.xs,
  },
  detailsWide: {
    flex: 0.85,
    justifyContent: 'center',
    padding: t.spacing.xxl,
    gap: t.spacing.md,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: t.spacing.sm,
  },
  kicker: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.xs,
    paddingHorizontal: t.spacing.sm,
    paddingVertical: t.spacing.xs,
    borderRadius: t.radius.pill,
    borderWidth: t.layout.hairline,
    borderColor: t.colors.heroTile,
    backgroundColor: t.colors.photoScrim,
  },
  kickerWide: {
    borderColor: t.colors.primarySoft,
    backgroundColor: t.colors.primarySoft,
  },
  title: { marginTop: t.spacing.xs / 2 },
  place: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs },
  shrink: { flexShrink: 1, minWidth: 0 },
  bottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: t.spacing.md,
    marginTop: t.spacing.xs,
  },
  price: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    columnGap: t.spacing.sm,
    rowGap: t.spacing.xs,
  },
  tabular: { fontVariant: ['tabular-nums'] },
  oldPrice: { textDecorationLine: 'line-through' },
  cta: {
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: t.spacing.xs,
    minHeight: t.layout.minTouchTarget,
    paddingHorizontal: t.spacing.lg,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.onHero,
  },
  ctaWide: { backgroundColor: t.colors.primary },
}));
