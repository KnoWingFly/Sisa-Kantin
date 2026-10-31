import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { z } from 'zod';

import { AppText, Button, TextField } from '@/components';
import { webRouteUrl } from '@/config/web';
import { supabase } from '@/lib/supabase';
import { makeStyles } from '@/theme';

import { AuthShell } from './AuthShell';
import { authErrorText } from './errors';

const emailSchema = z.email();

/**
 * "Lupa kata sandi": sends a reset link by email. The reply is the same whether or not the address
 * has an account (no account probing). Canteen ID logins have no real mailbox: an admin resets them.
 */
export function ForgotPasswordScreen() {
  const styles = useStyles();
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);

  async function submit() {
    if (sending) return;
    setError(null);
    const value = email.trim();
    if (value !== '' && !value.includes('@')) {
      setError(t('auth.forgot.canteenLogin'));
      return;
    }
    if (!emailSchema.safeParse(value).success) {
      setError(t('auth.validation.emailInvalid'));
      return;
    }
    setSending(true);
    try {
      const { error: sendError } = await supabase.auth.resetPasswordForEmail(value, {
        redirectTo: webRouteUrl('/reset-password'),
      });
      if (sendError) setError(authErrorText(t, sendError));
      else setSent(true);
    } catch (e) {
      setError(authErrorText(t, e));
    } finally {
      setSending(false);
    }
  }

  return (
    <AuthShell title={t('auth.forgot.title')} subtitle={t('auth.forgot.subtitle')}>
      <View style={styles.form}>
        {sent ? (
          <AppText color="success" role="alert" testID="forgot-sent">
            {t('auth.forgot.sent')}
          </AppText>
        ) : (
          <>
            <TextField
              label={t('auth.email')}
              leftIcon="mail"
              value={email}
              onChangeText={setEmail}
              placeholder={t('auth.placeholders.email')}
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              returnKeyType="send"
              onSubmitEditing={() => void submit()}
              error={error ?? undefined}
              testID="forgot-email"
            />
            <AppText variant="labelSm" color="textMuted">
              {t('auth.forgot.canteenHint')}
            </AppText>
            <Button
              label={t('auth.forgot.send')}
              icon="send"
              onPress={() => void submit()}
              loading={sending}
              block
              testID="forgot-submit"
            />
          </>
        )}
        <Button
          label={t('auth.forgot.back')}
          variant="link"
          onPress={() => router.replace('/sign-in')}
        />
      </View>
    </AuthShell>
  );
}

const useStyles = makeStyles((t) => ({
  form: { gap: t.spacing.md },
}));
