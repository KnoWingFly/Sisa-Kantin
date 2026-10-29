import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { makeStyles } from '@/theme';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';

type StatTileProps = {
  label: string;
  value: string;
  icon?: IconName;
  caption?: string;
  testID?: string;
};

/** A number as the hero: icon, big value, label. */
export function StatTile({ label, value, icon, caption, testID }: StatTileProps) {
  const { t } = useTranslation();
  const styles = useStyles();
  return (
    <View
      style={styles.tile}
      accessible
      accessibilityLabel={t('common.labelValue', { label, value })}
      testID={testID}
    >
      {icon ? (
        <View style={styles.icon}>
          <Icon name={icon} size="lg" color="primary" />
        </View>
      ) : null}
      <AppText
        variant="title1"
        style={styles.value}
        testID={testID ? `${testID}-value` : undefined}
      >
        {value}
      </AppText>
      <AppText variant="caption" color="textMuted">
        {label}
      </AppText>
      {caption ? (
        <AppText variant="caption" color="textMuted">
          {caption}
        </AppText>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  tile: {
    flexGrow: 1,
    flexBasis: t.layout.statTileMin,
    gap: t.spacing.xs,
    padding: t.spacing.lg,
    borderRadius: t.radius.lg,
    backgroundColor: t.colors.surface,
    ...t.elevation,
  },
  icon: {
    width: t.spacing.xxxl,
    height: t.spacing.xxxl,
    borderRadius: t.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.primarySoft,
    marginBottom: t.spacing.xs,
  },
  value: { fontVariant: ['tabular-nums'] },
}));
