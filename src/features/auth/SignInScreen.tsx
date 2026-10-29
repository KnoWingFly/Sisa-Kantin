import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View, type TextInputInstance } from 'react-native';

import { Button, Screen, TextField, Title } from '@/components';
import { setAppLanguage } from '@/i18n';
import { supabase } from '@/lib/supabase';
import { LanguageToggle } from '@/features/settings/LanguageToggle';
import { colors, typography } from '@/theme';

import { authErrorText } from './errors';
import { useSessionExpired } from './SessionProvider';
import { authFieldErrors, signInSchema, type AuthFieldErrors, type SignInInput } from './schemas';

export function SignInScreen() {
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
    <Screen>
      <LanguageToggle onChange={(language) => void setAppLanguage(language)} />
      <Title subtitle={t('auth.signInSubtitle')}>{t('auth.signInTitle')}</Title>
      {sessionExpired ? (
        <Text style={styles.notice} role="alert" testID="session-expired">
          {t('errors.UNAUTHENTICATED')}
        </Text>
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
          <Text style={styles.formError} role="alert" accessibilityLiveRegion="polite">
            {formError}
          </Text>
        ) : null}
        <Button
          label={t('auth.signInButton')}
          onPress={() => void submit()}
          loading={submitting}
          testID="sign-in-submit"
        />
        <Button
          label={t('auth.toSignUp')}
          variant="link"
          onPress={() => router.replace('/sign-up')}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: { gap: 16 },
  formError: { ...typography.body, color: colors.danger },
  notice: {
    ...typography.body,
    color: colors.text,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
  },
});
