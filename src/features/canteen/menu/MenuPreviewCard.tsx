import { Image } from 'expo-image';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, Card, Icon, PhotoThumb, PopOnChange, StatusChip } from '@/components';
import { formatRupiah } from '@/lib/format';
import { makeStyles, useTheme } from '@/theme';

type MenuPreviewCardProps = {
  name: string;
  /** Already-localised category label; '' when none is chosen yet. */
  category: string;
  /** Raw digit string from the price field. */
  price: string;
  description: string;
  shelfLifeHours: number;
  isActive: boolean;
  /** The saved photo while editing, unless it was removed. */
  savedPath: string | null;
  /** A newly picked photo that has not been uploaded yet. */
  localPhotoUri: string | null;
};

/**
 * Live preview of the menu card built from the form state (never mock data). Empty fields say so
 * instead of showing an example, so the canteen knows exactly what is still missing. It mirrors the
 * Aktif switch; the real discount price is set later, in Buat penawaran.
 */
export function MenuPreviewCard({
  name,
  category,
  price,
  description,
  shelfLifeHours,
  isActive,
  savedPath,
  localPhotoUri,
}: MenuPreviewCardProps) {
  const { t } = useTranslation();
  const styles = useStyles();
  const theme = useTheme();
  const hasPrice = price.trim() !== '';
  return (
    <Card padding="none" style={styles.card} testID="menu-preview">
      <View>
        {localPhotoUri ? (
          <Image
            source={{ uri: localPhotoUri }}
            style={styles.photo}
            contentFit="cover"
            transition={theme.motion.base}
            accessibilityLabel={name || t('menu.photo')}
          />
        ) : (
          <PhotoThumb
            path={savedPath}
            label={name || t('menu.photo')}
            category={category}
            variant="card"
            style={styles.photo}
          />
        )}
        <View style={styles.badge}>
          <PopOnChange trigger={isActive} from={theme.motion.badgeScaleFrom}>
            <StatusChip
              label={isActive ? t('menu.active') : t('menu.inactive')}
              tone={isActive ? 'success' : 'neutral'}
              icon={isActive ? 'circle-check' : 'eye-off'}
              testID="menu-preview-status"
            />
          </PopOnChange>
        </View>
      </View>
      <View style={styles.body}>
        <AppText variant="titleMd" color={name ? 'text' : 'textMuted'} numberOfLines={2}>
          {name || t('menu.previewNameEmpty')}
        </AppText>
        <View style={styles.metaRow}>
          <AppText
            variant="labelSm"
            color={category ? 'textMuted' : 'placeholder'}
            numberOfLines={1}
            style={styles.metaText}
          >
            {category || t('menu.previewCategoryEmpty')}
          </AppText>
          {shelfLifeHours > 0 ? (
            <View style={styles.shelfChip}>
              <Icon name="clock" size="xs" color="textMuted" />
              <AppText variant="labelSm" color="textMuted" numberOfLines={1}>
                {t('menu.shelfLifeChip', { count: shelfLifeHours })}
              </AppText>
            </View>
          ) : null}
        </View>
        <AppText
          variant="labelSm"
          color={description ? 'textMuted' : 'placeholder'}
          numberOfLines={2}
        >
          {description || t('menu.previewDescriptionEmpty')}
        </AppText>
        <AppText variant="titleMd" color={hasPrice ? 'text' : 'textMuted'}>
          {hasPrice ? formatRupiah(Number(price)) : t('menu.previewPriceEmpty')}
        </AppText>
      </View>
    </Card>
  );
}

const useStyles = makeStyles((t) => ({
  card: { gap: 0, overflow: 'hidden' },
  photo: { width: '100%', aspectRatio: 16 / 10, borderRadius: 0 },
  badge: { position: 'absolute', top: t.spacing.sm, left: t.spacing.sm },
  body: { padding: t.layout.cardPadding, gap: t.spacing.sm },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: t.spacing.xs,
  },
  metaText: { flexShrink: 1 },
  shelfChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.xs,
    paddingHorizontal: t.spacing.sm,
    paddingVertical: t.spacing.xs / 2,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.surfaceAlt,
  },
}));
