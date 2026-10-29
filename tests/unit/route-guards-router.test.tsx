import { renderRouter, screen } from 'expo-router/testing-library';
import type { PropsWithChildren } from 'react';

import type { UserRole } from '@/features/auth/guards';

// Renders the real app/ routes with a controlled session to prove the
// Stack.Protected guards redirect (the database remains the real authority).
type MockSession = { role: UserRole | null; signedIn: boolean };
let mockSession: MockSession = { role: null, signedIn: false };

jest.mock('@/lib/supabase', () => ({
  isSupabaseConfigured: true,
  supabase: { auth: {}, from: jest.fn() },
}));

// Role home screens load data; the guards are what this test is about.
jest.mock('@/features/listings/api', () => ({
  ...jest.requireActual('@/features/listings/api'),
  fetchActiveListings: jest.fn().mockResolvedValue([]),
  fetchCanteens: jest.fn().mockResolvedValue([]),
  fetchListing: jest.fn().mockResolvedValue(null),
}));
jest.mock('@/features/listings/useListingRealtime', () => ({ useListingRealtime: jest.fn() }));

jest.mock('@/features/auth/SessionProvider', () => ({
  SessionProvider: ({ children }: PropsWithChildren) => children,
  useSessionExpired: () => false,
  useSession: () => ({
    session: mockSession.signedIn ? { user: { id: 'u1' } } : null,
    profile:
      mockSession.signedIn && mockSession.role
        ? {
            id: 'u1',
            display_name: 'Test',
            role: mockSession.role,
            canteen_id: null,
            preferred_language: 'id',
          }
        : null,
    isLoading: false,
    profileError: null,
    refetchProfile: jest.fn(),
    signOut: jest.fn(),
  }),
}));

async function open(url: string) {
  return renderRouter('./app', { initialUrl: url });
}

describe('route guards (rendered router)', () => {
  it('sends a signed-out user from /student to sign-in', async () => {
    mockSession = { role: null, signedIn: false };
    const router = await open('/student');
    expect(router.getPathname()).toBe('/sign-in');
    expect(await screen.findByRole('button', { name: 'Masuk' })).toBeOnTheScreen();
  });

  it('keeps a student out of the canteen area', async () => {
    mockSession = { role: 'student', signedIn: true };
    const router = await open('/canteen');
    expect(router.getPathname()).not.toMatch(/^\/canteen/);
    expect(await screen.findByText('Makanan tersedia')).toBeOnTheScreen();
  });

  it('keeps a canteen account out of the admin area', async () => {
    mockSession = { role: 'canteen', signedIn: true };
    const router = await open('/admin');
    expect(router.getPathname()).not.toMatch(/^\/admin/);
    expect(await screen.findByText('Dasbor kantin')).toBeOnTheScreen();
  });

  it('lets an admin open the admin area', async () => {
    mockSession = { role: 'admin', signedIn: true };
    const router = await open('/admin');
    expect(router.getPathname()).toBe('/admin');
    expect(await screen.findByText('Dampak kampus')).toBeOnTheScreen();
  });

  it('resolves a listing detail deep link for a student', async () => {
    mockSession = { role: 'student', signedIn: true };
    const router = await open('/student/listing/abc');
    expect(router.getPathname()).toBe('/student/listing/abc');
    expect(
      await screen.findByText('Penawaran tidak ditemukan atau sudah berakhir.'),
    ).toBeOnTheScreen();
  });

  it('keeps a canteen account out of student listing details', async () => {
    mockSession = { role: 'canteen', signedIn: true };
    const router = await open('/student/listing/abc');
    expect(router.getPathname()).not.toMatch(/^\/student/);
  });

  it('sends a signed-in user away from sign-in', async () => {
    mockSession = { role: 'student', signedIn: true };
    const router = await open('/sign-in');
    expect(router.getPathname()).not.toBe('/sign-in');
  });
});
