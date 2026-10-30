import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View, type TextInputInstance } from 'react-native';

import { AppText, BottomSheet, Button, TextField } from '@/components';
import { authErrorText } from '@/features/auth/errors';
import { supabase } from '@/lib/supabase';
import { makeStyles } from '@/theme';

/** Shortest password the app accepts for a change (DESIGN.md section 11). */
export const NEW_PASSWORD_MIN = 10;

type Props = { visible: boolean; onClose: () => void; onChanged: () => void };

/** "Ubah kata sandi": new password and confirmation, saved with supabase.auth.updateUser. */
export function ChangePasswordSheet({ visible, onClose, onChanged }: Props) {
  const { t } = useTranslation();
  const styles = useStyles();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [fieldError, setFieldError] = useState<{ password?: string; confirm?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const confirmRef = useRef<TextInputInstance>(null);

  function close() {
    // Passwords never outlive the sheet.
    setPassword('');
    setConfirm('');
    setFieldError({});
    setFormError(null);
    onClose();
  }

  async function submit() {
    if (saving) return;
    setFormError(null);
    const errors: { password?: string; confirm?: string } = {};
    if (password.length < NEW_PASSWORD_MIN) errors.password = t('settings.passwordMin');
    if (confirm !== password) errors.confirm = t('settings.passwordMismatch');
    setFieldError(errors);
    if (errors.password || errors.confirm) return;
    setSaving(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) {
        setFormError(authErrorText(t, error));
        return;
      }
      close();
      onChanged();
    } catch (error) {
      setFormError(authErrorText(t, error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <BottomSheet
      visible={visible}
      title={t('settings.changePassword')}
      onClose={() => {
        if (!saving) close();
      }}
      footer={
        <View style={styles.footer}>
          <Button
            label={t('settings.save')}
            onPress={() => void submit()}
            loading={saving}
            block
            testID="password-save"
          />
        </View>
      }
    >
      <TextField
        label={t('settings.newPassword')}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="new-password"
        returnKeyType="next"
        onSubmitEditing={() => confirmRef.current?.focus()}
        helper={t('settings.passwordHint')}
        error={fieldError.password}
        testID="password-new"
      />
      <TextField
        ref={confirmRef}
        label={t('settings.confirmPassword')}
        value={confirm}
        onChangeText={setConfirm}
        secureTextEntry
        autoComplete="new-password"
        returnKeyType="go"
        onSubmitEditing={() => void submit()}
        error={fieldError.confirm}
        testID="password-confirm"
      />
      {formError ? (
        <AppText color="danger" role="alert" accessibilityLiveRegion="polite">
          {formError}
        </AppText>
      ) : null}
    </BottomSheet>
  );
}

const useStyles = makeStyles(() => ({
  footer: { alignSelf: 'stretch' },
}));
