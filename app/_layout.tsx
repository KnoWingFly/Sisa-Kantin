import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { SplashScreen, Stack, ThemeProvider as NavThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Button, EmptyState, ErrorState, Loading, OfflineBanner, Screen } from '@/components';
import { getRouteAccess } from '@/features/auth/guards';
import { SessionProvider, useSession } from '@/features/auth/SessionProvider';
import { OnboardingProvider } from '@/features/onboarding/OnboardingProvider';
import { loadOnboardingSeen } from '@/features/onboarding/storage';
import { LaunchSplash } from '@/features/splash/LaunchSplash';
import { SPLASH_MARK_SIZE, SPLASH_MARK_SOURCE } from '@/features/splash/mark';
// Importing '@/i18n' also initialises i18next before any screen renders.
import { loadStoredLanguage } from '@/i18n';
// Web only: a visible keyboard focus ring for every control.
import '@/lib/focusStyle';
import { isSupabaseConfigured } from '@/lib/supabase';
import {
  lightColors,
  loadThemePreference,
  makeStyles,
  ThemeProvider,
  useAppFonts,
  useTheme,
  type ThemePreference,
} from '@/theme';

void SplashScreen.preventAutoHideAsync();

/** Painted while the native splash is still up, so web never shows a white first frame. */
const bootStyle = {
  flex: 1,
  alignItems: 'center',
  justifyContent: 'center',
  backgroundColor: lightColors.splashBg,
} as const;
const bootMarkStyle = { width: SPLASH_MARK_SIZE, height: SPLASH_MARK_SIZE } as const;

export default function RootLayout() {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { retry: 1, staleTime: 30_000 },
          // Actions (reserve, confirm, save) fail fast offline instead of waiting
          // silently and firing later; the user sees the connection message.
          mutations: { networkMode: 'always' },
        },
      }),
  );
  const [languageReady, setLanguageReady] = useState(false);
  const [themePreference, setThemePreference] = useState<ThemePreference | null>(null);
  const [onboardingSeen, setOnboardingSeen] = useState<boolean | null>(null);
  const [fontsDone, fontsLoaded] = useAppFonts();

  useEffect(() => {
    void loadStoredLanguage().finally(() => setLanguageReady(true));
    void loadThemePreference().then(setThemePreference);
    void loadOnboardingSeen().then(setOnboardingSeen);
  }, []);

  // The splash screen stays up until language, theme, fonts, the onboarding flag and the saved
  // session are known, so the first painted frame already has the right theme and route (no flash).
  if (!languageReady || themePreference === null || !fontsDone || onboardingSeen === null) {
    return (
      <View style={bootStyle}>
        <Image
          accessibilityIgnoresInvertColors
          contentFit="contain"
          source={SPLASH_MARK_SOURCE}
          style={bootMarkStyle}
        />
      </View>
    );
  }

  return (
    <ThemeProvider initialPreference={themePreference} fontsLoaded={fontsLoaded}>
      <SafeAreaProvider>
        <ThemedStatusBar />
        <OnboardingProvider initialSeen={onboardingSeen}>
          <AppContent queryClient={queryClient} />
        </OnboardingProvider>
      </SafeAreaProvider>
    </ThemeProvider>
  );
}

function AppContent({ queryClient }: { queryClient: QueryClient }) {
  const styles = useStyles();
  const theme = useTheme();
  const navTheme = {
    dark: theme.scheme === 'dark',
    colors: {
      primary: theme.colors.primary,
      background: theme.colors.bg,
      card: theme.colors.surface,
      text: theme.colors.text,
      border: theme.colors.border,
      notification: theme.colors.primary,
    },
    fonts: {
      regular: { fontFamily: 'System', fontWeight: '400' as const },
      medium: { fontFamily: 'System', fontWeight: '500' as const },
      bold: { fontFamily: 'System', fontWeight: '700' as const },
      heavy: { fontFamily: 'System', fontWeight: '900' as const },
    },
  };

  return isSupabaseConfigured ? (
    <NavThemeProvider value={navTheme}>
      <QueryClientProvider client={queryClient}>
        <SessionProvider>
          <View style={styles.root}>
            <OfflineBanner />
            <RootNavigator />
          </View>
        </SessionProvider>
      </QueryClientProvider>
    </NavThemeProvider>
  ) : (
    <NavThemeProvider value={navTheme}>
      <ConfigMissing />
    </NavThemeProvider>
  );
}

function ThemedStatusBar() {
  const theme = useTheme();
  return <StatusBar style={theme.scheme === 'dark' ? 'light' : 'dark'} />;
}

function ConfigMissing() {
  const { t } = useTranslation();
  useEffect(() => {
    SplashScreen.hide();
  }, []);
  return (
    <Screen>
      <EmptyState title={t('config.missingTitle')} message={t('config.missingMessage')} />
    </Screen>
  );
}

function RootNavigator() {
  const { t } = useTranslation();
  const { session, profile, isLoading, profileError, refetchProfile, signOut } = useSession();
  const theme = useTheme();

  // The launch overlay is mounted for the whole boot, so the brand mark is already painted while
  // the saved session and profile load; its motion starts once that work is done.
  let content: ReactNode;
  if (isLoading) {
    content = (
      <Screen>
        <Loading />
      </Screen>
    );
  } else if (session && !profile) {
    content = (
      <Screen>
        <ErrorState
          message={profileError ? t('profile.loadError') : undefined}
          onRetry={refetchProfile}
        />
        <Button label={t('auth.signOut')} variant="link" onPress={() => void signOut()} />
      </Screen>
    );
  } else {
    const access = getRouteAccess(session !== null, profile?.role ?? null);

    content = (
      <Stack
        screenOptions={{
          headerShown: false,
          title: t('common.appName'),
          contentStyle: { backgroundColor: theme.colors.bg },
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen
          name="onboarding"
          options={{ title: t('onboarding.title'), animation: 'fade' }}
        />
        <Stack.Protected guard={access.auth}>
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
        <Stack.Protected guard={access.student}>
          <Stack.Screen name="student" />
        </Stack.Protected>
        <Stack.Protected guard={access.canteen}>
          <Stack.Screen name="canteen" />
        </Stack.Protected>
        <Stack.Protected guard={access.admin}>
          <Stack.Screen name="admin" />
        </Stack.Protected>
        {/* Email link landing pages: reachable signed in or not. */}
        <Stack.Screen name="reset-password" options={{ title: t('auth.reset.title') }} />
        <Stack.Screen name="auth-confirmed" options={{ title: t('auth.confirmed.title') }} />
        <Stack.Screen name="+not-found" options={{ title: t('notFound.title') }} />
      </Stack>
    );
  }

  return (
    <>
      {content}
      <LaunchSplash ready={!isLoading} />
    </>
  );
}

const useStyles = makeStyles((t) => ({ root: { flex: 1, backgroundColor: t.colors.bg } }));
