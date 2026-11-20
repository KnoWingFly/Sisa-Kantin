import { Image } from 'expo-image';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { makeStyles, type ColorTokens } from '@/theme';

import { AppText } from './AppText';

const APP_LOGO = require('../../../assets/images/Logo-rounded.png');

/** Brand mark with the logo image and the "Sisa Kantin" wordmark. */
export function Wordmark({
  onHero = false,
  markOnly = false,
  size = 'md',
}: {
  onHero?: boolean;
  markOnly?: boolean;
  size?: 'md' | 'lg';
}) {
  const { t } = useTranslation();
  const styles = useStyles();
  const color: keyof ColorTokens = onHero ? 'onHero' : 'primaryText';
  return (
    <View style={styles.row} accessible accessibilityLabel={t('common.brand')}>
      <View style={[styles.mark, size === 'lg' ? styles.markLg : null, onHero ? styles.markHero : null]}>
        <Image
          source={APP_LOGO}
          style={styles.logoImage}
          contentFit="cover"
          accessibilityLabel={t('common.brand')}
        />
      </View>
      {markOnly ? null : (
        <AppText variant={size === 'lg' ? 'metricLg' : 'titleMd'} color={color}>
          {t('common.brand')}
        </AppText>
      )}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  mark: {
    width: t.spacing.xxl,
    height: t.spacing.xxl,
    borderRadius: t.radius.thumb,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    backgroundColor: t.colors.surface,
  },
  markLg: { width: t.layout.avatar.lg, height: t.layout.avatar.lg, borderRadius: t.radius.card },
  markHero: { backgroundColor: t.colors.surface },
  logoImage: {
    width: '100%',
    height: '100%',
  },
}));
