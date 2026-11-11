import { Redirect } from 'expo-router';

import { homeRouteFor } from '@/features/auth/guards';
import { useSession } from '@/features/auth/SessionProvider';
import { useOnboarding } from '@/features/onboarding/OnboardingProvider';

/**
 * Entry route: first launch goes to the guide, then each user goes to the home screen for their
 * role (signed out lands on sign-in). The onboarding flag is loaded during the root boot, so this
 * redirect never flips after paint.
 */
export default function Index() {
  const { session, profile } = useSession();
  const { seen } = useOnboarding();

  if (!session && !seen) return <Redirect href="/onboarding" />;
  return <Redirect href={homeRouteFor(profile?.role ?? null)} />;
}
