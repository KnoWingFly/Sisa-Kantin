import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, BottomSheet, Button, PhotoThumb } from '@/components';
import { HeartButton } from '@/features/bookmarks/HeartButton';
import { MenuOfferLine, MenuPrice } from '@/features/bookmarks/MenuRow';
import { makeStyles } from '@/theme';

import type { CanteenMenuItem } from './api';

type Props = {
  item: CanteenMenuItem | null;
  /** Translated category label. */
  categoryLabel: string;
  canteenName: string;
  bookmarked: boolean;
  onToggleBookmark: () => void;
  onClose: () => void;
};

/**
 * A menu without (or with) an open penawaran: photo, name, category, canteen, bookmark and the
 * offer line. Only fields the menu really has; no cooking time, so no "Habiskan sebelum".
 */
export function MenuDetailSheet({
  item,
  categoryLabel,
  canteenName,
  bookmarked,
  onToggleBookmark,
  onClose,
}: Props) {
  const { t } = useTranslation();
  const styles = useStyles();
  const offer = item?.offer ?? null;
  return (
    <BottomSheet
      visible={item !== null}
      title={item?.name ?? ''}
      onClose={onClose}
      footer={
        offer ? (
          <Button
            label={t('menuList.viewOffer')}
            block
            onPress={() => {
              onClose();
              router.push({ pathname: '/student/listing/[id]', params: { id: offer.listingId } });
            }}
          />
        ) : undefined
      }
    >
      {item ? (
        <View style={styles.body}>
          <PhotoThumb
            path={item.photoPath}
            label={item.name}
            category={item.category}
            variant="hero"
          />
          <View style={styles.head}>
            <View style={styles.flex}>
              <AppText variant="titleMd">{item.name}</AppText>
              <AppText variant="labelSm" color="textMuted">
                {`${categoryLabel} · ${canteenName}`}
              </AppText>
            </View>
            <HeartButton name={item.name} bookmarked={bookmarked} onToggle={onToggleBookmark} />
          </View>
          {item.description ? (
            <AppText variant="body" color="textMuted">
              {item.description}
            </AppText>
          ) : null}
          <MenuPrice normalPrice={item.normalPrice} offer={offer} />
          <MenuOfferLine offer={offer} />
          {offer ? null : (
            <AppText variant="body" color="textMuted">
              {t('menuList.noOfferHint')}
            </AppText>
          )}
        </View>
      ) : null}
    </BottomSheet>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1, minWidth: 0, gap: t.spacing.xs },
  body: { gap: t.spacing.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
}));
