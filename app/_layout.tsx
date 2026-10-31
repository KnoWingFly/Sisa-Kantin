import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SplashScreen, Stack, ThemeProvider as NavThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Button, EmptyState, ErrorState, Loading, OfflineBanner, Screen } from '@/components';
import { getRouteAccess } from '@/features/auth/guards';
import { SessionProvider, useSession } from '@/features/auth/SessionProvider';
// Importing '@/i18n' also initialises i18next before any screen renders.
import { loadStoredLanguage } from '@/i18n';
// Web only: a visible keyboard focus ring for every control.
import '@/lib/focusStyle';
import { isSupabaseConfigured } from '@/lib/supabase';
import {
  loadThemePreference,
  makeStyles,
  ThemeProvider,
  useAppFonts,
  useTheme,
  type ThemePreference,
} from '@/theme';

void SplashScreen.preventAutoHideAsync();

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
  const [fontsDone, fontsLoaded] = useAppFonts();

  useEffect(() => {
    void loadStoredLanguage().finally(() => setLanguageReady(true));
    void loadThemePreference().then(setThemePreference);
  }, []);

  // The splash screen stays up until language, theme and fonts are known, so the first
  // painted frame already has the right theme and font (no flash).
  if (!languageReady || themePreference === null || !fontsDone) return null;

  return (
    <ThemeProvider initialPreference={themePreference} fontsLoaded={fontsLoaded}>
      <SafeAreaProvider>
        <ThemedStatusBar />
        <AppContent queryClient={queryClient} />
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

  useEffect(() => {
    if (!isLoading) SplashScreen.hide();
  }, [isLoading]);

  if (isLoading) {
    return (
      <Screen>
        <Loading />
      </Screen>
    );
  }

  if (session && !profile) {
    return (
      <Screen>
        <ErrorState
          message={profileError ? t('profile.loadError') : undefined}
          onRetry={refetchProfile}
        />
        <Button label={t('auth.signOut')} variant="link" onPress={() => void signOut()} />
      </Screen>
    );
  }

  const access = getRouteAccess(session !== null, profile?.role ?? null);

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        title: t('common.appName'),
        contentStyle: { backgroundColor: theme.colors.bg },
      }}
    >
      <Stack.Screen name="index" />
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

const useStyles = makeStyles((t) => ({ root: { flex: 1, backgroundColor: t.colors.bg } }));
