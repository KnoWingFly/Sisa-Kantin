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
  /** Icon after the label (arrow on Masuk and Pesan sekarang); default before it. */
  iconEnd?: boolean;
  loading?: boolean;
  disabled?: boolean;
  /** 'compact' (48 high) for admin desktop; default 52. */
  size?: 'regular' | 'compact';
  /** Stretch to the container width. */
  block?: boolean;
  /** Fully rounded ends (auth submit, floating actions). */
  pill?: boolean;
  /** Horizontal placement when not `block` (default start). */
  align?: 'start' | 'center';
  /** Defaults to the label. */
  accessibilityLabel?: string;
  accessibilityHint?: string;
  testID?: string;
};

const labelColor: Record<ButtonVariant, keyof ColorTokens> = {
  primary: 'onPrimary',
  secondary: 'primaryText',
  ghost: 'primaryText',
  danger: 'onDanger',
  link: 'primaryText',
};

export function Button({
  label,
  onPress,
  variant = 'primary',
  icon,
  iconEnd = false,
  loading = false,
  disabled = false,
  size = 'regular',
  block = false,
  pill = false,
  align = 'start',
  accessibilityLabel,
  accessibilityHint,
  testID,
}: ButtonProps) {
  const styles = useStyles();
  const theme = useTheme();
  const isDisabled = disabled || loading;
  const color = isDisabled && variant !== 'link' ? 'disabledText' : labelColor[variant];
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
        size === 'compact' ? styles.compact : null,
        styles[variant],
        pill ? styles.pill : null,
        isDisabled && variant !== 'link' ? styles.disabledFill : null,
        pressed && !isDisabled ? pressedStyles(styles)[variant] : null,
      ]}
    >
      {/* The label keeps its place while loading so the button never changes size. */}
      <View style={[styles.content, loading ? styles.hidden : null]}>
        {icon && !iconEnd ? <Icon name={icon} size="lg" color={color} /> : null}
        <AppText
          variant="bodyStrong"
          color={color}
          style={[
            styles.label,
            variant === 'link' ? styles.linkText : null,
          ]}
          numberOfLines={2}
        >
          {label}
        </AppText>
        {icon && iconEnd ? <Icon name={icon} size="lg" color={color} /> : null}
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
    borderRadius: t.radius.button,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compact: { minHeight: t.layout.buttonHeightCompact },
  pill: { borderRadius: t.radius.pill },
  content: {
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: t.spacing.sm,
  },
  label: { flexShrink: 1, minWidth: 0, textAlign: 'center' },
  primary: { backgroundColor: t.colors.primary },
  primaryPressed: { backgroundColor: t.colors.primaryPressed },
  secondary: { backgroundColor: t.colors.primarySoft },
  ghost: { backgroundColor: 'transparent' },
  softPressed: { backgroundColor: t.colors.surfaceAlt },
  danger: { backgroundColor: t.colors.dangerSolid },
  dangerPressed: { opacity: t.opacity.pressedStrong },
  // No side padding, so link text lines up with the fields above it.
  link: {
    backgroundColor: 'transparent',
    minHeight: t.layout.minTouchTarget,
    paddingHorizontal: 0,
  },
  linkPressed: { opacity: t.opacity.pressed },
  linkText: { textDecorationLine: 'underline' },
  // Disabled stays readable: muted fill, muted (not faded) text.
  disabledFill: { backgroundColor: t.colors.disabledBg },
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
