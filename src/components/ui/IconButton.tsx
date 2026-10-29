import { makeStyles, type ColorTokens } from '@/theme';

import { Icon, type IconName } from './Icon';
import { PressableScale } from './PressableScale';

type IconButtonProps = {
  icon: IconName;
  /** Required: icon-only buttons need a screen-reader name. */
  accessibilityLabel: string;
  onPress: () => void;
  tone?: 'neutral' | 'primary' | 'danger';
  disabled?: boolean;
  testID?: string;
};

const iconColor: Record<NonNullable<IconButtonProps['tone']>, keyof ColorTokens> = {
  neutral: 'text',
  primary: 'primary',
  danger: 'danger',
};

export function IconButton({
  icon,
  accessibilityLabel,
  onPress,
  tone = 'neutral',
  disabled = false,
  testID,
}: IconButtonProps) {
  const styles = useStyles();
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [styles.base, pressed && styles.pressed, disabled && styles.disabled]}
    >
      <Icon name={icon} color={iconColor[tone]} />
    </PressableScale>
  );
}

const useStyles = makeStyles((t) => ({
  base: {
    width: t.layout.minTouchTarget,
    height: t.layout.minTouchTarget,
    borderRadius: t.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { backgroundColor: t.colors.surfaceAlt },
  disabled: { opacity: t.opacity.disabled },
}));
