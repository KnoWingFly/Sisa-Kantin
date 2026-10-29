import { makeStyles } from '@/theme';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';
import { PressableScale } from './PressableScale';

type ChipProps = {
  label: string;
  selected?: boolean;
  onPress: () => void;
  icon?: IconName;
  disabled?: boolean;
  /** 'radio' inside a single-choice group, 'checkbox' for toggles; default 'button'. */
  role?: 'button' | 'radio' | 'checkbox';
  accessibilityLabel?: string;
  testID?: string;
};

/** Filter chip (pill). Selected state is shown by fill, weight and a check icon, never color alone. */
export function Chip({
  label,
  selected = false,
  onPress,
  icon,
  disabled = false,
  role = 'button',
  accessibilityLabel,
  testID,
}: ChipProps) {
  const styles = useStyles();
  const state = role === 'button' ? { selected, disabled } : { checked: selected, disabled };
  return (
    <PressableScale
      accessibilityRole={role}
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={state}
      disabled={disabled}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.chip,
        selected ? styles.selected : null,
        pressed && !selected ? styles.pressed : null,
        disabled ? styles.disabled : null,
      ]}
    >
      {selected ? <Icon name="check" size="sm" color="onPrimary" /> : null}
      {icon && !selected ? <Icon name={icon} size="sm" color="textMuted" /> : null}
      <AppText variant="label" color={selected ? 'onPrimary' : 'text'} numberOfLines={1}>
        {label}
      </AppText>
    </PressableScale>
  );
}

const useStyles = makeStyles((t) => ({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.xs,
    minHeight: t.layout.minTouchTarget,
    paddingHorizontal: t.spacing.lg,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.surfaceAlt,
    borderWidth: t.layout.hairline,
    borderColor: t.colors.surfaceAlt,
  },
  selected: { backgroundColor: t.colors.primary, borderColor: t.colors.primary },
  pressed: { borderColor: t.colors.borderStrong },
  disabled: { opacity: t.opacity.disabled },
}));
