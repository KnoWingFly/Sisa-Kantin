import { useId, useState, type ReactNode } from 'react';
import { TextInput, View, type TextInputProps } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppText, Icon, PressableScale, type IconName } from '@/components';
import { makeStyles, useTheme } from '@/theme';

type AdminFieldProps = Omit<TextInputProps, 'style'> & {
  label: string;
  /** Small text at the right of the label (a link-style action or a hint such as "Wajib diisi"). */
  labelRight?: ReactNode;
  /** Icon inside the field, before the value. */
  icon?: IconName;
  /** Text under the label (before the field). */
  hint?: string;
  helper?: string;
  error?: string;
  /** Adds a show/hide button for passwords. */
  secureTextEntry?: boolean;
  testID?: string;
};

/**
 * Field of the admin panels and dialogs: tinted fill at rest, 1.5px primary border on focus, red
 * border and tint on error (design/stitch_sisa_kantin_app, tambah/ubah kantin).
 */
export function AdminField({
  label,
  labelRight,
  icon,
  hint,
  helper,
  error,
  secureTextEntry,
  editable = true,
  testID,
  onFocus,
  onBlur,
  ...input
}: AdminFieldProps) {
  const { t } = useTranslation();
  const styles = useStyles();
  const theme = useTheme();
  const messageId = useId();
  const [focused, setFocused] = useState(false);
  const [shown, setShown] = useState(false);
  const message = error ?? helper;
  return (
    <View style={styles.wrap}>
      <View style={styles.labelRow}>
        <AppText variant="labelMd" role="presentation">
          {label}
        </AppText>
        {labelRight}
      </View>
      {hint ? (
        <AppText variant="labelSm" color="textMuted">
          {hint}
        </AppText>
      ) : null}
      <View
        style={[
          styles.box,
          !editable ? styles.readOnly : null,
          focused ? styles.focused : null,
          error ? styles.error : null,
        ]}
      >
        {icon ? <Icon name={icon} color={error ? 'danger' : 'textMuted'} /> : null}
        <TextInput
          {...input}
          editable={editable}
          secureTextEntry={secureTextEntry && !shown}
          accessibilityLabel={label}
          aria-invalid={error ? true : undefined}
          aria-describedby={message ? messageId : undefined}
          placeholderTextColor={theme.colors.placeholder}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[styles.input, { color: error ? theme.colors.dangerText : theme.colors.text }]}
          testID={testID}
        />
        {secureTextEntry ? (
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel={shown ? t('common.hidePassword') : t('common.showPassword')}
            onPress={() => setShown((v) => !v)}
            style={styles.eye}
          >
            <Icon name={shown ? 'eye-off' : 'eye'} color="textMuted" />
          </PressableScale>
        ) : error ? (
          <Icon name="circle-alert" color="danger" />
        ) : null}
      </View>
      {message ? (
        <View style={styles.messageRow} nativeID={messageId} role={error ? 'alert' : undefined}>
          {error ? <Icon name="circle-alert" size="xs" color="danger" /> : null}
          <AppText
            variant="labelSm"
            color={error ? 'dangerText' : 'textMuted'}
            style={styles.message}
          >
            {message}
          </AppText>
        </View>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  wrap: { gap: t.spacing.xs },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: t.spacing.sm,
  },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    minHeight: t.layout.inputHeight,
    paddingHorizontal: t.spacing.lg,
    borderRadius: t.radius.input,
    backgroundColor: t.colors.surfaceAlt,
    borderWidth: t.layout.fieldBorder,
    borderColor: 'transparent',
  },
  readOnly: { opacity: t.opacity.pressedStrong },
  focused: { backgroundColor: t.colors.surface, borderColor: t.colors.primaryBright },
  error: { backgroundColor: t.colors.dangerSoft, borderColor: t.colors.danger },
  input: { flex: 1, minWidth: 0, ...t.type.body, paddingVertical: t.spacing.md, outlineWidth: 0 },
  eye: {
    minWidth: t.layout.minTouchTarget,
    minHeight: t.layout.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -t.spacing.md,
  },
  messageRow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs },
  message: { flex: 1 },
}));
