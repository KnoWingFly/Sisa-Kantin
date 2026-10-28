import { Redirect } from 'expo-router';

import { homeRouteFor } from '@/features/auth/guards';
import { useSession } from '@/features/auth/SessionProvider';

/** Entry route: sends each user to the home screen for their role. */
export default function Index() {
  const { profile } = useSession();
  return <Redirect href={homeRouteFor(profile?.role ?? null)} />;
}
