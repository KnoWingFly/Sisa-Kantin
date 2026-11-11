import { z } from 'zod';

import { isLoginId, loginEmail } from '@/config/auth';

import { fieldErrorsFrom, type FieldErrors } from '@/lib/validation';

export const PASSWORD_MIN = 8;
export const DISPLAY_NAME_MAX = 80;

export const AUTH_VALIDATION_KEYS = [
  'auth.validation.emailInvalid',
  'auth.validation.loginInvalid',
  'auth.validation.passwordRequired',
  'auth.validation.passwordMin',
  'auth.validation.displayNameRequired',
  'auth.validation.displayNameTooLong',
  'auth.validation.confirmPasswordRequired',
  'auth.validation.passwordMismatch',
] as const;
export type AuthValidationKey = (typeof AUTH_VALIDATION_KEYS)[number];

// Messages are i18n keys; screens translate them.
export const signInSchema = z
  .object({
    /** An email, or an ID login for canteen and admin accounts. */
    login: z.string().trim().min(1, { message: 'auth.validation.loginInvalid' }),
    password: z.string().min(1, { message: 'auth.validation.passwordRequired' }),
  })
  .superRefine((value, ctx) => {
    const ok = value.login.includes('@')
      ? z.email().safeParse(value.login).success
      : isLoginId(value.login.toLowerCase());
    if (!ok)
      ctx.addIssue({ code: 'custom', path: ['login'], message: 'auth.validation.loginInvalid' });
  })
  .transform((value) => ({ email: loginEmail(value.login), password: value.password }));

export const signUpSchema = z
  .object({
    displayName: z
      .string()
      .trim()
      .min(1, { message: 'auth.validation.displayNameRequired' })
      .max(DISPLAY_NAME_MAX, { message: 'auth.validation.displayNameTooLong' }),
    email: z
      .string()
      .trim()
      .pipe(z.email({ message: 'auth.validation.emailInvalid' })),
    password: z.string().min(PASSWORD_MIN, { message: 'auth.validation.passwordMin' }),
    confirmPassword: z
      .string({ error: 'auth.validation.confirmPasswordRequired' })
      .min(1, { message: 'auth.validation.confirmPasswordRequired' }),
  })
  .superRefine((value, ctx) => {
    if (value.password !== value.confirmPassword) {
      ctx.addIssue({
        code: 'custom',
        path: ['confirmPassword'],
        message: 'auth.validation.passwordMismatch',
      });
    }
  });

/** What the sign-in form holds (the schema output is the email/password pair for Supabase). */
export type SignInInput = { login: string; password: string };
export type SignUpInput = z.infer<typeof signUpSchema>;
export type AuthFieldErrors<T> = FieldErrors<T, AuthValidationKey>;

export function authFieldErrors<T>(error: z.ZodError<T>): AuthFieldErrors<T> {
  return fieldErrorsFrom(error, AUTH_VALIDATION_KEYS, 'auth.validation.emailInvalid');
}
