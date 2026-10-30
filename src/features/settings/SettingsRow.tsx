import { View } from 'react-native';

import { AppText, Icon, PressableScale, type IconName } from '@/components';
import { makeStyles } from '@/theme';

type SettingsRowProps = {
  icon: IconName;
  label: string;
  /** Current value shown on the right (e.g. "Bahasa Indonesia"). */
  value?: string;
  onPress: () => void;
  /** Danger rows (Keluar) are red. */
  danger?: boolean;
  /** Hairline under the row (all but the last of a group). */
  divider?: boolean;
  testID?: string;
};

/** One grouped row of Akun: icon, label, optional value and a chevron. */
export function SettingsRow({
  icon,
  label,
  value,
  onPress,
  danger = false,
  divider = false,
  testID,
}: SettingsRowProps) {
  const styles = useStyles();
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={value ? `${label}: ${value}` : label}
      onPress={onPress}
      style={[styles.row, divider ? styles.divider : null]}
      testID={testID}
    >
      <View style={[styles.icon, danger ? styles.iconDanger : null]}>
        <Icon name={icon} size="md" color={danger ? 'dangerText' : 'primaryText'} />
      </View>
      <AppText variant="bodyMedium" color={danger ? 'dangerText' : 'text'} style={styles.label}>
        {label}
      </AppText>
      {value ? (
        <AppText variant="labelMd" color="textMuted" numberOfLines={1}>
          {value}
        </AppText>
      ) : null}
      <Icon name="chevron-right" size="md" color={danger ? 'dangerText' : 'textMuted'} />
    </PressableScale>
  );
}

const useStyles = makeStyles((t) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    minHeight: t.layout.minTouchTarget + t.spacing.md,
    paddingHorizontal: t.layout.cardPadding,
    paddingVertical: t.spacing.sm,
  },
  label: { flex: 1 },
  divider: {
    borderBottomWidth: t.layout.hairline,
    borderBottomColor: t.colors.border,
    marginHorizontal: t.layout.cardPadding,
    paddingHorizontal: 0,
  },
  icon: {
    width: t.layout.avatar.md - t.spacing.sm,
    height: t.layout.avatar.md - t.spacing.sm,
    borderRadius: t.radius.thumb,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.primarySoft,
  },
  iconDanger: { backgroundColor: t.colors.dangerSoft },
}));
