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
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<AuthFieldErrors<SignInInput>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const sessionExpired = useSessionExpired();
  const passwordRef = useRef<TextInputInstance>(null);

  async function submit() {
    if (submitting) return;
    setFormError(null);
    const parsed = signInSchema.safeParse({ login, password });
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
          label={t('auth.login')}
          leftIcon="id-card"
          placeholder={t('auth.placeholders.login')}
          value={login}
          onChangeText={setLogin}
          autoCapitalize="none"
          autoComplete="username"
          returnKeyType="next"
          onSubmitEditing={() => passwordRef.current?.focus()}
          error={fieldErrors.login ? t(fieldErrors.login) : undefined}
          testID="sign-in-email"
        />
        <TextField
          ref={passwordRef}
          label={t('auth.password')}
          leftIcon="lock"
          placeholder={t('auth.placeholders.password')}
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete="current-password"
          returnKeyType="go"
          onSubmitEditing={() => void submit()}
          error={fieldErrors.password ? t(fieldErrors.password) : undefined}
          testID="sign-in-password"
        />
        <View style={styles.forgotRow}>
          <Button
            label={t('auth.forgot.link')}
            variant="link"
            size="compact"
            onPress={() => router.push('/forgot-password')}
            testID="sign-in-forgot"
          />
        </View>
        {formError ? (
          <AppText color="danger" role="alert" accessibilityLiveRegion="polite">
            {formError}
          </AppText>
        ) : null}
        <Button
          label={t('auth.signInButton')}
          icon="arrow-right"
          iconEnd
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
  forgotRow: { alignItems: 'flex-end', marginTop: -t.spacing.sm },
  notice: {
    backgroundColor: t.colors.urgencySoft,
    borderRadius: t.radius.md,
    padding: t.spacing.md,
  },
}));
