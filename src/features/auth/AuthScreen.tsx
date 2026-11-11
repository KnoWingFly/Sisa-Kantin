import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button } from '@/components';
import { useOnboarding } from '@/features/onboarding/OnboardingProvider';
import { makeStyles, useTheme } from '@/theme';

import { AuthForm, type AuthMode } from './AuthForm';
import { AuthModeSwitch } from './AuthModeSwitch';
import { SwapRise } from './AuthMotion';
import { AuthShell } from './AuthShell';

export type { AuthMode };

/**
 * One auth screen for every role, framed by AuthShell: brand hero and overlapping card on phones,
 * split brand panel and form card on desktop. The mode switch, schemas, Supabase calls, error
 * mapping and session logic are unchanged.
 *
 * The identifier and name live here so switching modes keeps them, while the form's password
 * (and its errors) reset when the mode changes. Daftar's extra fields unfold in place instead of
 * swapping the whole form.
 */
export function AuthScreen({ initialMode }: { initialMode: AuthMode }) {
  const { t, i18n } = useTranslation();
  const styles = useStyles();
  const theme = useTheme();
  const { resetSeen } = useOnboarding();
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [identifier, setIdentifier] = useState('');
  const [displayName, setDisplayName] = useState('');
  const signUp = mode === 'sign-up';

  return (
    <AuthShell
      title={t(signUp ? 'auth.registerTitle' : 'auth.welcomeTitle')}
      subtitle={t(signUp ? 'auth.signUpStudentNote' : 'auth.welcomeSubtitle')}
      switcher={
        <SwapRise delayMs={theme.motion.authCopyStaggerMs} swapKey={i18n.language}>
          <AuthModeSwitch
            label={t('auth.modeLabel')}
            onChange={setMode}
            options={[
              {
                label: t('auth.modeSignIn'),
                testID: 'auth-mode-sign-in',
                value: 'sign-in',
              },
              {
                label: t('auth.modeSignUp'),
                testID: 'auth-mode-sign-up',
                value: 'sign-up',
              },
            ]}
            value={mode}
          />
        </SwapRise>
      }
    >
      <AuthForm
        displayName={displayName}
        identifier={identifier}
        mode={mode}
        onDisplayNameChange={setDisplayName}
        onIdentifierChange={setIdentifier}
      />

      <View style={styles.footer}>
        {__DEV__ ? (
          <SwapRise delayMs={theme.motion.authCopyStaggerMs * 4} swapKey={i18n.language}>
            <Button
              align="center"
              label={t('auth.debugOnboarding')}
              onPress={() => {
                void resetSeen().then(() =>
                  router.push({ pathname: '/onboarding', params: { from: 'auth' } }),
                );
              }}
              size="compact"
              testID="auth-debug-onboarding"
              variant="link"
            />
          </SwapRise>
        ) : null}
      </View>
    </AuthShell>
  );
}

const useStyles = makeStyles((t) => ({
  footer: { paddingTop: t.spacing.xl },
}));
