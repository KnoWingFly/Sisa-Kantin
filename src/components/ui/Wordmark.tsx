import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { makeStyles, type ColorTokens } from '@/theme';

import { AppText } from './AppText';
import { Icon } from './Icon';

/** Brand mark (a leaf in a rounded square) with the "Sisa Kantin" wordmark. No university logo. */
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
        <Icon name="leaf" size={size === 'lg' ? 'xl' : 'md'} color={onHero ? 'navy' : 'onPrimary'} />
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
    backgroundColor: t.colors.primary,
  },
  markLg: { width: t.layout.avatar.lg, height: t.layout.avatar.lg, borderRadius: t.radius.card },
  markHero: { backgroundColor: t.colors.onHero },
}));
