import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View, type TextInputInstance } from 'react-native';

import { AppText, Button, TextField } from '@/components';
import i18n, { isAppLanguage } from '@/i18n';
import { supabase } from '@/lib/supabase';
import { makeStyles } from '@/theme';

import { AuthShell } from './AuthShell';
import { authErrorText } from './errors';
import {
  DISPLAY_NAME_MAX,
  authFieldErrors,
  PASSWORD_MIN,
  signUpSchema,
  type AuthFieldErrors,
  type SignUpInput,
} from './schemas';

export function SignUpScreen() {
  const styles = useStyles();
  const { t } = useTranslation();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<AuthFieldErrors<SignUpInput>>({});
  const [formMessage, setFormMessage] = useState<{ text: string; isError: boolean } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const emailRef = useRef<TextInputInstance>(null);
  const passwordRef = useRef<TextInputInstance>(null);

  async function submit() {
    if (submitting) return;
    setFormMessage(null);
    const parsed = signUpSchema.safeParse({ displayName, email, password });
    if (!parsed.success) {
      setFieldErrors(authFieldErrors(parsed.error));
      return;
    }
    setFieldErrors({});
    setSubmitting(true);
    try {
      // Only the display name and language are sent as metadata. The role is
      // always assigned by the database (new users are students).
      const { data, error } = await supabase.auth.signUp({
        email: parsed.data.email,
        password: parsed.data.password,
        options: {
          data: {
            display_name: parsed.data.displayName,
            preferred_language: isAppLanguage(i18n.language) ? i18n.language : 'id',
          },
        },
      });
      if (error) {
        setFormMessage({ text: authErrorText(t, error), isError: true });
      } else if (!data.session) {
        setFormMessage({ text: t('auth.confirmEmailSent'), isError: false });
      }
    } catch (error) {
      setFormMessage({ text: authErrorText(t, error), isError: true });
    } finally {
      setSubmitting(false);
    }
  }

  const errorText = (key: keyof SignUpInput) => {
    const message = fieldErrors[key];
    if (!message) return undefined;
    return t(message, {
      min: PASSWORD_MIN,
      max: DISPLAY_NAME_MAX,
    });
  };

  return (
    <AuthShell title={t('auth.signUpTitle')} subtitle={t('auth.signUpSubtitle')}>
      <View style={styles.form}>
        <TextField
          label={t('auth.displayName')}
          leftIcon="user"
          value={displayName}
          onChangeText={setDisplayName}
          autoComplete="name"
          maxLength={DISPLAY_NAME_MAX}
          returnKeyType="next"
          onSubmitEditing={() => emailRef.current?.focus()}
          error={errorText('displayName')}
          testID="sign-up-name"
        />
        <TextField
          ref={emailRef}
          label={t('auth.email')}
          leftIcon="mail"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoComplete="email"
          inputMode="email"
          keyboardType="email-address"
          returnKeyType="next"
          onSubmitEditing={() => passwordRef.current?.focus()}
          error={errorText('email')}
          testID="sign-up-email"
        />
        <TextField
          ref={passwordRef}
          label={t('auth.password')}
          leftIcon="lock"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete="new-password"
          returnKeyType="go"
          onSubmitEditing={() => void submit()}
          error={errorText('password')}
          helper={t('auth.passwordHint', { min: PASSWORD_MIN })}
          testID="sign-up-password"
        />
        {formMessage ? (
          <AppText
            color={formMessage.isError ? 'danger' : 'text'}
            role={formMessage.isError ? 'alert' : undefined}
            accessibilityLiveRegion="polite"
          >
            {formMessage.text}
          </AppText>
        ) : null}
        <Button
          label={t('auth.signUpButton')}
          icon="arrow-right"
          iconEnd
          onPress={() => void submit()}
          loading={submitting}
          testID="sign-up-submit"
          block
        />
        <Button
          label={t('auth.toSignIn')}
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
