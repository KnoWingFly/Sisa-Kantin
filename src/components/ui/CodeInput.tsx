import { Fragment, useRef, useState, type ReactNode } from 'react';
import { Pressable, TextInput, View, type TextInputInstance } from 'react-native';

import { useBreakpoint } from '@/lib/useBreakpoint';
import { makeStyles, useTheme } from '@/theme';

import { AppText } from './AppText';
import { PopOnChange } from './PopOnChange';

export const CODE_LENGTH = 8;

/** Uppercases and drops everything but letters and digits (spaces, dashes), capped at 8 characters. */
export function normalizeCode(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, CODE_LENGTH);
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
  /** Small control at the right of the label row (the "Hapus" reset). */
  labelAction?: ReactNode;
  autoFocus?: boolean;
  disabled?: boolean;
  testID?: string;
};

/**
 * Pickup code entry: 8 boxes as 4 + 4. One hidden text input receives typing and pasting, so spaces
 * and dashes are ignored and letters are uppercased; the boxes only show the value.
 *
 * The boxes are flexible (they shrink on a 360px phone instead of overflowing) and capped at the
 * token width, so they grow from tablet up. A box fills once its character lands and pops in (a
 * 120ms spring; typing is high-frequency, so nothing bigger), the focused box carries the visible
 * focus state (the real input is transparent) and an error turns every border red.
 */
export function CodeInput({
  label,
  value,
  onChange,
  onSubmit,
  error,
  labelAction,
  autoFocus,
  disabled = false,
  testID,
}: CodeInputProps) {
  const styles = useStyles();
  const theme = useTheme();
  const { wide } = useBreakpoint();
  const ref = useRef<TextInputInstance>(null);
  const [focused, setFocused] = useState(false);
  // The box the next character lands in; the last box stays marked while the code is full.
  const active = focused ? Math.min(value.length, CODE_LENGTH - 1) : -1;

  return (
    <View style={styles.container}>
      <View style={styles.labelRow}>
        <AppText variant="labelMd">{label}</AppText>
        {labelAction}
      </View>
      <Pressable onPress={() => ref.current?.focus()} accessibilityRole="none" disabled={disabled}>
        <View style={styles.row} aria-hidden importantForAccessibility="no-hide-descendants">
          {Array.from({ length: CODE_LENGTH }, (_, index) => {
            const char = value[index] ?? '';
            const filled = char !== '';
            return (
              <Fragment key={index}>
                {index === CODE_LENGTH / 2 ? (
                  <View style={styles.groupGap} aria-hidden>
                    <View style={styles.groupRule} />
                  </View>
                ) : null}
                <PopOnChange
                  trigger={char}
                  from={theme.motion.codeCharPopScale}
                  style={[styles.group, wide ? styles.groupWide : null]}
                >
                  <View
                    style={[
                      styles.box,
                      wide ? styles.boxWide : null,
                      filled ? styles.boxFilled : null,
                      index === active ? styles.boxActive : null,
                      error ? styles.boxError : null,
                    ]}
                  >
                    <AppText
                      variant="titleLg"
                      color={filled ? 'text' : 'textMuted'}
                      style={styles.char}
                    >
                      {char}
                    </AppText>
                  </View>
                </PopOnChange>
              </Fragment>
            );
          })}
        </View>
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
  container: { gap: t.spacing.sm },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: t.spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'stretch',
    justifyContent: 'center',
    gap: t.spacing.xs / 2,
  },
  // Flexible boxes: they give up width on a narrow phone and stop growing at the token width.
  group: { flex: 1, minWidth: 0, maxWidth: t.layout.codeBox.width },
  groupWide: { maxWidth: t.layout.codeBoxWide.width },
  // The seam between the two groups of four: a little air and a quiet hairline.
  groupGap: {
    width: t.spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: t.spacing.xs / 2,
  },
  groupRule: {
    width: t.layout.hairline,
    height: t.layout.codeBox.height / 2,
    backgroundColor: t.colors.borderInput,
    opacity: t.opacity.faint,
  },
  box: {
    width: '100%',
    height: t.layout.codeBox.height,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: t.radius.thumb,
    borderWidth: t.layout.fieldBorder,
    borderColor: t.colors.borderInput,
    backgroundColor: t.colors.surfaceAlt,
  },
  boxWide: { height: t.layout.codeBoxWide.height },
  boxFilled: { backgroundColor: t.colors.surface, borderColor: t.colors.primaryBright },
  // The next box takes the keyboard focus: soft fill, solid primary edge.
  boxActive: {
    backgroundColor: t.colors.primarySoft,
    borderColor: t.colors.primary,
  },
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
