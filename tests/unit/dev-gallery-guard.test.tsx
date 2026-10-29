import { renderRouter } from 'expo-router/testing-library';

// Production builds turn the flag off; the gallery route must then redirect away.
jest.mock('@/lib/devFlags', () => ({ DEV_GALLERY_ENABLED: false }));
jest.mock('@/lib/supabase', () => ({
  isSupabaseConfigured: true,
  supabase: { auth: {}, from: jest.fn() },
}));
jest.mock('@/features/auth/SessionProvider', () => ({
  SessionProvider: ({ children }: { children: React.ReactNode }) => children,
  useSessionExpired: () => false,
  useSession: () => ({
    session: null,
    profile: null,
    isLoading: false,
    profileError: null,
    refetchProfile: jest.fn(),
    signOut: jest.fn(),
  }),
}));

it('redirects /dev/gallery away when the dev flag is off', async () => {
  const router = await renderRouter('./app', { initialUrl: '/dev/gallery' });
  expect(router.getPathname()).not.toBe('/dev/gallery');
});
