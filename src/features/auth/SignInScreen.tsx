import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View, type TextInputInstance } from 'react-native';

import { AppText, Button, TextField } from '@/components';
import { supabase } from '@/lib/supabase';
import { makeStyles } from '@/theme';

import { AuthShell } from './AuthShell';
import { authErrorText } from './errors';
import { useSessionExpired } from './SessionProvider';
import { authFieldErrors, signInSchema, type AuthFieldErrors, type SignInInput } from './schemas';

export function SignInScreen() {
  const styles = useStyles();
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<AuthFieldErrors<SignInInput>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const sessionExpired = useSessionExpired();
  const passwordRef = useRef<TextInputInstance>(null);

  async function submit() {
    if (submitting) return;
    setFormError(null);
    const parsed = signInSchema.safeParse({ email, password });
    if (!parsed.success) {
      setFieldErrors(authFieldErrors(parsed.error));
      return;
    }
    setFieldErrors({});
    setSubmitting(true);
    try {
      const { error } = await supabase.auth.signInWithPassword(parsed.data);
      if (error) setFormError(authErrorText(t, error));
      // On success the session provider updates and the route guards redirect.
    } catch (error) {
      setFormError(authErrorText(t, error));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthShell title={t('auth.signInTitle')} subtitle={t('auth.signInSubtitle')}>
      {sessionExpired ? (
        <AppText style={styles.notice} role="alert" testID="session-expired">
          {t('errors.UNAUTHENTICATED')}
        </AppText>
      ) : null}
      <View style={styles.form}>
        <TextField
          label={t('auth.email')}
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoComplete="email"
          inputMode="email"
          keyboardType="email-address"
          returnKeyType="next"
          onSubmitEditing={() => passwordRef.current?.focus()}
          error={fieldErrors.email ? t(fieldErrors.email) : undefined}
          testID="sign-in-email"
        />
        <TextField
          ref={passwordRef}
          label={t('auth.password')}
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete="current-password"
          returnKeyType="go"
          onSubmitEditing={() => void submit()}
          error={fieldErrors.password ? t(fieldErrors.password) : undefined}
          testID="sign-in-password"
        />
        {formError ? (
          <AppText color="danger" role="alert" accessibilityLiveRegion="polite">
            {formError}
          </AppText>
        ) : null}
        <Button
          label={t('auth.signInButton')}
          onPress={() => void submit()}
          loading={submitting}
          testID="sign-in-submit"
          block
        />
        <Button
          label={t('auth.toSignUp')}
          variant="link"
          onPress={() => router.replace('/sign-up')}
        />
      </View>
    </AuthShell>
  );
}

const useStyles = makeStyles((t) => ({
  form: { gap: t.spacing.md },
  notice: {
    backgroundColor: t.colors.warningSoft,
    borderRadius: t.radius.md,
    padding: t.spacing.md,
  },
}));
