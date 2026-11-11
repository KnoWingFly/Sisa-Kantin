import { useId, useState, type ReactNode, type Ref } from 'react';
import {
  Platform,
  TextInput,
  View,
  type TextInputInstance,
  type TextInputProps,
} from 'react-native';
import { useTranslation } from 'react-i18next';

import { makeStyles, useTheme } from '@/theme';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';
import { PressableScale } from './PressableScale';

type TextFieldProps = Omit<TextInputProps, 'style'> & {
  label: string;
  ref?: Ref<TextInputInstance>;
  /** Already-translated error message. */
  error?: string;
  /** Already-translated helper text, shown when there is no error. */
  helper?: string;
  /** Larger, centred text (pickup code entry). */
  size?: 'normal' | 'large';
  /** Small text at the right end of the label row ("Wajib", "0/200"). */
  labelAccessory?: string;
  /** Control at the right end of the label row ("Lupa kata sandi?"). */
  labelAction?: ReactNode;
  /** Fixed text before the value, e.g. "Rp". */
  prefix?: string;
  /** Icon inside the field, before the value (Masuk: id card, lock). */
  leftIcon?: IconName;
  /** Fields with `secureTextEntry` get a show/hide button automatically. */
  testID?: string;
};

/** Label above, 50px input (1.5px border), helper or error below. The error is linked with aria-describedby. */
export function TextField({
  label,
  error,
  helper,
  size = 'normal',
  prefix,
  leftIcon,
  labelAccessory,
  labelAction,
  testID,
  ref,
  onFocus,
  onBlur,
  secureTextEntry,
  ...inputProps
}: TextFieldProps) {
  const { t } = useTranslation();
  const styles = useStyles();
  const theme = useTheme();
  const describedId = useId();
  const [focused, setFocused] = useState(false);
  const [shown, setShown] = useState(false);
  const note = error ?? helper;
  const hasToggle = secureTextEntry === true;
  return (
    <View style={styles.container}>
      <View style={styles.labelRow}>
        <AppText variant="labelMd">{label}</AppText>
        {labelAccessory ? (
          <AppText variant="labelSm" color="textMuted">
            {labelAccessory}
          </AppText>
        ) : null}
        {labelAction}
      </View>
      <View>
        <TextInput
          ref={ref}
          accessibilityLabel={label}
          aria-invalid={error ? true : undefined}
          aria-describedby={note ? describedId : undefined}
          placeholderTextColor={theme.colors.placeholder}
          selectionColor={theme.colors.primaryBright}
          secureTextEntry={hasToggle && !shown}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          style={[
            styles.input,
            inputProps.multiline ? styles.multiline : null,
            size === 'large' ? styles.large : null,
            prefix || leftIcon ? styles.withPrefix : null,
            hasToggle ? styles.withToggle : null,
            focused ? styles.focused : null,
            error ? styles.inputError : null,
          ]}
          testID={testID}
          {...inputProps}
        />
        {leftIcon ? (
          <View style={styles.prefix} pointerEvents="none">
            <Icon name={leftIcon} color="textMuted" />
          </View>
        ) : null}
        {prefix ? (
          <View style={styles.prefix} pointerEvents="none">
            <AppText variant="bodyMedium" color="textMuted">
              {prefix}
            </AppText>
          </View>
        ) : null}
        {hasToggle ? (
          <View style={styles.toggle}>
            <PressableScale
              accessibilityRole="button"
              accessibilityLabel={shown ? t('common.hidePassword') : t('common.showPassword')}
              onPress={() => setShown((v) => !v)}
              style={styles.toggleButton}
              testID={testID ? `${testID}-toggle` : undefined}
            >
              <Icon name={shown ? 'eye-off' : 'eye'} color="textMuted" />
            </PressableScale>
          </View>
        ) : null}
      </View>
      {error ? (
        <AppText
          variant="labelSm"
          color="danger"
          nativeID={describedId}
          accessibilityLiveRegion="polite"
          role="alert"
        >
          {error}
        </AppText>
      ) : helper ? (
        <AppText variant="labelSm" color="textMuted" nativeID={describedId}>
          {helper}
        </AppText>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: t.spacing.sm,
  },
  container: { gap: t.spacing.xs },
  input: {
    ...t.type.body,
    height: t.layout.inputHeight,
    paddingHorizontal: t.spacing.md,
    borderWidth: t.layout.fieldBorder,
    borderColor: t.colors.borderInput,
    borderRadius: t.radius.input,
    // Dark inputs sit on surfaceAlt so they read against a surface card.
    backgroundColor: t.scheme === 'dark' ? t.colors.surfaceAlt : t.colors.surface,
    color: t.colors.text,
    ...(Platform.OS === 'web' ? { outlineOffset: t.layout.focusRingOffset } : null),
  },
  multiline: {
    height: t.type.body.lineHeight * 3 + t.spacing.md * 2,
    paddingVertical: t.spacing.md,
    textAlignVertical: 'top',
  },
  large: { ...t.type.code, height: t.layout.inputHeight + t.spacing.xxl, textAlign: 'center' },
  withPrefix: { paddingLeft: t.spacing.xxxl },
  withToggle: { paddingRight: t.layout.minTouchTarget },
  focused: { borderColor: t.colors.primaryBright },
  inputError: { borderColor: t.colors.danger },
  prefix: {
    position: 'absolute',
    left: t.spacing.md,
    top: 0,
    bottom: 0,
    justifyContent: 'center',
  },
  toggle: { position: 'absolute', right: 0, top: 0, bottom: 0, justifyContent: 'center' },
  toggleButton: {
    width: t.layout.minTouchTarget,
    height: t.layout.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
