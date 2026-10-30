import { useRef, useState, type ChangeEvent, type DragEvent, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Text, View } from 'react-native';

import { Icon } from '@/components';
import { makeStyles, useTheme, type Theme } from '@/theme';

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
  const styles = useStyles();
  const theme = useTheme();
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
          ...zoneStyleFor(theme),
          borderColor: dragging ? theme.colors.primaryBright : theme.colors.borderInput,
          backgroundColor: dragging ? theme.colors.primarySoft : theme.colors.surface,
          cursor: disabled ? 'not-allowed' : 'pointer',
        }}
      >
        {busy ? (
          <ActivityIndicator
            color={theme.colors.primary}
            accessibilityLabel={t('photo.processing')}
          />
        ) : (
          <>
            <Icon name="image-plus" size="xl" color="primary" />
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

function zoneStyleFor(theme: Theme) {
  return {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.xs,
    minHeight: 140,
    padding: theme.spacing.lg,
    borderRadius: theme.radius.card,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    outlineOffset: 2,
  } as const;
}

const useStyles = makeStyles((t) => ({
  wrap: { gap: t.spacing.sm },
  title: { ...t.type.titleMd, color: t.colors.text, textAlign: 'center' },
  hint: { ...t.type.caption, color: t.colors.textMuted, textAlign: 'center' },
  error: { ...t.type.body, color: t.colors.danger },
}));
