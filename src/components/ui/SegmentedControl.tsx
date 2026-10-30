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
  /** 'hero' sits on the gradient header: translucent track, white selected pill. */
  tone?: 'default' | 'hero';
};

/** Single-choice control. Each option is a radio button for screen readers. */
export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
  disabled = false,
  iconOnly = false,
  tone = 'default',
}: SegmentedControlProps<T>) {
  const hero = tone === 'hero';
  const styles = useStyles();
  return (
    <View style={[styles.track, hero ? styles.trackHero : null]} accessibilityRole="radiogroup" accessibilityLabel={label}>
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
            style={[
              styles.option,
              hero ? styles.optionHero : null,
              selected ? (hero ? [styles.selected, styles.selectedHero] : styles.selected) : null,
            ]}
            testID={option.testID}
          >
            {option.icon ? (
              <Icon
                name={option.icon}
                size="md"
                color={selected ? 'primaryText' : hero ? 'onHeroMuted' : 'textMuted'}
              />
            ) : null}
            {iconOnly ? null : (
              <AppText
                variant="label"
                color={selected ? 'primaryText' : hero ? 'onHeroMuted' : 'textMuted'}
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
    borderRadius: t.radius.button,
    backgroundColor: t.colors.surfaceAlt,
  },
  trackHero: { borderRadius: t.radius.pill, backgroundColor: t.colors.scrim },
  flex: { flex: 1, minWidth: 0 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: t.spacing.xs,
    minHeight: t.layout.minTouchTarget,
    paddingHorizontal: t.spacing.sm,
    borderRadius: t.radius.button,
  },
  optionHero: {
    borderRadius: t.radius.pill,
  },
  // Selected: a lifted tinted fill plus bold text, visible in both themes (not color alone).
  selected: {
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.button,
  },
  selectedHero: {
    borderRadius: t.radius.pill,
  },
  selectedText: { fontWeight: t.type.bodyStrong.fontWeight },
}));
