import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { Button, Icon, PressableScale } from '@/components';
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

/** Native: choose from the photo library or take a photo with the camera, then resize and re-encode. */
export function ImageDropzone({ value, onChange, disabled = false }: ImageDropzoneProps) {
  const styles = useStyles();
  const { t } = useTranslation();
  const [error, setError] = useState<PhotoErrorKey | null>(null);
  const [busy, setBusy] = useState(false);

  async function pick(source: 'library' | 'camera') {
    setError(null);
    let result: ImagePicker.ImagePickerResult;
    if (source === 'camera') {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        setError('photo.errors.cameraDenied');
        return;
      }
      try {
        result = await ImagePicker.launchCameraAsync({
          mediaTypes: ['images'],
          quality: 1,
          exif: false,
        });
      } catch {
        // No camera on this device (emulator, some tablets).
        setError('photo.errors.noCamera');
        return;
      }
    } else {
      result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 1,
        exif: false,
        allowsMultipleSelection: false,
      });
    }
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
    <View style={styles.wrap}>
      <PressableScale
        onPress={() => void pick('library')}
        disabled={disabled || busy}
        accessibilityRole="button"
        accessibilityLabel={t('photo.choose')}
        style={styles.zone}
        testID="photo-choose"
      >
        <Icon name="image-plus" size="xl" color="primary" />
        <Text style={styles.title}>{t('photo.choose')}</Text>
        <Text style={styles.hint}>{t('photo.hintNative')}</Text>
      </PressableScale>
      <Button
        label={t('photo.takePhoto')}
        icon="camera"
        variant="secondary"
        onPress={() => void pick('camera')}
        disabled={disabled || busy}
        block
        testID="photo-camera"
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
  wrap: { gap: t.spacing.sm },
  zone: {
    alignItems: 'center',
    gap: t.spacing.xs,
    padding: t.spacing.xl,
    borderRadius: t.radius.card,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: t.colors.borderInput,
    backgroundColor: t.colors.surface,
  },
  title: { ...t.type.titleMd, color: t.colors.text, textAlign: 'center' },
  hint: { ...t.type.body, color: t.colors.textMuted, textAlign: 'center' },
  error: { ...t.type.body, color: t.colors.danger },
}));
