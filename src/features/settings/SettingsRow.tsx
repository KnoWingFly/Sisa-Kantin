import { Pressable, View } from 'react-native';

import { AppText, Icon, type IconName } from '@/components';
import { makeStyles } from '@/theme';

type SettingsRowProps = {
  icon: IconName;
  label: string;
  /** One quiet line under the label. */
  description?: string;
  /** Current value shown on the right (e.g. "6 menu"). */
  value?: string;
  onPress: () => void;
  /** Danger rows (Keluar) are red. */
  danger?: boolean;
  /** Hairline under the row (all but the last of a group). */
  divider?: boolean;
  testID?: string;
};

/**
 * One tappable row of an Akun card: icon tile, label (with an optional description), value and a
 * chevron. The press feedback is a background highlight, not a scale: a list row should stay put
 * under the finger.
 */
export function SettingsRow({
  icon,
  label,
  description,
  value,
  onPress,
  danger = false,
  divider = false,
  testID,
}: SettingsRowProps) {
  const styles = useStyles();
  const accessibilityLabel = [label, description, value].filter(Boolean).join('. ');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        divider ? styles.divider : null,
        pressed ? styles.pressed : null,
      ]}
      testID={testID}
    >
      <View style={[styles.icon, danger ? styles.iconDanger : null]}>
        <Icon name={icon} size="md" color={danger ? 'dangerText' : 'primaryText'} />
      </View>
      <View style={styles.copy}>
        <AppText variant="bodyMedium" color={danger ? 'dangerText' : 'text'}>
          {label}
        </AppText>
        {description ? (
          <AppText variant="labelSm" color="textMuted" numberOfLines={2}>
            {description}
          </AppText>
        ) : null}
      </View>
      {value ? (
        <AppText variant="labelMd" color="textMuted" numberOfLines={1} style={styles.value}>
          {value}
        </AppText>
      ) : null}
      <Icon name="chevron-right" size="md" color={danger ? 'dangerText' : 'textMuted'} />
    </Pressable>
  );
}

const useStyles = makeStyles((t) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    minHeight: t.layout.minTouchTarget + t.spacing.md,
    paddingHorizontal: t.layout.cardPadding,
    paddingVertical: t.spacing.md,
  },
  pressed: { backgroundColor: t.colors.surfaceAlt },
  copy: { flex: 1, minWidth: 0, gap: t.spacing.xs / 2 },
  value: { flexShrink: 1, maxWidth: '40%' },
  divider: {
    borderBottomWidth: t.layout.hairline,
    borderBottomColor: t.colors.border,
    marginHorizontal: t.layout.cardPadding,
    paddingHorizontal: 0,
  },
  icon: {
    width: t.layout.iconTile,
    height: t.layout.iconTile,
    borderRadius: t.radius.button,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.primarySoft,
  },
  iconDanger: { backgroundColor: t.colors.dangerSoft },
}));
