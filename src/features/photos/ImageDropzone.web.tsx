import { useRef, useState, type ChangeEvent, type DragEvent, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { colors, radius, spacing, typography } from '@/theme';

import type { ImageDropzoneProps } from './ImageDropzone';
import {
  ALLOWED_IMAGE_TYPES,
  prepareImage,
  releasePhoto,
  validateImageFile,
  type PhotoErrorKey,
} from './imageProcessing';
import { PhotoPreview } from './PhotoPreview';

/** Reads natural dimensions of a local object URL. */
function imageSize(url: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => reject(new Error('decode'));
    img.src = url;
  });
}

/** Web: drag-and-drop zone plus click/keyboard to open a file chooser. No camera capture. */
export function ImageDropzone({ value, onChange, disabled = false }: ImageDropzoneProps) {
  const { t } = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<PhotoErrorKey | null>(null);

  async function handleFile(file: File | undefined) {
    setError(null);
    if (!file) return;
    const invalid = validateImageFile({ type: file.type, size: file.size });
    if (invalid) {
      setError(invalid);
      return;
    }
    setBusy(true);
    const url = URL.createObjectURL(file);
    try {
      const { width, height } = await imageSize(url);
      onChange(await prepareImage(url, width, height));
    } catch (e) {
      setError(
        e instanceof Error && e.message === 'photo.errors.tooLarge'
          ? 'photo.errors.tooLarge'
          : 'photo.errors.processing',
      );
    } finally {
      URL.revokeObjectURL(url);
      setBusy(false);
    }
  }

  function openChooser() {
    if (!disabled && !busy) inputRef.current?.click();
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
      <div
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-label={t('photo.dropzoneA11y')}
        aria-disabled={disabled || busy}
        aria-busy={busy}
        data-testid="photo-dropzone"
        onClick={openChooser}
        onKeyDown={(e: KeyboardEvent<HTMLDivElement>) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            openChooser();
          }
        }}
        onDragOver={(e: DragEvent<HTMLDivElement>) => {
          e.preventDefault();
          if (!disabled) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e: DragEvent<HTMLDivElement>) => {
          e.preventDefault();
          setDragging(false);
          if (!disabled && !busy) void handleFile(e.dataTransfer.files[0]);
        }}
        style={{
          ...zoneStyle,
          borderColor: dragging ? colors.primary : colors.border,
          backgroundColor: dragging ? colors.successSoft : colors.surface,
          cursor: disabled ? 'not-allowed' : 'pointer',
        }}
      >
        {busy ? (
          <ActivityIndicator color={colors.primary} accessibilityLabel={t('photo.processing')} />
        ) : (
          <>
            <Text style={styles.title}>{t('photo.dropTitle')}</Text>
            <Text style={styles.hint}>{t('photo.dropHint')}</Text>
          </>
        )}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept={ALLOWED_IMAGE_TYPES.join(',')}
        hidden
        data-testid="photo-input"
        onChange={(e: ChangeEvent<HTMLInputElement>) => {
          void handleFile(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      {error ? (
        <Text style={styles.error} role="alert" testID="photo-error">
          {t(error)}
        </Text>
      ) : null}
    </View>
  );
}

const zoneStyle = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  gap: spacing.xs,
  minHeight: 140,
  padding: spacing.lg,
  borderRadius: radius.lg,
  borderWidth: 2,
  borderStyle: 'dashed',
  outlineOffset: 2,
} as const;

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  title: { ...typography.label, fontSize: 16, color: colors.text, textAlign: 'center' },
  hint: { ...typography.caption, color: colors.textMuted, textAlign: 'center' },
  error: { ...typography.body, color: colors.danger },
});
