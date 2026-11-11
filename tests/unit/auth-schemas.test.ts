import { authErrorKey, authErrorText } from '@/features/auth/errors';
import i18n from '@/i18n';
import { authFieldErrors, signInSchema, signUpSchema } from '@/features/auth/schemas';
import { readPublicConfig } from '@/lib/config';

describe('signUpSchema', () => {
  it('accepts valid input and trims name and email', () => {
    const parsed = signUpSchema.parse({
      displayName: '  Budi ',
      email: ' budi@example.com ',
      password: 'longenough',
      confirmPassword: 'longenough',
    });
    expect(parsed).toEqual({
      displayName: 'Budi',
      email: 'budi@example.com',
      password: 'longenough',
      confirmPassword: 'longenough',
    });
  });

  it('returns i18n keys for each invalid field', () => {
    const result = signUpSchema.safeParse({
      displayName: ' ',
      email: 'nope',
      password: 'short',
      confirmPassword: '',
    });
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(authFieldErrors(result.error)).toEqual({
      displayName: 'auth.validation.displayNameRequired',
      email: 'auth.validation.emailInvalid',
      password: 'auth.validation.passwordMin',
      confirmPassword: 'auth.validation.confirmPasswordRequired',
    });
  });

  it('requires the password to be repeated', () => {
    const result = signUpSchema.safeParse({
      displayName: 'Budi',
      email: 'a@b.co',
      password: 'longenough',
      confirmPassword: '',
    });
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(authFieldErrors(result.error)).toEqual({
      confirmPassword: 'auth.validation.confirmPasswordRequired',
    });
  });

  it('rejects a confirmation that does not match the password', () => {
    const result = signUpSchema.safeParse({
      displayName: 'Budi',
      email: 'a@b.co',
      password: 'longenough',
      confirmPassword: 'different',
    });
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(authFieldErrors(result.error)).toEqual({
      confirmPassword: 'auth.validation.passwordMismatch',
    });
  });

  it('rejects names longer than 80 characters', () => {
    const result = signUpSchema.safeParse({
      displayName: 'x'.repeat(81),
      email: 'a@b.co',
      password: 'longenough',
      confirmPassword: 'longenough',
    });
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(authFieldErrors(result.error)).toEqual({
      displayName: 'auth.validation.displayNameTooLong',
    });
  });
});

describe('signInSchema', () => {
  it('requires a password', () => {
    const result = signInSchema.safeParse({ login: 'a@b.co', password: '' });
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(authFieldErrors(result.error)).toEqual({ password: 'auth.validation.passwordRequired' });
  });

  it('keeps an email as typed and appends the internal domain to an ID login', () => {
    expect(signInSchema.parse({ login: ' Budi@Example.com ', password: 'x' }).email).toBe(
      'Budi@Example.com',
    );
    expect(signInSchema.parse({ login: ' Kantin-A ', password: 'x' }).email).toBe(
      'kantin-a@canteen.test',
    );
  });

  it('rejects a login that is neither an email nor a valid ID login', () => {
    const result = signInSchema.safeParse({ login: 'no spaces allowed', password: 'x' });
    expect(result.success).toBe(false);
  });
});

describe('authErrorKey', () => {
  it.each([
    [{ code: 'invalid_credentials' }, 'auth.errors.invalidCredentials'],
    [{ code: 'user_already_exists' }, 'auth.errors.userExists'],
    [{ code: 'email_exists' }, 'auth.errors.userExists'],
    [{ code: 'weak_password' }, 'auth.errors.weakPassword'],
    [{ code: 'over_request_rate_limit' }, 'auth.errors.rateLimited'],
    [{ code: 'over_email_send_rate_limit' }, 'auth.errors.emailRateLimited'],
    [{ code: 'email_not_confirmed' }, 'auth.errors.emailNotConfirmed'],
    [{ code: 'signup_disabled' }, 'auth.errors.signupDisabled'],
    [{ code: 'email_address_invalid' }, 'auth.errors.invalidEmail'],
    [{ name: 'AuthRetryableFetchError' }, 'auth.errors.network'],
    [{ code: 'something_new' }, 'auth.errors.unknown'],
    ['not an object', 'auth.errors.unknown'],
  ])('%j -> %s', (error, key) => {
    expect(authErrorKey(error)).toBe(key);
  });
});

describe('authErrorText', () => {
  it('tells how long to wait after hitting a rate limit', () => {
    const id = i18n.getFixedT('id');
    expect(authErrorText(id, { code: 'over_request_rate_limit' })).toBe(
      'Terlalu banyak percobaan masuk atau daftar dari jaringan ini. Coba lagi dalam 5 menit, ya.',
    );
    expect(authErrorText(id, { code: 'over_email_send_rate_limit' })).toBe(
      'Terlalu banyak email konfirmasi terkirim. Coba lagi dalam 60 menit, ya.',
    );
    const en = i18n.getFixedT('en');
    expect(authErrorText(en, { code: 'over_request_rate_limit' })).toBe(
      'Too many sign-in or sign-up attempts from this network. Try again in 5 minutes.',
    );
    expect(authErrorText(en, { code: 'invalid_credentials' })).toBe(
      en('auth.errors.invalidCredentials'),
    );
  });
});

describe('readPublicConfig', () => {
  it('returns null when env vars are missing', () => {
    expect(readPublicConfig({})).toBeNull();
    expect(readPublicConfig({ url: 'not a url', anonKey: 'x'.repeat(30) })).toBeNull();
  });

  it('accepts a URL and key', () => {
    expect(readPublicConfig({ url: 'https://abc.supabase.co', anonKey: 'x'.repeat(30) })).toEqual({
      url: 'https://abc.supabase.co',
      anonKey: 'x'.repeat(30),
    });
  });
});
