import { View } from 'react-native';

import { makeStyles } from '@/theme';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';
import { PressableScale } from './PressableScale';
import { SelectionFill } from './SelectionFill';

type ChipProps = {
  label: string;
  selected?: boolean;
  onPress: () => void;
  icon?: IconName;
  /** Small trailing count badge ("Ada sisa 4"). */
  count?: number;
  disabled?: boolean;
  /** 'urgency' colors the label and icon when unselected ("Segera berakhir"). */
  tone?: 'default' | 'urgency';
  /** 'radio' inside a single-choice group, 'checkbox' for toggles; default 'button'. */
  role?: 'button' | 'radio' | 'checkbox';
  accessibilityLabel?: string;
  testID?: string;
};

/**
 * Filter chip (pill, 40 high with a 44px touch target). Selected = primary fill, which fades in and
 * out instead of snapping; the label stays readable in both themes. A selected heart is filled.
 */
export function Chip({
  label,
  selected = false,
  onPress,
  icon,
  count,
  disabled = false,
  tone = 'default',
  role = 'button',
  accessibilityLabel,
  testID,
}: ChipProps) {
  const styles = useStyles();
  const state = role === 'button' ? { selected, disabled } : { checked: selected, disabled };
  return (
    <PressableScale
      containerStyle={styles.wrapper}
      accessibilityRole={role}
      accessibilityLabel={accessibilityLabel ?? (count !== undefined ? `${label} ${count}` : label)}
      accessibilityState={state}
      disabled={disabled}
      hitSlop={2}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.chip,
        pressed && !selected ? styles.pressed : null,
        disabled ? styles.disabled : null,
      ]}
    >
      <SelectionFill active={selected} style={styles.selected} />
      {icon ? (
        <Icon
          name={icon}
          size="sm"
          filled={selected && icon === 'heart'}
          color={selected ? 'onPrimary' : tone === 'urgency' ? 'urgency' : 'textMuted'}
        />
      ) : null}
      <AppText
        variant="labelMd"
        color={selected ? 'onPrimary' : tone === 'urgency' ? 'urgency' : 'text'}
        numberOfLines={1}
      >
        {label}
      </AppText>
      {count !== undefined ? (
        <View style={[styles.count, selected ? styles.countSelected : null]}>
          <AppText
            variant="captionXs"
            color={selected ? 'onPrimary' : 'textMuted'}
            style={styles.countText}
          >
            {count}
          </AppText>
        </View>
      ) : null}
    </PressableScale>
  );
}

const useStyles = makeStyles((t) => ({
  wrapper: { alignSelf: 'flex-start', flexGrow: 0, flexShrink: 0 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.xs,
    minHeight: t.spacing.xxxl,
    paddingHorizontal: t.spacing.lg,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.surfaceAlt,
  },
  selected: { backgroundColor: t.colors.primary, borderRadius: t.radius.pill },
  count: {
    minWidth: t.layout.badgeSize,
    height: t.layout.badgeSize,
    paddingHorizontal: t.spacing.xs,
    borderRadius: t.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.surface,
  },
  countSelected: { backgroundColor: t.colors.heroTile },
  countText: { fontVariant: ['tabular-nums'] },
  pressed: { opacity: t.opacity.pressedStrong },
  disabled: { opacity: t.opacity.disabled },
}));
