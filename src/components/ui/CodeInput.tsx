import { useRef, useState } from 'react';
import { Pressable, TextInput, View, type TextInputInstance } from 'react-native';

import { makeStyles } from '@/theme';

import { AppText } from './AppText';

export const CODE_LENGTH = 8;

/** Uppercases and drops everything but letters and digits (spaces, dashes), capped at 8 characters. */
export function normalizeCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, CODE_LENGTH);
}

type CodeInputProps = {
  label: string;
  /** Normalised value: up to 8 characters A-Z and 0-9. */
  value: string;
  onChange: (value: string) => void;
  /** Called when Enter is pressed. */
  onSubmit?: () => void;
  /** Already-translated error message. */
  error?: string;
  autoFocus?: boolean;
  disabled?: boolean;
  testID?: string;
};

/**
 * Pickup code entry: 8 boxes as 4 + 4. One hidden text input receives typing and pasting, so spaces
 * and dashes are ignored and letters are uppercased; the boxes only show the value.
 */
export function CodeInput({
  label,
  value,
  onChange,
  onSubmit,
  error,
  autoFocus,
  disabled = false,
  testID,
}: CodeInputProps) {
  const styles = useStyles();
  const ref = useRef<TextInputInstance>(null);
  const [focused, setFocused] = useState(false);
  const active = Math.min(value.length, CODE_LENGTH - 1);

  return (
    <View style={styles.container}>
      <AppText variant="labelMd">{label}</AppText>
      <Pressable
        onPress={() => ref.current?.focus()}
        accessibilityRole="none"
        style={styles.boxes}
        disabled={disabled}
      >
        {Array.from({ length: CODE_LENGTH }, (_, index) => (
          <View key={index} style={[styles.group, index === 4 ? styles.gap : null]}>
            <View
              style={[
                styles.box,
                focused && index === active ? styles.boxActive : null,
                error ? styles.boxError : null,
              ]}
            >
              <AppText variant="titleLg" style={styles.char}>
                {value[index] ?? ''}
              </AppText>
            </View>
          </View>
        ))}
        <TextInput
          ref={ref}
          value={value}
          onChangeText={(text) => onChange(normalizeCode(text))}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onSubmitEditing={onSubmit}
          autoFocus={autoFocus}
          editable={!disabled}
          autoCapitalize="characters"
          autoCorrect={false}
          autoComplete="off"
          spellCheck={false}
          maxLength={CODE_LENGTH * 3}
          returnKeyType="done"
          accessibilityLabel={label}
          style={styles.hidden}
          caretHidden
          testID={testID}
        />
      </Pressable>
      {error ? (
        <AppText variant="labelSm" color="danger" role="alert" accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  container: { gap: t.spacing.xs },
  boxes: { flexDirection: 'row', justifyContent: 'center' },
  group: { marginHorizontal: t.spacing.xs / 2 },
  gap: { marginLeft: t.spacing.md },
  box: {
    width: t.layout.codeBox.width,
    height: t.layout.codeBox.height,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: t.radius.thumb,
    borderWidth: t.layout.fieldBorder,
    borderColor: t.colors.borderInput,
    backgroundColor: t.scheme === 'dark' ? t.colors.surfaceAlt : t.colors.surface,
  },
  boxActive: { borderColor: t.colors.primaryBright },
  boxError: { borderColor: t.colors.danger },
  char: { fontVariant: ['tabular-nums'] },
  // Covers the boxes, invisible, so taps, paste and the caret all land on the real input.
  hidden: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    opacity: 0,
    color: 'transparent',
  },
}));
