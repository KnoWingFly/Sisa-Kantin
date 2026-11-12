import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import { Icon, IconButton, useMotionEnabled } from '@/components';
import { makeStyles, useTheme } from '@/theme';

import { SEARCH_MAX_LENGTH } from './api';

type SearchFieldProps = {
  value: string;
  onChangeText: (value: string) => void;
  onClear: () => void;
  /** Desktop: stretch across the whole hero content area instead of the 640px reading cap. */
  fullWidth?: boolean;
  testID?: string;
};

/**
 * Beranda search: search icon, the input (max 60 characters) and a clear button while typed; the
 * clear button fades in and out (opacity only, fixed slot at the end, so nothing shifts).
 */
export function SearchField({
  value,
  onChangeText,
  onClear,
  fullWidth = false,
  testID,
}: SearchFieldProps) {
  const { t } = useTranslation();
  const styles = useStyles();
  const theme = useTheme();
  const [focused, setFocused] = useState(false);
  const motionEnabled = useMotionEnabled();
  return (
    <View
      style={[styles.field, fullWidth ? styles.fullWidth : null, focused ? styles.focused : null]}
      testID={testID}
    >
      <Icon name="search" size="lg" color="textMuted" />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={t('search.placeholder')}
        placeholderTextColor={theme.colors.placeholder}
        accessibilityLabel={t('search.label')}
        maxLength={SEARCH_MAX_LENGTH}
        autoCorrect={false}
        autoCapitalize="none"
        returnKeyType="search"
        inputMode="search"
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={styles.input}
        testID={testID ? `${testID}-input` : undefined}
      />
      {value.length > 0 ? (
        <Animated.View
          entering={motionEnabled ? FadeIn.duration(theme.motion.fast) : undefined}
          exiting={motionEnabled ? FadeOut.duration(theme.motion.fast) : undefined}
        >
          <IconButton icon="x" accessibilityLabel={t('search.clear')} onPress={onClear} />
        </Animated.View>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
    width: '100%',
    maxWidth: t.layout.searchMaxWidth,
    minHeight: t.layout.inputHeight,
    paddingLeft: t.spacing.lg,
    paddingRight: t.spacing.xs,
    borderRadius: t.radius.input,
    borderWidth: t.layout.fieldBorder,
    borderColor: t.colors.borderInput,
    backgroundColor: t.scheme === 'dark' ? t.colors.surfaceAlt : t.colors.surface,
  },
  focused: { borderColor: t.colors.primary },
  fullWidth: { maxWidth: '100%' },
  input: {
    ...t.type.body,
    flex: 1,
    minWidth: 0,
    minHeight: t.layout.minTouchTarget,
    color: t.colors.text,
  },
}));
