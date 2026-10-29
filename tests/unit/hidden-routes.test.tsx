import { act, renderRouter, screen } from 'expo-router/testing-library';
import { router } from 'expo-router';
import type { PropsWithChildren } from 'react';

// Hidden routes inside the tabs must start fresh on every visit (the old stack screens did):
// prefill params apply again and no form or result state carries over.
const mockState = { mounts: 0 };

jest.mock('@/features/canteen/CreateListingScreen', () => {
  const React = jest.requireActual<typeof import('react')>('react');
  const { Text: RNText } = jest.requireActual<typeof import('react-native')>('react-native');
  const { useLocalSearchParams } = jest.requireActual<typeof import('expo-router')>('expo-router');
  return {
    CreateListingScreen: function Probe() {
      const params = useLocalSearchParams();
      const [mount] = React.useState(() => (mockState.mounts += 1));
      return React.createElement(
        RNText,
        { testID: 'probe' },
        `mount ${mount} item ${String(params.menuItemId ?? '-')}`,
      );
    },
  };
});
jest.mock('@/features/canteen/DashboardScreen', () => {
  const React = jest.requireActual<typeof import('react')>('react');
  const { Text: RNText } = jest.requireActual<typeof import('react-native')>('react-native');
  return { DashboardScreen: () => React.createElement(RNText, null, 'Dasbor kantin') };
});
jest.mock('@/lib/supabase', () => ({
  isSupabaseConfigured: true,
  supabase: { auth: {}, from: jest.fn() },
}));
jest.mock('@/features/auth/SessionProvider', () => ({
  SessionProvider: ({ children }: PropsWithChildren) => children,
  useSessionExpired: () => false,
  useSession: () => ({
    session: { user: { id: 'u1' } },
    profile: {
      id: 'u1',
      display_name: 'Kantin',
      role: 'canteen',
      canteen_id: 'c1',
      preferred_language: 'id',
    },
    isLoading: false,
    profileError: null,
    refetchProfile: jest.fn(),
    signOut: jest.fn(),
  }),
}));

it('mounts create listing fresh on each visit, with the new params', async () => {
  await renderRouter('./app', { initialUrl: '/canteen/listing/new?menuItemId=a' });
  expect(await screen.findByTestId('probe')).toHaveTextContent('mount 1 item a');

  await act(() => router.push('/canteen'));
  expect(screen.queryByTestId('probe')).toBeNull();

  await act(() => router.push('/canteen/listing/new?menuItemId=b'));
  expect(await screen.findByTestId('probe')).toHaveTextContent('mount 2 item b');
});
