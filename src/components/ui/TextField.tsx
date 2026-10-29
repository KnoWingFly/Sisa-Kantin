import { useId, useState, type Ref } from 'react';
import {
  Platform,
  TextInput,
  View,
  type TextInputInstance,
  type TextInputProps,
} from 'react-native';

import { makeStyles, useTheme } from '@/theme';

import { AppText } from './AppText';

type TextFieldProps = Omit<TextInputProps, 'style'> & {
  label: string;
  ref?: Ref<TextInputInstance>;
  /** Already-translated error message. */
  error?: string;
  /** Already-translated helper text, shown when there is no error. */
  helper?: string;
  /** Larger, centred text (pickup code entry). */
  size?: 'normal' | 'large';
};

/** Label above, 48px input, helper or error below. The error is linked with aria-describedby. */
export function TextField({
  label,
  error,
  helper,
  size = 'normal',
  testID,
  ref,
  onFocus,
  onBlur,
  ...inputProps
}: TextFieldProps) {
  const styles = useStyles();
  const theme = useTheme();
  const describedId = useId();
  const [focused, setFocused] = useState(false);
  const note = error ?? helper;
  return (
    <View style={styles.container}>
      <AppText variant="label">{label}</AppText>
      <TextInput
        ref={ref}
        accessibilityLabel={label}
        aria-invalid={error ? true : undefined}
        aria-describedby={note ? describedId : undefined}
        placeholderTextColor={theme.colors.textMuted}
        selectionColor={theme.colors.primary}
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
          size === 'large' ? styles.large : null,
          // Web draws the global :focus-visible ring; native gets the ring from this style.
          focused && Platform.OS !== 'web' ? styles.focused : null,
          error ? styles.inputError : null,
        ]}
        testID={testID}
        {...inputProps}
      />
      {error ? (
        <AppText
          variant="caption"
          color="danger"
          nativeID={describedId}
          accessibilityLiveRegion="polite"
          role="alert"
        >
          {error}
        </AppText>
      ) : helper ? (
        <AppText variant="caption" color="textMuted" nativeID={describedId}>
          {helper}
        </AppText>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  container: { gap: t.spacing.xs },
  input: {
    ...t.type.body,
    minHeight: t.layout.inputHeight,
    paddingHorizontal: t.spacing.md,
    borderWidth: t.layout.hairline,
    borderColor: t.colors.borderStrong,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.surface,
    color: t.colors.text,
  },
  large: {
    ...t.type.code,
    minHeight: t.layout.inputHeight + t.spacing.xxl,
    textAlign: 'center',
  },
  // A 2px ring drawn inside the border box, so it can never be clipped by a parent.
  focused: { borderColor: t.colors.primary, boxShadow: `0px 0px 0px 1px ${t.colors.primary}` },
  inputError: { borderColor: t.colors.danger },
}));
