import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, Card, Icon, PhotoThumb, PressableScale, PriceTag } from '@/components';
import { formatRupiah, formatTime } from '@/lib/format';
import { makeStyles } from '@/theme';

import type { MenuOffer } from './api';
import { HeartButton } from './HeartButton';

/**
 * "Ada penawaran · sisa 3 porsi · ambil sebelum 14.30" (urgency) or a muted "Belum ada penawaran".
 * The price itself is shown by the PriceTag next to it.
 */
export function MenuOfferLine({
  offer,
  onPress,
}: {
  offer: MenuOffer | null;
  onPress?: () => void;
}) {
  const { t, i18n } = useTranslation();
  const styles = useStyles();
  if (!offer) {
    return (
      <AppText variant="labelSm" color="textMuted" numberOfLines={1}>
        {t('menuList.noOffer')}
      </AppText>
    );
  }
  const text = t('menuList.offerStock', {
    count: offer.remaining,
    time: formatTime(offer.deadline, i18n.language),
  });
  const content = (
    <View style={styles.offer}>
      <Icon name="tag" size="xs" color="urgency" />
      <AppText variant="labelMd" color="urgency" numberOfLines={2} style={styles.shrink}>
        {text}
      </AppText>
    </View>
  );
  if (!onPress) return content;
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="link"
      accessibilityLabel={t('menuList.openOfferA11y', { offer: text })}
      containerStyle={styles.offerLinkWrap}
      style={styles.offerLink}
    >
      {content}
    </PressableScale>
  );
}

/** Offer price (discount + struck normal) when on offer, otherwise the normal price. */
export function MenuPrice({
  normalPrice,
  offer,
}: {
  normalPrice: number;
  offer: MenuOffer | null;
}) {
  const { t } = useTranslation();
  const styles = useStyles();
  if (offer) return <PriceTag normalPrice={normalPrice} discountPrice={offer.price} hideBadge />;
  return (
    <AppText
      variant="titleMd"
      style={styles.tabular}
      accessibilityLabel={t('menuList.normalPriceA11y', { price: formatRupiah(normalPrice) })}
    >
      {formatRupiah(normalPrice)}
    </AppText>
  );
}

type MenuRowProps = {
  name: string;
  /** Translated category label. */
  category: string;
  photoPath: string | null;
  normalPrice: number;
  description?: string | null;
  /** Shown before the category, e.g. the canteen name on Favorit. */
  subtitle?: string;
  offer: MenuOffer | null;
  bookmarked: boolean;
  onToggleBookmark: () => void;
  /** Tapping the photo and text. */
  onPress: () => void;
  /** Tapping the offer line (opens the penawaran) when the card press goes elsewhere. */
  onOfferPress?: () => void;
  testID?: string;
};

/**
 * One menu as a flat card (place several in a ResponsiveGrid): square photo, name, category,
 * description, price, offer line and the heart.
 */
export function MenuRow({
  name,
  category,
  photoPath,
  normalPrice,
  description,
  subtitle,
  offer,
  bookmarked,
  onToggleBookmark,
  onPress,
  onOfferPress,
  testID,
}: MenuRowProps) {
  const styles = useStyles();
  const meta = subtitle ? `${subtitle} · ${category}` : category;
  return (
    <Card padding="md" testID={testID}>
      <View style={styles.row}>
        <PressableScale
          containerStyle={styles.flex}
          accessibilityRole="button"
          accessibilityLabel={[name, subtitle, category].filter(Boolean).join(', ')}
          onPress={onPress}
          style={styles.main}
        >
          <PhotoThumb
            path={photoPath}
            label={name}
            category={category}
            variant="thumb"
            style={styles.photo}
          />
          <View style={styles.text}>
            <AppText variant="bodyStrong" numberOfLines={2}>
              {name}
            </AppText>
            <AppText variant="labelSm" color="textMuted" numberOfLines={1}>
              {meta}
            </AppText>
            {description ? (
              <AppText variant="labelSm" color="textMuted" numberOfLines={2}>
                {description}
              </AppText>
            ) : null}
            <MenuPrice normalPrice={normalPrice} offer={offer} />
            {onOfferPress ? null : <MenuOfferLine offer={offer} />}
          </View>
        </PressableScale>
        <HeartButton name={name} bookmarked={bookmarked} onToggle={onToggleBookmark} />
      </View>
      {onOfferPress ? (
        <View style={styles.offerRow}>
          <MenuOfferLine offer={offer} onPress={offer ? onOfferPress : undefined} />
        </View>
      ) : null}
    </Card>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1, minWidth: 0 },
  shrink: { flexShrink: 1 },
  tabular: { fontVariant: ['tabular-nums'] },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: t.spacing.xs },
  main: { flexDirection: 'row', alignItems: 'flex-start', gap: t.spacing.md },
  photo: { width: t.layout.menuCardThumb, height: t.layout.menuCardThumb },
  text: { flex: 1, minWidth: 0, gap: t.spacing.xs },
  offerRow: { paddingLeft: t.layout.menuCardThumb + t.spacing.md },
  offer: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs },
  offerLinkWrap: { alignSelf: 'flex-start' },
  offerLink: {
    alignSelf: 'flex-start',
    minHeight: t.layout.minTouchTarget,
    justifyContent: 'center',
  },
}));
