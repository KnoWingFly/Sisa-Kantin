import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View, type TextInputInstance } from 'react-native';

import { AppText, Button, LabelInput, PressableScale } from '@/components';
import { webRouteUrl } from '@/config/web';
import i18n, { isAppLanguage } from '@/i18n';
import { supabase } from '@/lib/supabase';
import { makeStyles, useTheme } from '@/theme';

import { AuthAlert } from './AuthAlert';
import { FieldReveal, SwapRise } from './AuthMotion';
import { PasswordStrength } from './PasswordStrength';
import { authErrorText } from './errors';
import {
  DISPLAY_NAME_MAX,
  PASSWORD_MIN,
  authFieldErrors,
  signInSchema,
  signUpSchema,
  type AuthFieldErrors,
  type SignInInput,
  type SignUpInput,
} from './schemas';
import { useSessionExpired } from './SessionProvider';

export type AuthMode = 'sign-in' | 'sign-up';

type AuthFormProps = {
  mode: AuthMode;
  identifier: string;
  displayName: string;
  onIdentifierChange: (value: string) => void;
  onDisplayNameChange: (value: string) => void;
};

/**
 * One form for Masuk and Daftar. The identifier and name live on the screen so switching modes
 * keeps them; password, confirmation and errors belong to the form and reset when the mode
 * changes. Only the sign-up-only fields (Nama, Konfirmasi) unfold and collapse; the shared
 * email and password fields never fade as a block (DESIGN.md section 11).
 */
