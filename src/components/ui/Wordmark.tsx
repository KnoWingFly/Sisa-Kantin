import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { makeStyles, type ColorTokens } from '@/theme';

import { AppText } from './AppText';
import { Icon } from './Icon';

/** Text wordmark "Sisa Kantin" with a leaf mark (no university logo; DESIGN.md section 1). */
export function Wordmark({ onHero = false }: { onHero?: boolean }) {
  const { t } = useTranslation();
  const styles = useStyles();
  const color: keyof ColorTokens = onHero ? 'onHero' : 'primary';
  return (
    <View style={styles.row} accessible accessibilityLabel={t('common.brand')}>
      <View style={[styles.mark, onHero ? styles.markHero : null]}>
        <Icon name="leaf" size="md" color={onHero ? 'heroFrom' : 'onPrimary'} />
      </View>
      <AppText variant="title3" color={color}>
        {t('common.brand')}
      </AppText>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  mark: {
    width: t.spacing.xxl,
    height: t.spacing.xxl,
    borderRadius: t.radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.primary,
  },
  markHero: { backgroundColor: t.colors.onHero },
}));
