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

/**
 * "Ubah kata sandi": the current password first (checked by signing in again with it), then the new
 * password and its confirmation, saved with supabase.auth.updateUser.
 */
export function ChangePasswordSheet({ visible, onClose, onChanged }: Props) {
  const { t } = useTranslation();
  const styles = useStyles();
  const [current, setCurrent] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [fieldError, setFieldError] = useState<{
    current?: string;
    password?: string;
    confirm?: string;
  }>({});
  const newRef = useRef<TextInputInstance>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const confirmRef = useRef<TextInputInstance>(null);

  function close() {
    // Passwords never outlive the sheet.
    setCurrent('');
    setPassword('');
    setConfirm('');
    setFieldError({});
    setFormError(null);
    onClose();
  }

  async function submit() {
    if (saving) return;
    setFormError(null);
    const errors: { current?: string; password?: string; confirm?: string } = {};
    if (current === '') errors.current = t('settings.currentPasswordRequired');
    if (password.length < NEW_PASSWORD_MIN) errors.password = t('settings.passwordMin');
    else if (password === current) errors.password = t('settings.passwordSameAsCurrent');
    if (confirm !== password) errors.confirm = t('settings.passwordMismatch');
    setFieldError(errors);
    if (errors.current || errors.password || errors.confirm) return;
    setSaving(true);
    try {
      // Re-authenticate: a stolen, still-open session alone must not be able to change the password.
      const { data: userData } = await supabase.auth.getUser();
      const email = userData.user?.email;
      if (!email) {
        setFormError(t('errors.UNAUTHENTICATED'));
        return;
      }
      const check = await supabase.auth.signInWithPassword({ email, password: current });
      if (check.error) {
        if (check.error.code === 'invalid_credentials') {
          setFieldError({ current: t('settings.currentPasswordWrong') });
        } else {
          setFormError(authErrorText(t, check.error));
        }
        return;
      }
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
        label={t('settings.currentPassword')}
        value={current}
        onChangeText={setCurrent}
        secureTextEntry
        autoComplete="current-password"
        returnKeyType="next"
        onSubmitEditing={() => newRef.current?.focus()}
        placeholder={t('settings.currentPasswordPlaceholder')}
        error={fieldError.current}
        testID="password-current"
      />
      <TextField
        ref={newRef}
        label={t('settings.newPassword')}
        placeholder={t('settings.newPasswordPlaceholder')}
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
        placeholder={t('settings.confirmPasswordPlaceholder')}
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
