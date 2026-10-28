import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SplashScreen, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Button, EmptyState, ErrorState, Loading, Screen } from '@/components';
import { getRouteAccess } from '@/features/auth/guards';
import { SessionProvider, useSession } from '@/features/auth/SessionProvider';
// Importing '@/i18n' also initialises i18next before any screen renders.
import { loadStoredLanguage } from '@/i18n';
import { isSupabaseConfigured } from '@/lib/supabase';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [queryClient] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: 1, staleTime: 30_000 } } }),
  );
  const [languageReady, setLanguageReady] = useState(false);

  useEffect(() => {
    void loadStoredLanguage().finally(() => setLanguageReady(true));
  }, []);

  if (!languageReady) return null;

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      {isSupabaseConfigured ? (
        <QueryClientProvider client={queryClient}>
          <SessionProvider>
            <RootNavigator />
          </SessionProvider>
        </QueryClientProvider>
      ) : (
        <ConfigMissing />
      )}
    </SafeAreaProvider>
  );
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
    <Stack screenOptions={{ headerShown: false, title: t('common.appName') }}>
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
      <Stack.Screen name="+not-found" options={{ title: t('notFound.title') }} />
    </Stack>
  );
}
