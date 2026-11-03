import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, View, type TextInputInstance } from 'react-native';

import { AppText, Button, Loading, TextField } from '@/components';
import { takeAuthHash } from '@/config/web';
import { NEW_PASSWORD_MIN } from '@/features/settings/ChangePasswordSheet';
import { supabase } from '@/lib/supabase';
import { makeStyles } from '@/theme';

import { AuthShell } from './AuthShell';
import { authErrorText } from './errors';

type Stage = 'checking' | 'form' | 'invalid' | 'done';

/**
 * Starting the recovery session makes the root layout show its loading screen while the profile
 * loads, which remounts this screen after the link's hash is gone. The flag carries the result over.
 */
let recoverySessionReady = false;

/** The link's tokens, read from the address bar once (reading also clears them), until used. */
let pendingHash: ReturnType<typeof takeAuthHash> | null = null;

function initialStage(): Stage {
  if (recoverySessionReady) return 'form';
  pendingHash ??= takeAuthHash();
  const hash = pendingHash;
  if (Platform.OS !== 'web' || hash.error || !hash.accessToken || !hash.refreshToken) {
    pendingHash = null;
    return 'invalid';
  }
  return 'checking';
}

/**
 * Opened from the reset email (web). The link's recovery tokens start a short session, the new
 * password is saved with updateUser, then the session is ended so the user signs in again.
 */
export function ResetPasswordScreen() {
  const styles = useStyles();
  const { t } = useTranslation();
  const [stage, setStage] = useState<Stage>(initialStage);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const confirmRef = useRef<TextInputInstance>(null);

  useEffect(() => {
    const hash = pendingHash;
    pendingHash = null;
    if (recoverySessionReady || !hash?.accessToken || !hash.refreshToken) return;
    void supabase.auth
      .setSession({ access_token: hash.accessToken, refresh_token: hash.refreshToken })
      .then(({ error: sessionError }) => {
        recoverySessionReady = !sessionError;
        setStage(sessionError ? 'invalid' : 'form');
      });
  }, []);

  async function save() {
    if (saving) return;
    setError(null);
    if (password.length < NEW_PASSWORD_MIN) {
      setError(t('settings.passwordMin'));
      return;
    }
    if (confirm !== password) {
      setError(t('settings.passwordMismatch'));
      return;
    }
    setSaving(true);
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) {
        setError(authErrorText(t, updateError));
        return;
      }
      recoverySessionReady = false;
      await supabase.auth.signOut();
      setStage('done');
    } catch (e) {
      setError(authErrorText(t, e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <AuthShell title={t('auth.reset.title')} subtitle={t('auth.reset.subtitle')}>
      <View style={styles.form}>
        {stage === 'checking' ? (
          <Loading />
        ) : stage === 'invalid' ? (
          <AppText color="danger" role="alert" testID="reset-invalid">
            {t('auth.reset.invalid')}
          </AppText>
        ) : stage === 'done' ? (
          <AppText color="success" role="alert" testID="reset-done">
            {t('auth.reset.done')}
          </AppText>
        ) : (
          <>
            <TextField
              label={t('settings.newPassword')}
              value={password}
              onChangeText={setPassword}
              placeholder={t('settings.newPasswordPlaceholder')}
              secureTextEntry
              autoComplete="new-password"
              returnKeyType="next"
              onSubmitEditing={() => confirmRef.current?.focus()}
              helper={t('settings.passwordHint')}
              testID="reset-password"
            />
            <TextField
              ref={confirmRef}
              label={t('settings.confirmPassword')}
              value={confirm}
              onChangeText={setConfirm}
              placeholder={t('settings.confirmPasswordPlaceholder')}
              secureTextEntry
              autoComplete="new-password"
              returnKeyType="go"
              onSubmitEditing={() => void save()}
              testID="reset-confirm"
            />
            {error ? (
              <AppText color="danger" role="alert">
                {error}
              </AppText>
            ) : null}
            <Button
              label={t('auth.reset.save')}
              onPress={() => void save()}
              loading={saving}
              block
              testID="reset-save"
            />
          </>
        )}
        {stage === 'invalid' || stage === 'done' ? (
          <Button
            label={stage === 'done' ? t('auth.signInButton') : t('auth.reset.requestAgain')}
            onPress={() => router.replace(stage === 'done' ? '/sign-in' : '/forgot-password')}
            block
          />
        ) : null}
      </View>
    </AuthShell>
  );
}

const useStyles = makeStyles((t) => ({
  form: { gap: t.spacing.md },
}));
