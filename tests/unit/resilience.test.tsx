import { act, render, screen } from '@testing-library/react-native';
import { onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Loading, OfflineBanner } from '@/components';
import { SLOW_AFTER_MS } from '@/components/StateViews';
import { SessionProvider, useSession } from '@/features/auth/SessionProvider';
import { SignInScreen } from '@/features/auth/SignInScreen';
import i18n from '@/i18n';
import { fetchWithTimeout } from '@/lib/fetchWithTimeout';
import { rpcErrorKey } from '@/lib/rpcErrors';
import { supabase } from '@/lib/supabase';

type AuthCallback = (event: string, session: unknown) => void;
const mockAuth: { callback: AuthCallback | null } = { callback: null };

jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual<{ default: object }>('react-native-safe-area-context/jest/mock').default,
);
jest.mock('expo-router', () => ({ router: { replace: jest.fn(), push: jest.fn() } }));
jest.mock('@/features/profile/api', () => ({
  fetchProfile: jest.fn().mockResolvedValue(null),
  profileQueryKey: (id: string) => ['profile', id],
}));
jest.mock('@/lib/supabase', () => ({
  isSupabaseConfigured: true,
  supabase: {
    auth: {
      getSession: jest.fn().mockResolvedValue({ data: { session: null } }),
      onAuthStateChange: jest.fn((cb: AuthCallback) => {
        mockAuth.callback = cb;
        return { data: { subscription: { unsubscribe: jest.fn() } } };
      }),
      signOut: jest.fn().mockResolvedValue({ error: null }),
      signInWithPassword: jest.fn(),
    },
  },
}));

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 800 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

async function renderApp(ui: ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  return render(
    <SafeAreaProvider initialMetrics={metrics}>
      <QueryClientProvider client={client}>{ui}</QueryClientProvider>
    </SafeAreaProvider>,
  );
}

beforeEach(async () => {
  await i18n.changeLanguage('id');
});

describe('fetchWithTimeout', () => {
  it('turns a hung request into a network error the app can translate', async () => {
    jest.useFakeTimers();
    const hang = jest.fn(
      (_input: RequestInfo | URL, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(new Error('aborted')));
        }),
    );
    const request = fetchWithTimeout(1_000, hang)('http://127.0.0.1:54321/rest/v1/orders');
    jest.advanceTimersByTime(1_000);
    const error: unknown = await request.catch((e: unknown) => e);
    jest.useRealTimers();
    expect(error).toBeInstanceOf(TypeError);
    expect(rpcErrorKey(error)).toBe('errors.NETWORK');
  });

  it('passes successful responses through and keeps the caller abort signal', async () => {
    const ok = jest.fn().mockResolvedValue(new Response('{}'));
    await expect(fetchWithTimeout(1_000, ok)('http://x/rest/v1/a')).resolves.toBeInstanceOf(
      Response,
    );
    const controller = new AbortController();
    const hang = jest.fn(
      (_input: RequestInfo | URL, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(new Error('cancelled')));
        }),
    );
    const request = fetchWithTimeout(60_000, hang)('http://x/rest/v1/a', {
      signal: controller.signal,
    });
    controller.abort();
    await expect(request).rejects.toThrow('cancelled');
  });

  it('leaves Edge Function calls to their own per-call timeout', async () => {
    const base = jest.fn().mockResolvedValue(new Response('{}'));
    await fetchWithTimeout(1, base)('http://x/functions/v1/predict-surplus', { method: 'POST' });
    expect(base).toHaveBeenCalledWith('http://x/functions/v1/predict-surplus', {
      method: 'POST',
    });
  });
});

describe('error mapping for expired sessions', () => {
  it.each([
    [{ code: 'PGRST301', message: 'JWSError' }],
    [{ code: 'PGRST303', message: 'JWT expired' }],
    [{ message: 'JWT expired' }],
  ])('maps %j to "session ended"', (error) => {
    expect(rpcErrorKey(error)).toBe('errors.UNAUTHENTICATED');
  });
});

describe('OfflineBanner', () => {
  afterEach(async () => {
    await act(async () => {
      onlineManager.setOnline(true);
    });
  });

  it('appears while offline and disappears on reconnect', async () => {
    await renderApp(<OfflineBanner />);
    expect(screen.queryByTestId('offline-banner')).toBeNull();
    await act(async () => {
      onlineManager.setOnline(false);
    });
    expect(screen.getByTestId('offline-banner')).toHaveTextContent(
      'Kamu sedang offline. Data akan dimuat lagi setelah koneksi kembali.',
    );
    await act(async () => {
      onlineManager.setOnline(true);
    });
    expect(screen.queryByTestId('offline-banner')).toBeNull();
  });
});

describe('Loading', () => {
  it('explains a slow connection after a while', async () => {
    jest.useFakeTimers();
    await render(<Loading />);
    expect(screen.queryByTestId('loading-slow')).toBeNull();
    await act(async () => {
      jest.advanceTimersByTime(SLOW_AFTER_MS);
    });
    expect(screen.getByTestId('loading-slow')).toBeOnTheScreen();
    jest.useRealTimers();
  });
});

describe('session expiry', () => {
  it('tells the user the session ended when it expires on its own', async () => {
    await renderApp(
      <SessionProvider>
        <SignInScreen />
      </SessionProvider>,
    );
    await act(async () => {
      mockAuth.callback?.('SIGNED_IN', { user: { id: 'u1' } });
    });
    expect(screen.queryByTestId('session-expired')).toBeNull();
    await act(async () => {
      mockAuth.callback?.('SIGNED_OUT', null);
    });
    expect(screen.getByTestId('session-expired')).toHaveTextContent(
      'Sesi kamu sudah berakhir. Silakan masuk lagi.',
    );
  });

  it('says nothing after a normal sign-out', async () => {
    let signOut: () => Promise<void> = async () => undefined;
    function Capture() {
      signOut = useSession().signOut;
      return null;
    }
    await renderApp(
      <SessionProvider>
        <Capture />
        <SignInScreen />
      </SessionProvider>,
    );
    await act(async () => {
      mockAuth.callback?.('SIGNED_IN', { user: { id: 'u1' } });
    });
    jest.mocked(supabase.auth.signOut).mockImplementationOnce(async () => {
      mockAuth.callback?.('SIGNED_OUT', null);
      return { error: null };
    });
    await act(async () => {
      await signOut();
    });
    expect(screen.queryByTestId('session-expired')).toBeNull();
  });
});