export function AuthForm({
  mode,
  identifier,
  displayName,
  onIdentifierChange,
  onDisplayNameChange,
}: AuthFormProps) {
  const styles = useStyles();
  const theme = useTheme();
  const { t, i18n: translator } = useTranslation();
  const language = translator.language;
  const signUp = mode === 'sign-up';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  /** Confirmation is judged live once it has been blurred or a submit was attempted. */
  const [confirmTouched, setConfirmTouched] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<AuthFieldErrors<SignUpInput & SignInInput>>({});
  const [formMessage, setFormMessage] = useState<{ text: string; isError: boolean } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formMode, setFormMode] = useState(mode);
  const sessionExpired = useSessionExpired();
  const emailRef = useRef<TextInputInstance>(null);
  const passwordRef = useRef<TextInputInstance>(null);
  const confirmRef = useRef<TextInputInstance>(null);
  /** One Daftar-only field row before any error line: the input plus the row's bottom padding. */
  const fieldHeight = theme.layout.labelInputHeight + theme.spacing.lg;

  // Reset the mode-scoped values before the first paint of the new mode, not in an effect.
  if (formMode !== mode) {
    setFormMode(mode);
    setPassword('');
    setConfirm('');
    setConfirmTouched(false);
    setFieldErrors({});
    setFormMessage(null);
  }

  async function submit() {
    if (submitting) return;
    setFormMessage(null);

    if (signUp) {
      setConfirmTouched(true);
      const parsed = signUpSchema.safeParse({
        displayName,
        email: identifier,
        password,
        confirmPassword: confirm,
      });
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
            // The confirmation link opens a page that says the email is confirmed and to go back.
            emailRedirectTo: webRouteUrl('/auth-confirmed'),
            data: {
              display_name: parsed.data.displayName,
              preferred_language: isAppLanguage(i18n.language) ? i18n.language : 'id',
            },
          },
        });
        if (error) {
          setFormMessage({ isError: true, text: authErrorText(t, error) });
        } else if (!data.session) {
          setFormMessage({ isError: false, text: t('auth.confirmEmailSent') });
        }
      } catch (error) {
        setFormMessage({ isError: true, text: authErrorText(t, error) });
      } finally {
        setSubmitting(false);
      }
      return;
    }

    const parsed = signInSchema.safeParse({ login: identifier, password });
    if (!parsed.success) {
      setFieldErrors(authFieldErrors(parsed.error));
      return;
    }
    setFieldErrors({});
    setSubmitting(true);
    try {
      const { error } = await supabase.auth.signInWithPassword(parsed.data);
      if (error) setFormMessage({ isError: true, text: authErrorText(t, error) });
      // On success the session provider updates and the route guards redirect.
    } catch (error) {
      setFormMessage({ isError: true, text: authErrorText(t, error) });
    } finally {
      setSubmitting(false);
    }
  }

  const errorText = (key: keyof (SignUpInput & SignInInput)) => {
    const message = fieldErrors[key];
    if (!message) return undefined;
    return t(message, {
      max: DISPLAY_NAME_MAX,
      min: PASSWORD_MIN,
    });
  };

  // Judge the confirmation while it is typed, not only on submit. A mismatch appears once the
  // field loses focus or reaches the password's length, so the first few characters do not flash
  // red. A matching confirmation clears the message immediately; editing either field re-checks.
  const confirmMismatch =
    signUp &&
    password.length > 0 &&
    confirm.length > 0 &&
    password !== confirm &&
    (confirmTouched || confirm.length >= password.length);
  const confirmError = signUp
    ? confirm.length === 0
      ? fieldErrors.confirmPassword
        ? t('auth.validation.confirmPasswordRequired')
        : undefined
      : confirmMismatch
        ? t('auth.validation.passwordMismatch')
        : undefined
    : undefined;

  return (
    <View style={styles.form}>
      {!signUp && sessionExpired ? (
        <SwapRise delayMs={0} swapKey={language} style={styles.fieldRow}>
          <AuthAlert message={t('errors.UNAUTHENTICATED')} testID="session-expired" tone="notice" />
        </SwapRise>
      ) : null}
      {formMessage ? (
        <SwapRise delayMs={0} swapKey={language} style={styles.fieldRow}>
          <AuthAlert
            message={formMessage.text}
            testID={signUp ? 'sign-up-message' : 'sign-in-error'}
            tone={formMessage.isError ? 'danger' : 'success'}
          />
        </SwapRise>
      ) : null}

      <FieldReveal delayMs={0} fallbackHeight={fieldHeight} visible={signUp}>
        <View style={styles.fieldRow}>
          <SwapRise delayMs={theme.motion.authCopyStaggerMs * 2} swapKey={language}>
            <LabelInput
              autoCapitalize="words"
              autoComplete="name"
              error={errorText('displayName')}
              label={t('auth.displayName')}
              maxLength={DISPLAY_NAME_MAX}
              onChangeText={onDisplayNameChange}
              onSubmitEditing={() => emailRef.current?.focus()}
              placeholder={t('auth.placeholders.displayName')}
              returnKeyType="next"
              testID="sign-up-name"
              value={displayName}
            />
          </SwapRise>
        </View>
      </FieldReveal>

      <View style={styles.fieldRow}>
        <SwapRise delayMs={theme.motion.authCopyStaggerMs * 3} swapKey={language}>
          <LabelInput
            autoCapitalize="none"
            autoComplete={signUp ? 'email' : 'username'}
            error={errorText(signUp ? 'email' : 'login')}
            helper={signUp ? undefined : t('auth.loginHelper')}
            inputMode={signUp ? 'email' : undefined}
            keyboardType={signUp ? 'email-address' : 'default'}
            label={t(signUp ? 'auth.email' : 'auth.login')}
            onChangeText={onIdentifierChange}
            onSubmitEditing={() => passwordRef.current?.focus()}
            placeholder={t(signUp ? 'auth.placeholders.email' : 'auth.placeholders.login')}
            returnKeyType="next"
            testID={`${mode}-email`}
            value={identifier}
          />
        </SwapRise>
      </View>

      <View style={styles.fieldRow}>
        <SwapRise delayMs={theme.motion.authCopyStaggerMs * 4} swapKey={language}>
          <View style={styles.passwordBlock}>
            <LabelInput
              ref={passwordRef}
              autoComplete={signUp ? 'new-password' : 'current-password'}
              error={errorText('password')}
              helper={
                signUp && password.length === 0
                  ? t('auth.passwordHint', { min: PASSWORD_MIN })
                  : undefined
              }
              label={t('auth.password')}
              onChangeText={setPassword}
              onSubmitEditing={() => {
                if (signUp) confirmRef.current?.focus();
                else void submit();
              }}
              placeholder={t('auth.placeholders.password')}
              returnKeyType={signUp ? 'next' : 'go'}
              secure
              testID={`${mode}-password`}
              value={password}
            />
            <FieldReveal delayMs={theme.motion.authFieldStaggerMs} visible={!signUp}>
              <View style={styles.forgotRow}>
                <PressableScale
                  accessibilityRole="link"
                  hitSlop={theme.spacing.lg}
                  onPress={() => router.push('/forgot-password')}
                  testID="sign-in-forgot"
                >
                  <AppText color="primaryText" variant="labelSm">
                    {t('auth.forgot.link')}
                  </AppText>
                </PressableScale>
              </View>
            </FieldReveal>
            {signUp && password.length > 0 ? <SwitchableStrength password={password} /> : null}
          </View>
        </SwapRise>
      </View>

      <FieldReveal
        delayMs={theme.motion.authFieldStaggerMs}
        fallbackHeight={fieldHeight}
        visible={signUp}
      >
        <View style={styles.fieldRow}>
          <SwapRise delayMs={theme.motion.authCopyStaggerMs * 5} swapKey={language}>
            <LabelInput
              ref={confirmRef}
              autoComplete="new-password"
              error={confirmError}
              label={t('auth.confirmPassword')}
              onBlur={() => setConfirmTouched(true)}
              onChangeText={(value) => {
                setConfirm(value);
                if (value.length === 0) setConfirmTouched(false);
              }}
              onSubmitEditing={() => {
                setConfirmTouched(true);
                void submit();
              }}
              placeholder={t('auth.placeholders.confirmPassword')}
              returnKeyType="go"
              secure
              testID="sign-up-confirm"
              value={confirm}
            />
          </SwapRise>
        </View>
      </FieldReveal>

      <SwapRise delayMs={theme.motion.authCopyStaggerMs * 6} swapKey={language}>
        <Button
          block
          disabled={submitting}
          icon="arrow-right"
          iconEnd
          label={t(signUp ? 'auth.signUpButton' : 'auth.signInButton')}
          loading={submitting}
          onPress={() => void submit()}
          testID={`${mode}-submit`}
        />
      </SwapRise>
    </View>
  );
}

/** Password strength needs its own row so the mode-only spacing stays predictable. */
function SwitchableStrength({ password }: { password: string }) {
  const styles = useStyles();
  return (
    <View style={styles.strength}>
      <PasswordStrength password={password} />
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  form: { width: '100%' },
  fieldRow: { width: '100%', paddingBottom: t.spacing.lg },
  passwordBlock: { width: '100%' },
  forgotRow: { alignItems: 'flex-end', paddingTop: t.spacing.xs },
  strength: { paddingTop: t.spacing.xs },
}));
