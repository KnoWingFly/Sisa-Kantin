import { Image } from 'expo-image';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button } from '@/components';
import { makeStyles } from '@/theme';

import type { PreparedPhoto } from './imageProcessing';

type PhotoPreviewProps = { photo: PreparedPhoto; onRemove: () => void; disabled?: boolean };

export function PhotoPreview({ photo, onRemove, disabled = false }: PhotoPreviewProps) {
  const styles = useStyles();
  const { t } = useTranslation();
  return (
    <View style={styles.wrap} testID="photo-preview">
      <Image
        source={{ uri: photo.uri }}
        style={styles.image}
        contentFit="cover"
        accessibilityLabel={t('photo.previewA11y')}
      />
      <Button
        label={t('photo.remove')}
        variant="secondary"
        onPress={onRemove}
        disabled={disabled}
      />
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  wrap: { gap: t.spacing.sm },
  image: {
    width: '100%',
    aspectRatio: 4 / 3,
    borderRadius: t.radius.lg,
    backgroundColor: t.colors.surfaceAlt,
  },
}));
