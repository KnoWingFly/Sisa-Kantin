import { useTranslation } from 'react-i18next';

import { BottomSheet, Button, ListingCard } from '@/components';

type OfferPreviewSheetProps = {
  visible: boolean;
  onClose: () => void;
  title: string;
  canteenName: string;
  location?: string | null;
  photoPath: string | null;
  category?: string | null;
  normalPrice: number;
  discountPrice: number;
  deadline?: string;
  consumeBy?: string;
  available: number;
};

/**
 * What the student will actually see, opened from the composer's live summary. The real
 * ListingCard is used, so the preview cannot drift away from the student side.
 */
export function OfferPreviewSheet({
  visible,
  onClose,
  title,
  canteenName,
  location,
  photoPath,
  category,
  normalPrice,
  discountPrice,
  deadline,
  consumeBy,
  available,
}: OfferPreviewSheetProps) {
  const { t } = useTranslation();
  return (
    <BottomSheet
      visible={visible}
      title={t('createListing.previewTitle')}
      onClose={onClose}
      testID="listing-preview-sheet"
      footer={<Button label={t('common.close')} variant="secondary" block onPress={onClose} />}
    >
      <ListingCard
        title={title}
        canteenName={canteenName}
        location={location}
        photoPath={photoPath}
        category={category}
        normalPrice={normalPrice}
        discountPrice={discountPrice}
        deadline={deadline}
        consumeBy={consumeBy}
        available={available}
      />
    </BottomSheet>
  );
}
