import type { Database } from '@/lib/database.types';

export type UserRole = Database['public']['Enums']['user_role'];

export type RouteAccess = {
  /** Sign-in / sign-up screens. */
  auth: boolean;
  student: boolean;
  canteen: boolean;
  admin: boolean;
  /** Screens for any signed-in user (settings). */
  signedIn: boolean;
};

/**
 * Decides which route groups are reachable. The UI guard is a convenience only;
 * the database (RLS + RPC checks) is the real authority on what a role can do.
 */
export function getRouteAccess(isSignedIn: boolean, role: UserRole | null): RouteAccess {
  const hasProfile = isSignedIn && role !== null;
  return {
    auth: !isSignedIn,
    student: hasProfile && role === 'student',
    canteen: hasProfile && role === 'canteen',
    admin: hasProfile && role === 'admin',
    signedIn: hasProfile,
  };
}

export function homeRouteFor(
  role: UserRole | null,
): '/student' | '/canteen' | '/admin' | '/sign-in' {
  switch (role) {
    case 'student':
      return '/student';
    case 'canteen':
      return '/canteen';
    case 'admin':
      return '/admin';
    default:
      return '/sign-in';
  }
}
