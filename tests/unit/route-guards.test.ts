import { getRouteAccess, homeRouteFor } from '@/features/auth/guards';

describe('getRouteAccess', () => {
  it('signed-out users only reach the auth screens', () => {
    expect(getRouteAccess(false, null)).toEqual({
      auth: true,
      student: false,
      canteen: false,
      admin: false,
      signedIn: false,
    });
  });

  it('a student reaches only the student area', () => {
    expect(getRouteAccess(true, 'student')).toEqual({
      auth: false,
      student: true,
      canteen: false,
      admin: false,
      signedIn: true,
    });
  });

  it('a canteen account reaches only the canteen area', () => {
    const access = getRouteAccess(true, 'canteen');
    expect(access.canteen).toBe(true);
    expect(access.student).toBe(false);
    expect(access.admin).toBe(false);
    expect(access.auth).toBe(false);
  });

  it('an admin reaches only the admin area', () => {
    const access = getRouteAccess(true, 'admin');
    expect(access.admin).toBe(true);
    expect(access.student).toBe(false);
    expect(access.canteen).toBe(false);
  });

  it('a signed-in user without a loaded profile reaches no role area', () => {
    expect(getRouteAccess(true, null)).toEqual({
      auth: false,
      student: false,
      canteen: false,
      admin: false,
      signedIn: false,
    });
  });
});

describe('homeRouteFor', () => {
  it.each([
    ['student', '/student'],
    ['canteen', '/canteen'],
    ['admin', '/admin'],
    [null, '/sign-in'],
  ] as const)('%s -> %s', (role, route) => {
    expect(homeRouteFor(role)).toBe(route);
  });
});
