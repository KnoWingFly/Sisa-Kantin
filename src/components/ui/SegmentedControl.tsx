import { View } from 'react-native';

import { makeStyles } from '@/theme';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';
import { PressableScale } from './PressableScale';

export type SegmentOption<T extends string> = {
  value: T;
  label: string;
  /** Shorter visible text (e.g. "ID"); `label` stays the accessible name. */
  shortLabel?: string;
  icon?: IconName;
  testID?: string;
};

type SegmentedControlProps<T extends string> = {
  /** Group name for screen readers. */
  label: string;
  options: readonly SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
  /** Show only the icons; labels remain the accessible names. */
  iconOnly?: boolean;
};

/** Single-choice control. Each option is a radio button for screen readers. */
export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
  disabled = false,
  iconOnly = false,
}: SegmentedControlProps<T>) {
  const styles = useStyles();
  return (
    <View style={styles.track} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <PressableScale
            key={option.value}
            containerStyle={styles.flex}
            accessibilityRole="radio"
            accessibilityLabel={option.label}
            accessibilityState={{ checked: selected, disabled }}
            disabled={disabled}
            onPress={() => {
              if (!selected) onChange(option.value);
            }}
            style={[styles.option, selected ? styles.selected : null]}
            testID={option.testID}
          >
            {option.icon ? (
              <Icon name={option.icon} size="md" color={selected ? 'primary' : 'textMuted'} />
            ) : null}
            {iconOnly ? null : (
              <AppText
                variant="label"
                color={selected ? 'primary' : 'textMuted'}
                numberOfLines={1}
                style={selected ? styles.selectedText : null}
              >
                {option.shortLabel ?? option.label}
              </AppText>
            )}
          </PressableScale>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  track: {
    flexDirection: 'row',
    gap: t.spacing.xs,
    padding: t.spacing.xs,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.surfaceAlt,
  },
  flex: { flex: 1, minWidth: 0 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: t.spacing.xs,
    minHeight: t.layout.minTouchTarget,
    paddingHorizontal: t.spacing.sm,
    borderRadius: t.radius.sm,
  },
  // Selected: a lifted tinted fill plus bold text, visible in both themes (not color alone).
  selected: {
    backgroundColor: t.scheme === 'dark' ? t.colors.primarySoft : t.colors.surface,
    borderWidth: t.layout.hairline,
    borderColor: t.scheme === 'dark' ? t.colors.primary : t.colors.border,
  },
  selectedText: { fontWeight: t.type.bodyStrong.fontWeight },
}));
