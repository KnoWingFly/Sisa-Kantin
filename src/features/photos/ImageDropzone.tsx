import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { Button } from '@/components';
import { makeStyles } from '@/theme';

import {
  guessImageType,
  prepareImage,
  releasePhoto,
  validateImageFile,
  type PhotoErrorKey,
  type PreparedPhoto,
} from './imageProcessing';
import { PhotoPreview } from './PhotoPreview';

export type ImageDropzoneProps = {
  value: PreparedPhoto | null;
  onChange: (photo: PreparedPhoto | null) => void;
  disabled?: boolean;
};

/** Native: choose from the photo library (no camera capture), then resize and re-encode. */
export function ImageDropzone({ value, onChange, disabled = false }: ImageDropzoneProps) {
  const styles = useStyles();
  const { t } = useTranslation();
  const [error, setError] = useState<PhotoErrorKey | null>(null);
  const [busy, setBusy] = useState(false);

  async function pick() {
    setError(null);
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 1,
      exif: false,
      allowsMultipleSelection: false,
    });
    const asset = result.canceled ? null : result.assets[0];
    if (!asset) return;
    const type = asset.mimeType ?? guessImageType(asset.fileName ?? asset.uri);
    const invalid = validateImageFile({ type, size: asset.fileSize }, { allowHeic: true });
    if (invalid) {
      setError(invalid);
      return;
    }
    setBusy(true);
    try {
      onChange(await prepareImage(asset.uri, asset.width, asset.height));
    } catch (e) {
      setError(
        e instanceof Error && e.message === 'photo.errors.tooLarge'
          ? 'photo.errors.tooLarge'
          : 'photo.errors.processing',
      );
    } finally {
      setBusy(false);
    }
  }

  if (value) {
    return (
      <PhotoPreview
        photo={value}
        onRemove={() => {
          releasePhoto(value);
          onChange(null);
        }}
        disabled={disabled}
      />
    );
  }

  return (
    <View style={styles.zone}>
      <Text style={styles.hint}>{t('photo.hintNative')}</Text>
      <Button
        label={t('photo.choose')}
        variant="secondary"
        onPress={() => void pick()}
        loading={busy}
        disabled={disabled}
        testID="photo-choose"
      />
      {error ? (
        <Text style={styles.error} role="alert" testID="photo-error">
          {t(error)}
        </Text>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  zone: {
    gap: t.spacing.sm,
    padding: t.spacing.lg,
    borderRadius: t.radius.lg,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: t.colors.border,
    backgroundColor: t.colors.surface,
  },
  hint: { ...t.type.body, color: t.colors.textMuted, textAlign: 'center' },
  error: { ...t.type.body, color: t.colors.danger },
}));
