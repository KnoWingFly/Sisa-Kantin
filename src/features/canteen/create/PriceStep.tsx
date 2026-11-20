import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, Button, Icon, JellyRadio, SavingsCallout, TextField } from '@/components';
import {
  discountPercent,
  formatRupiah,
  groupDigitsInput,
  PRICE_INPUT_MAX_LENGTH,
} from '@/lib/format';
import { makeStyles } from '@/theme';

import { priceForDiscount } from '../predictions';

/** One tap covers every common discount; the price field stays for exact prices. */
const DISCOUNT_STEPS = [10, 20, 30, 40, 50, 60, 70, 80, 90] as const;

type PriceStepProps = {
  normalPrice: number;
  price: number | null;
  priceText: string;
  recommended: number | null;
  onPercent: (percent: number) => void;
  onUseRecommendation: () => void;
  onChangePriceText: (text: string) => void;
  error?: string;
};

/**
 * Discount picker: a live price panel, a 10–90% ladder of one-tap chips, and the exact price
 * field underneath. The ladder replaces the old three cards so a deep discount is one tap, not
 * a slider or repeated small steps.
 */
export function PriceStep({
  normalPrice,
  price,
  priceText,
  recommended,
  onPercent,
  onUseRecommendation,
  onChangePriceText,
  error,
}: PriceStepProps) {
  const styles = useStyles();
  const { t } = useTranslation();
  const recommendedPrice =
    recommended !== null && recommended > 0 ? priceForDiscount(normalPrice, recommended) : null;
  const discount = price !== null && price < normalPrice ? discountPercent(normalPrice, price) : 0;
  const selectedChip =
    price !== null
      ? DISCOUNT_STEPS.find((percent) => priceForDiscount(normalPrice, percent) === price)
      : undefined;

  return (
    <View style={styles.wrap}>
      <View style={styles.pricePanel}>
        <View style={styles.priceMain}>
          <AppText variant="labelSm" color="textMuted">
            {t('createListing.sellingPrice')}
          </AppText>
          <AppText
            variant="metricLg"
            numberOfLines={1}
            style={styles.tabular}
            testID="listing-price-preview"
          >
            {price !== null ? formatRupiah(price) : '—'}
          </AppText>
          <AppText variant="labelSm" color="textMuted">
            {t('createListing.normalPrice', { price: formatRupiah(normalPrice) })}
          </AppText>
        </View>
        <View style={styles.discountBox}>
          <AppText variant="titleLg" color="primaryText">
            {discount > 0 ? `${discount}%` : '—'}
          </AppText>
          <AppText variant="captionXs" color="textMuted">
            {t('createListing.discountLabel')}
          </AppText>
        </View>
      </View>

      <JellyRadio
        label={t('createListing.discountLabel')}
        size="lg"
        wrap
        options={DISCOUNT_STEPS.map((percent) => {
          const optionPrice = priceForDiscount(normalPrice, percent);
          return {
            value: String(percent),
            label: `${percent}%`,
            accessibilityLabel: t('createListing.priceOptionA11y', {
              percent,
              price: formatRupiah(optionPrice),
            }),
            disabled: optionPrice <= 0,
            testID: `listing-chip-${percent}`,
          };
        })}
        value={selectedChip !== undefined ? String(selectedChip) : null}
        onChange={(value) => onPercent(Number(value))}
        testID="listing-discount-options"
      />

      <AppText variant="labelSm" color="textMuted">
        {t('createListing.discountHint')}
      </AppText>

      {recommended !== null && recommendedPrice !== null && recommendedPrice > 0 ? (
        <View style={styles.recommendation}>
          <View style={styles.recommendationText}>
            <View style={styles.recommendationTitle}>
              <Icon name="sparkles" size="sm" color="primaryText" />
              <AppText variant="labelMd" color="primaryText">
                {t('createListing.recommendation', { percent: recommended })}
              </AppText>
            </View>
            <AppText variant="labelSm" color="textMuted">
              {formatRupiah(recommendedPrice)}
            </AppText>
          </View>
          <Button
            label={t('createListing.useRecommendation')}
            variant="link"
            size="compact"
            onPress={onUseRecommendation}
            testID="listing-use-recommendation"
          />
        </View>
      ) : null}

      <TextField
        label={t('createListing.priceLabel')}
        placeholder={t('createListing.pricePlaceholder')}
        prefix="Rp"
        value={groupDigitsInput(priceText)}
        onChangeText={onChangePriceText}
        keyboardType="number-pad"
        inputMode="numeric"
        maxLength={PRICE_INPUT_MAX_LENGTH}
        helper={t('createListing.normalPrice', { price: formatRupiah(normalPrice) })}
        error={error}
        testID="listing-price"
      />

      {price !== null && price < normalPrice ? (
        <SavingsCallout normalPrice={normalPrice} discountPrice={price} testID="listing-savings" />
      ) : (
        <AppText variant="labelSm" color="textMuted">
          {t('createListing.step3Hint')}
        </AppText>
      )}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  wrap: { gap: t.spacing.md },
  pricePanel: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: t.spacing.md,
    padding: t.spacing.md,
    borderRadius: t.radius.lg,
    backgroundColor: t.colors.surfaceAlt,
  },
  priceMain: { flex: 1, minWidth: 0, gap: t.spacing.xs / 2 },
  discountBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: t.spacing.sm,
    paddingHorizontal: t.spacing.md,
    borderRadius: t.radius.button,
    backgroundColor: t.colors.primarySoft,
  },
  tabular: { fontVariant: ['tabular-nums'] },
  recommendation: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: t.spacing.sm,
    padding: t.spacing.md,
    borderRadius: t.radius.lg,
    backgroundColor: t.colors.primarySoft,
  },
  recommendationText: { flex: 1, minWidth: 0, gap: t.spacing.xs / 2 },
  recommendationTitle: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs },
}));
