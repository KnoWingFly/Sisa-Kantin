import 'react-native-url-polyfill/auto';

import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

import type { Database } from './database.types';
import { readPublicConfig } from './config';
import { fetchWithTimeout } from './fetchWithTimeout';

const config = readPublicConfig();

/** True when the public Supabase env vars are missing; the app shows a config error screen. */
export const isSupabaseConfigured = config !== null;

// With missing config the client is created against a placeholder and never used:
// the root layout renders the configuration error screen instead.
export const supabase = createClient<Database>(
  config?.url ?? 'http://config-missing.invalid',
  config?.anonKey ?? 'config-missing',
  {
    auth: {
      // AsyncStorage uses localStorage on web and native storage on iOS/Android.
      storage: AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
    // A hung request fails after 30 s with the "connection problem" message.
    global: { fetch: fetchWithTimeout() },
  },
);

// On native, refresh tokens only while the app is in the foreground (browsers handle this themselves).
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') {
      void supabase.auth.startAutoRefresh();
    } else {
      void supabase.auth.stopAutoRefresh();
    }
  });
}
