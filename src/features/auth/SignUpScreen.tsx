import { AuthScreen } from './AuthScreen';

/** `/sign-up` route: the combined auth screen, opened on Daftar. */
export function SignUpScreen() {
  return <AuthScreen initialMode="sign-up" />;
}
