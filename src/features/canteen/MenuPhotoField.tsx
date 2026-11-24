import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, Button, PhotoThumb } from '@/components';
import { ImageDropzone } from '@/features/photos/ImageDropzone';
import type { PreparedPhoto } from '@/features/photos/imageProcessing';
import { PhotoPreview } from '@/features/photos/PhotoPreview';
import { makeStyles } from '@/theme';

type MenuPhotoFieldProps = {
  /** The item's saved photo (edit form), unless the canteen removed or is replacing it. */
  savedPath: string | null;
  /** A newly chosen, not yet uploaded photo. */
  photo: PreparedPhoto | null;
  onPhotoChange: (photo: PreparedPhoto | null) => void;
  /** Replace = choose a new photo (the saved one stays until then); Remove = no photo. */
  replacing: boolean;
  onReplaceSaved: () => void;
  onCancelReplace: () => void;
  onRemoveSaved: () => void;
  itemName: string;
  category: string;
  disabled?: boolean;
};

/**
 * First field of the menu form (DESIGN.md: photo first). Shows the saved photo with Replace and
 * Remove, the new photo's preview, or the drop zone. Removing never deletes the stored object:
 * listings may still show it.
 */
export function MenuPhotoField({
  savedPath,
  photo,
  onPhotoChange,
  replacing,
  onReplaceSaved,
  onCancelReplace,
  onRemoveSaved,
  itemName,
  category,
  disabled = false,
}: MenuPhotoFieldProps) {
  const { t } = useTranslation();
  const styles = useStyles();

  let body: React.ReactNode;
  if (photo) {
    body = <PhotoPreview photo={photo} onRemove={() => onPhotoChange(null)} disabled={disabled} />;
  } else if (savedPath && replacing) {
    body = (
      <View style={styles.saved}>
        <ImageDropzone value={null} onChange={onPhotoChange} disabled={disabled} />
        <Button
          label={t('menu.photoKeep')}
          variant="ghost"
          onPress={onCancelReplace}
          disabled={disabled}
          testID="menu-photo-keep"
        />
      </View>
    );
  } else if (savedPath) {
    body = (
      <View style={styles.saved} testID="menu-photo-saved">
        <PhotoThumb path={savedPath} label={itemName || t('menu.photo')} category={category} />
        <View style={styles.row}>
          <Button
            label={t('menu.photoReplace')}
            icon="image-plus"
            variant="secondary"
            onPress={onReplaceSaved}
            disabled={disabled}
            testID="menu-photo-replace"
          />
          <Button
            label={t('photo.remove')}
            icon="trash-2"
            variant="ghost"
            onPress={onRemoveSaved}
            disabled={disabled}
            testID="menu-photo-remove"
          />
        </View>
      </View>
    );
  } else {
    body = <ImageDropzone value={null} onChange={onPhotoChange} disabled={disabled} />;
  }

  return (
    <View style={styles.wrap}>
      <AppText variant="labelMd">{t('menu.photo')}</AppText>
      {body}
      <AppText variant="labelSm" color="textMuted">
        {t('menu.photoHelper')}
      </AppText>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  wrap: { gap: t.spacing.xs },
  saved: { gap: t.spacing.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm },
}));
