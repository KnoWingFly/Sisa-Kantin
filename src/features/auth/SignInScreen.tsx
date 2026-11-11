import { AuthScreen } from './AuthScreen';

/** `/sign-in` route: the combined auth screen, opened on Masuk. */
export function SignInScreen() {
  return <AuthScreen initialMode="sign-in" />;
}
