import { ActivityIndicator, View } from 'react-native';

import { makeStyles, useTheme, type ColorTokens } from '@/theme';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';
import { PressableScale } from './PressableScale';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'link';

type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  /** Stretch to the container width. */
  block?: boolean;
  /** Horizontal placement when not `block` (default start). */
  align?: 'start' | 'center';
  /** Defaults to the label. */
  accessibilityLabel?: string;
  accessibilityHint?: string;
  testID?: string;
};

const labelColor: Record<ButtonVariant, keyof ColorTokens> = {
  primary: 'onPrimary',
  secondary: 'primary',
  ghost: 'primary',
  danger: 'onPrimary',
  link: 'primary',
};

export function Button({
  label,
  onPress,
  variant = 'primary',
  icon,
  loading = false,
  disabled = false,
  block = false,
  align = 'start',
  accessibilityLabel,
  accessibilityHint,
  testID,
}: ButtonProps) {
  const styles = useStyles();
  const theme = useTheme();
  const isDisabled = disabled || loading;
  const color = labelColor[variant];
  return (
    <PressableScale
      containerStyle={block ? styles.block : align === 'center' ? styles.center : styles.inline}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.base,
        styles[variant],
        pressed && !isDisabled && pressedStyles(styles)[variant],
        isDisabled && styles.disabled,
      ]}
    >
      {/* The label keeps its place while loading so the button never changes size. */}
      <View style={[styles.content, loading ? styles.hidden : null]}>
        {icon ? <Icon name={icon} size="lg" color={color} /> : null}
        <AppText
          variant="bodyStrong"
          color={color}
          style={variant === 'link' ? styles.linkText : null}
          numberOfLines={2}
        >
          {label}
        </AppText>
      </View>
      {loading ? (
        // The button itself reports busy; the spinner is decoration for screen readers.
        <View style={styles.spinner} aria-hidden importantForAccessibility="no-hide-descendants">
          <ActivityIndicator color={theme.colors[color]} />
        </View>
      ) : null}
    </PressableScale>
  );
}

function pressedStyles(styles: ReturnType<typeof useStyles>) {
  return {
    primary: styles.primaryPressed,
    secondary: styles.softPressed,
    ghost: styles.softPressed,
    danger: styles.dangerPressed,
    link: styles.linkPressed,
  } as const;
}

const useStyles = makeStyles((t) => ({
  inline: { alignSelf: 'flex-start' },
  center: { alignSelf: 'center' },
  block: { alignSelf: 'stretch' },
  base: {
    minHeight: t.layout.buttonHeight,
    paddingHorizontal: t.spacing.lgx,
    borderRadius: t.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  primary: { backgroundColor: t.colors.primary },
  primaryPressed: { backgroundColor: t.colors.primaryStrong },
  secondary: {
    backgroundColor: t.colors.surface,
    borderWidth: t.layout.hairline,
    borderColor: t.colors.primary,
  },
  ghost: { backgroundColor: t.colors.primarySoft },
  softPressed: { backgroundColor: t.colors.surfaceAlt },
  danger: { backgroundColor: t.colors.danger },
  dangerPressed: { opacity: t.opacity.pressedStrong },
  // No side padding, so link text lines up with the fields above it.
  link: {
    backgroundColor: 'transparent',
    minHeight: t.layout.minTouchTarget,
    paddingHorizontal: 0,
  },
  linkPressed: { opacity: t.opacity.pressed },
  linkText: { textDecorationLine: 'underline' },
  disabled: { opacity: t.opacity.disabled },
  hidden: { opacity: 0 },
  spinner: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
